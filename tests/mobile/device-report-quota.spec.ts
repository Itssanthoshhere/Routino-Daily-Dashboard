import { test, expect } from "@playwright/test";
import { emptyAirtelData } from "../../types/airtel";

test("Device reports pause on database quota and resume after explicit recovery", async ({
  page,
}) => {
  const email = "device-quota@example.test";
  let reports = 0;
  await page.clock.install();
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: { connected: true, user: { email, name: "Demo" }, events: [], unread: [] },
      });
    if (url.pathname === "/api/user-data")
      return route.fulfill({
        json: {
          authenticated: true,
          email,
          exists: true,
          dbStatus: { configured: true },
          data: {
            coreRevision: 1,
            tasks: [],
            habits: [],
            notes: [],
            quickLinks: [],
            customEvents: [],
            workspacePreferences: [],
          },
        },
      });
    if (url.pathname === "/api/tracker-workspace")
      return route.fulfill({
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
    if (url.pathname === "/api/device-sync" && route.request().method() === "POST") {
      reports++;
      return route.fulfill(
        reports === 1
          ? { status: 503, json: { code: "DATABASE_QUOTA", error: "Database quota reached" } }
          : { json: { success: true } },
      );
    }
    if (url.pathname.startsWith("/api/"))
      return route.fulfill({ status: 503, json: { error: "Unused synthetic service" } });
    return route.continue();
  });
  await page.goto("/dashboard");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("routino_verified_workspace_account")))
    .toBe(email);
  await page.clock.runFor(2000);
  await expect
    .poll(() =>
      page.evaluate((email) => localStorage.getItem("routino_database_quota:" + email), email),
    )
    .toBe("paused");
  expect(reports).toBe(1);
  await page.clock.runFor(360000);
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("online"));
  });
  await page.clock.runFor(2000);
  expect(reports).toBe(1);
  await page.evaluate((email) => {
    localStorage.removeItem("routino_database_quota:" + email);
    window.dispatchEvent(new Event("routino:database-quota"));
  }, email);
  await page.clock.runFor(2000);
  await expect.poll(() => reports).toBe(2);
});
