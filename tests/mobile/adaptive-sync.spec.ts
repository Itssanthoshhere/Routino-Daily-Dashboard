import { test, expect } from "@playwright/test";
import { emptyAirtelData } from "../../types/airtel";

test("tabs share a workspace poller and receive changed data", async ({
  context,
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Web Locks integration is exercised in Chromium.");
  const email = "adaptive-demo@example.test";
  let revision = 1;
  const reads = new Map<object, number>();
  await context.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: { connected: true, user: { email, name: "Demo" }, events: [], unread: [] },
      });
    if (url.pathname === "/api/user-data" || url.pathname === "/api/tracker-workspace") {
      if (request.method() !== "GET") return route.abort();
      const owner = request.frame().page();
      reads.set(owner, (reads.get(owner) || 0) + 1);
      if (url.pathname === "/api/user-data")
        return route.fulfill({
          headers: { ETag: `"core-${revision}"` },
          json: {
            authenticated: true,
            email,
            exists: true,
            data: {
              coreRevision: revision,
              tasks: [],
              notes: [],
              customEvents: [],
              quickLinks: [],
              workspacePreferences: [],
              habits: [
                {
                  id: "typing",
                  name: "Typing",
                  icon: "brain",
                  streak: revision,
                  completedDates: revision === 1 ? ["2026-12-06"] : ["2026-12-06", "2026-12-07"],
                },
              ],
            },
          },
        });
      return route.fulfill({
        headers: { ETag: '"tracker-1"' },
        json: {
          email,
          revision: 1,
          dbStatus: { configured: true },
          data: {
            subscriptions: [],
            airtel: emptyAirtelData(),
            subscriptionJournalImported: false,
          },
        },
      });
    }
    if (url.pathname.startsWith("/api/"))
      return route.fulfill({ status: 503, json: { error: "Unused synthetic service" } });
    return route.continue();
  });
  await page.clock.install({ time: new Date("2026-12-07T12:00:00+05:30") });
  await page.goto("/dashboard");
  test.skip(
    !(await page.evaluate(() => !!navigator.locks && typeof BroadcastChannel !== "undefined")),
    "Browser lacks coordination APIs.",
  );
  await expect(page.getByText("1 practice day", { exact: true })).toBeVisible();
  const second = await context.newPage();
  await second.clock.install({ time: new Date("2026-12-07T12:00:00+05:30") });
  await second.goto("/dashboard");
  await expect(second.getByText("1 practice day", { exact: true })).toBeVisible();
  expect(reads.get(second) || 0).toBe(0);
  revision = 2;
  await page.clock.runFor(1100);
  await second.clock.runFor(1100);
  await second.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(second.getByText("2 practice days", { exact: true })).toBeVisible();
  expect(reads.get(second) || 0).toBe(0);
  await second.close();
});
