import { test, expect } from "@playwright/test";
import { emptyAirtelData } from "../../types/airtel";
test.use({ timezoneId: "Asia/Kolkata" });
test("Background sync coalesces reads, handles 304, times out and recovers without changing saved history", async ({
  page,
  browserName,
}) => {
  // WebKit's interception API rejects 304 fulfillments; preserve the same Fetch response semantics with a local-only synthetic transport header.
  if (browserName === "webkit")
    await page.addInitScript(() => {
      const original = window.fetch.bind(window);
      window.fetch = async (...args) => {
        const response = await original(...args);
        return response.headers.get("x-synthetic-not-modified") === "1"
          ? new Response(null, { status: 304, headers: response.headers })
          : response;
      };
    });
  await page.clock.install({ time: new Date("2026-12-07T12:00:00+05:30") });
  const email = "sync-demo@example.test";
  let mode = "full",
    coreReads = 0,
    trackerReads = 0,
    writes = 0;
  const tags: string[] = [],
    trackerTags: string[] = [];
  let dates = ["2026-12-06"];
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/user-data") {
      if (req.method() !== "GET") {
        writes++;
        return route.fulfill({
          status: 503,
          json: { error: "No writes allowed in this read test" },
        });
      }
      expect(url.searchParams.get("scope")).toBe("core");
      coreReads++;
      const tag = req.headers()["if-none-match"];
      if (tag) tags.push(tag);
      if (mode === "hold") return;
      if (mode === "unchanged")
        return route.fulfill({
          status: browserName === "webkit" ? 200 : 304,
          headers: {
            ETag: 'W/"sync-demo"',
            "X-Workspace-Updated-At": "2026-12-07T06:35:00Z",
            ...(browserName === "webkit" ? { "x-synthetic-not-modified": "1" } : {}),
          },
        });
      return route.fulfill({
        headers: { ETag: 'W/"sync-demo"' },
        json: {
          authenticated: true,
          email,
          exists: true,
          data: {
            habits: [
              { id: "typing", name: "Typing", icon: "brain", streak: 1, completedDates: dates },
            ],
            tasks: [],
            notes: [],
            customEvents: [],
            quickLinks: [],
            workspacePreferences: [],
            coreRevision: 1,
          },
        },
      });
    }
    if (url.pathname === "/api/tracker-workspace") {
      if (req.method() !== "GET") {
        writes++;
        return route.fulfill({ status: 503, json: { error: "No writes allowed" } });
      }
      trackerReads++;
      const tag = req.headers()["if-none-match"];
      if (tag) trackerTags.push(tag);
      if (mode === "hold") return;
      if (mode === "unchanged")
        return route.fulfill({
          status: browserName === "webkit" ? 200 : 304,
          headers: {
            ETag: 'W/"tracker-demo"',
            ...(browserName === "webkit" ? { "x-synthetic-not-modified": "1" } : {}),
          },
        });
      return route.fulfill({
        headers: { ETag: 'W/"tracker-demo"' },
        json: {
          email,
          revision: 0,
          dbStatus: { configured: true },
          data: {
            subscriptions: [],
            airtel: emptyAirtelData(),
            subscriptionJournalImported: false,
          },
        },
      });
    }
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: { connected: true, user: { email, name: "Demo" }, events: [], unread: [] },
      });
    if (url.pathname.startsWith("/api/"))
      return route.fulfill({ status: 503, json: { error: "Fictional preview" } });
    return ["GET", "HEAD"].includes(req.method()) ? route.continue() : route.abort();
  });
  await page.goto("/dashboard");
  const status = page.locator(".workspace-resume-status").getByRole("status");
  await expect(status).toHaveText("Workspace synced just now");
  await expect(page.getByText("1 practice day", { exact: true })).toBeVisible();
  await page.clock.runFor(1100);
  mode = "unchanged";
  const initialCore = coreReads;
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
  });
  await expect.poll(() => coreReads).toBe(initialCore + 1);
  await expect(status).toHaveText("Workspace synced just now");
  await page.locator(".workspace-resume-status summary").click();
  await page.getByRole("button", { name: "Open Sync Center", exact: true }).click();
  const sync = page.getByRole("dialog", { name: "Sync Center", exact: true });
  await expect(sync.getByText("Last successful save:", { exact: false })).not.toContainText(
    "Not recorded this session",
  );
  await sync.getByRole("button", { name: "Close", exact: true }).click();
  expect(tags).toContain('W/"sync-demo"');
  expect(trackerTags).toContain('W/"tracker-demo"');
  await page.clock.runFor(1100);
  mode = "hold";
  const beforeCore = coreReads,
    beforeTrackers = trackerReads;
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
  });
  await expect.poll(() => coreReads).toBe(beforeCore + 1);
  await expect.poll(() => trackerReads).toBe(beforeTrackers + 1);
  await expect(status).toHaveText("Checking updates…");
  await page.clock.runFor(20010);
  await expect(status).toHaveText("Sync needs attention · open Sync Center");
  await expect(page.getByText("1 practice day", { exact: true })).toBeVisible();
  expect(writes).toBe(0);
  mode = "unchanged";
  await page.clock.runFor(1100);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(status).toHaveText("Workspace synced just now");
  mode = "full";
  dates = ["2026-12-06", "2026-12-07"];
  await page.clock.runFor(1100);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText("2 practice days", { exact: true })).toBeVisible();
  expect(writes).toBe(0);
});
