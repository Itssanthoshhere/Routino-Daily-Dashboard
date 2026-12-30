import { test, expect } from "@playwright/test";
import { emptyAirtelData } from "../../types/airtel";

test.use({ timezoneId: "Asia/Kolkata" });

test("Quota pause preserves both queues, exports locally, and resumes only after explicit retry", async ({
  page,
}) => {
  await page.clock.install();
  const runtimeErrors: string[] = [];
  page.on("pageerror", (e) => runtimeErrors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /hydration|same key|unique.*key|Maximum update depth/i.test(m.text())
    )
      runtimeErrors.push(m.text());
  });
  const email = "quota@example.test";
  let quota = true,
    reads = 0,
    writes = 0,
    trackerReads = 0,
    healthReads = 0;
  const healthPauseStates: { paused: string | null; dialogOpen: boolean }[] = [];
  const tracker = {
    data: { subscriptions: [], airtel: emptyAirtelData(), subscriptionJournalImported: false },
    revision: 1,
    pending: true,
  };
  await page.addInitScript(
    ({ email, tracker }) => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async (text: string) => sessionStorage.setItem("diagnostic", text) },
      });
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem(
          `routino_workspace_pending:${email}`,
          JSON.stringify({ focusMinutes: 31, expectedCoreRevision: 1 }),
        );
        localStorage.setItem(`routino_trackers_v2:${email}`, JSON.stringify(tracker));
        sessionStorage.setItem("seeded", "1");
      }
    },
    { email, tracker },
  );
  await page.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (["/api/user-data", "/api/tracker-workspace"].includes(url.pathname)) {
      if (req.method() === "GET") {
        reads++;
        if (url.pathname === "/api/tracker-workspace") trackerReads++;
      } else writes++;
      if (quota)
        return route.fulfill({
          status: 503,
          json: { code: "DATABASE_QUOTA", error: "Database network transfer quota exceeded." },
        });
      if (req.method() !== "GET")
        return route.fulfill({
          json: {
            success: true,
            revision: 2,
            savedAt: "2026-12-09T07:00:00Z",
            dbStatus: { configured: true },
          },
        });
      return route.fulfill({
        json:
          url.pathname === "/api/user-data"
            ? {
                authenticated: true,
                email,
                exists: true,
                dbStatus: { configured: true },
                data: {
                  tasks: [],
                  habits: [],
                  notes: [],
                  quickLinks: [],
                  customEvents: [],
                  workspacePreferences: [],
                  focusMinutes: 25,
                  coreRevision: 1,
                },
              }
            : { email, revision: 1, dbStatus: { configured: true }, data: tracker.data },
      });
    }
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: { connected: true, user: { email, name: "Fictional" }, events: [], unread: [] },
      });
    if (url.pathname === "/api/sync-health") {
      healthReads++;
      healthPauseStates.push(
        await page.evaluate(
          (account) => ({
            paused: localStorage.getItem(`routino_database_quota:${account}`),
            dialogOpen:
              document.querySelector<HTMLDialogElement>(
                'dialog[aria-labelledby="sync-center-title"]',
              )?.open ?? false,
          }),
          email,
        ),
      );
      return route.fulfill({
        json: {
          checkedAt: "2026-12-30T10:00:00.000Z",
          database: { configured: true, provider: "mock", reachable: true, updatedAt: null },
          snapshots: { supported: true, reachable: true, latestAt: null },
          external: { configured: true, reachable: true, latestAt: null },
        },
      });
    }
    if (url.pathname.startsWith("/api/"))
      return route.fulfill({ status: 503, json: { error: "Mocked unused service" } });
    return route.continue();
  });
  await page.goto("/dashboard");
  await expect
    .poll(() =>
      page.evaluate((email) => localStorage.getItem(`routino_database_quota:${email}`), email),
    )
    .toBe("paused");
  // Header opens the sync disclosure; the second button opens the dialog.
  const healthReadsBeforeOpen = healthReads;
  await page.locator(".workspace-resume-status").locator("summary").click();
  await page.getByRole("button", { name: "Open Sync Center", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Sync Center", exact: true });
  await expect(dialog.getByText(/Automatic retries are paused/)).toBeVisible();
  await expect(
    dialog.getByText("Active · remote health checks paused", { exact: true }),
  ).toBeVisible();
  expect(healthReads).toBe(healthReadsBeforeOpen);
  expect(healthPauseStates.every((state) => state.paused !== "paused" || !state.dialogOpen)).toBe(
    true,
  );
  await dialog.getByRole("button", { name: "Copy diagnostic summary", exact: true }).click();
  const diagnostic = await page.evaluate(() => JSON.parse(sessionStorage.getItem("diagnostic")!));
  expect(diagnostic.release).toMatch(/^\d{4}\.\d+\.\d+\.\d+$/);
  expect(diagnostic.syncStatus).toBe("quota-paused");
  expect(diagnostic.pendingWorkspaceFields).toBe(1);
  expect(diagnostic.trackerPending).toBe(true);
  expect(diagnostic.quotaPaused).toBe(true);
  expect(diagnostic.lastBackupAt).toBeNull();
  expect(JSON.stringify(diagnostic)).not.toContain(email);
  expect(JSON.stringify(diagnostic)).not.toContain("focusMinutes");
  expect(healthReads).toBe(healthReadsBeforeOpen);
  const counts = [reads, writes];
  await page.clock.runFor(61000);
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("online"));
  });
  expect([reads, writes]).toEqual(counts);
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Export pending changes", exact: true }).click();
  const file = await download;
  const stream = await file.createReadStream();
  const chunks: Buffer[] = [];
  for await (const c of stream!) chunks.push(c);
  const exported = JSON.parse(Buffer.concat(chunks).toString());
  expect(exported.core.focusMinutes).toBe(31);
  expect(exported.trackers.pending).toBe(true);
  expect(exported.account).toBe(email);
  await expect
    .poll(() =>
      page.evaluate(
        (email) => JSON.parse(localStorage.getItem(`routino_trackers_v2:${email}`) || "{}").pending,
        email,
      ),
    )
    .toBe(true);
  // Reopening must inspect current outboxes even when the error/paused status has not changed.
  const queues = await page.evaluate(
    (email) => ({
      core: localStorage.getItem(`routino_workspace_pending:${email}`),
      tracker: localStorage.getItem(`routino_trackers_v2:${email}`),
    }),
    email,
  );
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.evaluate((email) => {
    localStorage.removeItem(`routino_workspace_pending:${email}`);
    localStorage.removeItem(`routino_trackers_v2:${email}`);
  }, email);
  await page.locator(".workspace-resume-status summary").click();
  await page.getByRole("button", { name: "Open Sync Center", exact: true }).click();
  await expect(
    dialog.getByRole("button", { name: "Export pending changes", exact: true }),
  ).toBeDisabled();
  await page.evaluate(
    ({ email, queues }) => {
      localStorage.setItem(`routino_workspace_pending:${email}`, queues.core!);
      localStorage.setItem(`routino_trackers_v2:${email}`, queues.tracker!);
      window.dispatchEvent(
        new StorageEvent("storage", { key: `routino_workspace_pending:${email}` }),
      );
    },
    { email, queues },
  );
  await expect(
    dialog.getByRole("button", { name: "Export pending changes", exact: true }),
  ).toBeEnabled();
  await dialog.getByRole("button", { name: "Retry sync", exact: true }).click();
  await expect(
    dialog.getByRole("alert").filter({ hasText: "Database sync is not confirmed" }),
  ).toBeVisible();
  quota = false;
  await dialog.getByRole("button", { name: "Retry sync", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        (email) => JSON.parse(localStorage.getItem(`routino_trackers_v2:${email}`) || "{}").pending,
        email,
      ),
    )
    .toBe(false);
  // Core's first successful read restores account verification; a following explicit retry flushes its preserved outbox.
  await dialog.getByRole("button", { name: "Retry sync", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        (email) =>
          JSON.parse(localStorage.getItem(`routino_workspace_pending:${email}`) || "{}")
            .focusMinutes,
        email,
      ),
    )
    .toBeUndefined();
  await expect
    .poll(() =>
      page.evaluate((email) => localStorage.getItem(`routino_database_quota:${email}`), email),
    )
    .toBeNull();
  const beforeRead = trackerReads;
  quota = true;
  await dialog.getByRole("button", { name: "Retry sync", exact: true }).click();
  await expect.poll(() => trackerReads).toBeGreaterThan(beforeRead);
  await expect(
    dialog.getByRole("alert").filter({ hasText: "Database sync is not confirmed" }),
  ).toBeVisible();
  quota = false;
  await dialog.getByRole("button", { name: "Retry sync", exact: true }).click();
  await expect(
    dialog.getByRole("alert").filter({ hasText: "Database sync is not confirmed" }),
  ).toHaveCount(0);
  expect(runtimeErrors).toEqual([]);
});
