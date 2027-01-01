import { test, expect } from "@playwright/test";
test.use({ timezoneId: "Asia/Kolkata" });
test("source reads coalesce, time out without clearing loaded events, and recover", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-12-08T12:00:00+05:30") });
  const email = "source-refresh@example.test";
  let googleReads = 0,
    outlookReads = 0,
    driveReads = 0,
    writes = 0,
    mode = "initial";
  const event = (id: string, summary: string) => ({
    id,
    summary,
    start: { dateTime: "2026-12-08T12:00:00+05:30" },
    end: { dateTime: "2026-12-08T12:30:00+05:30" },
  });
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/device-sync") return route.fulfill({ json: { success: true } });
    if (!["GET", "HEAD"].includes(req.method())) {
      writes++;
      return route.abort();
    }
    if (url.pathname === "/api/dashboard") {
      googleReads++;
      if (mode === "hold") return;
      return route.fulfill({
        json: {
          connected: true,
          user: { email, name: "Demo" },
          events: [
            event(
              "google-example",
              mode === "recovered" ? "Google recovered event" : "Google retained event",
            ),
          ],
          unread: [],
          sourcesStatus: { gmail: "checked" },
          lastSyncedAt: "2026-12-08T06:30:00Z",
        },
      });
    }
    if (url.pathname === "/api/outlook/data") {
      outlookReads++;
      if (mode === "hold") return;
      return route.fulfill({
        json: {
          connected: true,
          profile: { displayName: "Demo", mail: email },
          events: [
            event(
              "outlook-example",
              mode === "recovered" ? "Outlook recovered event" : "Outlook retained event",
            ),
          ],
          unread: [],
          unreadNextLink: null,
          syncStatus: { overall: "checked", calendar: "checked", mail: "checked" },
        },
      });
    }
    if (url.pathname === "/api/user-data")
      return route.fulfill({
        json: {
          authenticated: true,
          email,
          exists: true,
          data: {
            tasks: [],
            notes: [],
            habits: [],
            customEvents: [],
            quickLinks: [],
            coreRevision: 1,
          },
        },
      });
    if (url.pathname === "/api/tracker-workspace")
      return route.fulfill({
        json: {
          email,
          revision: 0,
          dbStatus: { configured: true },
          data: {
            subscriptions: [],
            airtel: { records: [], plan: null, deletedIds: [] },
            subscriptionJournalImported: true,
          },
        },
      });
    if (url.pathname === "/api/drive/files") {
      driveReads++;
      return; // Verify Drive also stops waiting.
    }
    if (url.pathname.startsWith("/api/"))
      return route.fulfill({ status: 503, json: { error: "Synthetic unavailable source" } });
    return route.continue();
  });
  await page.goto("/dashboard");
  await expect(page.getByText("Google retained event", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Outlook retained event", { exact: true }).first()).toBeVisible();
  await expect.poll(() => driveReads).toBe(1);
  await page.clock.runFor(1100);
  expect(googleReads).toBe(1);
  expect(outlookReads).toBe(1); // A pagination-state update must not restart polling.
  mode = "hold";
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
  });
  await expect.poll(() => googleReads).toBe(2);
  await expect.poll(() => outlookReads).toBe(2);
  await page.clock.runFor(20_100);
  const sync = page.getByTitle("Sync all connected Google sources now", { exact: true });
  await expect(sync).toBeEnabled();
  await expect(page.getByText("Google retained event", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Outlook retained event", { exact: true }).first()).toBeVisible();
  await expect(
    page.getByText("Could not load Drive metadata. Try again shortly.", { exact: true }),
  ).toBeVisible();
  expect(googleReads).toBe(2);
  expect(outlookReads).toBe(2);
  mode = "recovered";
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByText("Google recovered event", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Outlook recovered event", { exact: true }).first()).toBeVisible();
  expect(googleReads).toBe(3);
  expect(outlookReads).toBe(3);
  expect(writes).toBe(0);
  // Explicit refresh bypasses the short background cooldown.
  await sync.click();
  await expect.poll(() => googleReads).toBe(4);
  await expect(sync).toBeEnabled();
  await expect(page.locator("html")).toHaveAttribute("data-scroll-behavior", "smooth");
});
