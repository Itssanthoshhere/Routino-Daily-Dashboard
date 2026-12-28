import { test, expect } from "@playwright/test";
import { emptyAirtelData } from "../../types/airtel";

for (const scenario of [
  {
    zone: "Asia/Kolkata",
    instant: "2027-01-01T00:05:00+05:30",
    weekday: "Friday",
    date: "Friday, January 1",
    month: "2027-01",
    previous: "2026-12",
  },
  {
    zone: "America/Los_Angeles",
    instant: "2026-11-30T23:55:00-08:00",
    weekday: "Monday",
    date: "Monday, November 30",
    month: "2026-11",
    previous: "2026-10",
  },
])
  test.describe(scenario.zone, () => {
    test.use({ timezoneId: scenario.zone });
    test("server snapshot hydrates then restores local day, week, habits and selected month", async ({
      page,
    }) => {
      await page.clock.install({ time: new Date(scenario.instant) });
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      const email = "calendar@example.test";
      let writes = 0;
      const remote: any = {
        coreRevision: 1,
        tasks: [],
        notes: [],
        habits: [{ id: "habit", name: "Read", streak: 0, completedDates: [] }],
        quickLinks: [],
        customEvents: [],
        workspacePreferences: [],
      };
      await page.route("**/*", (route) => {
        const request = route.request(),
          url = new URL(request.url());
        if (url.origin !== "http://127.0.0.1:3198")
          return route.fulfill(
            url.hostname === "fonts.googleapis.com"
              ? { contentType: "text/css", body: "" }
              : { json: {} },
          );
        if (url.pathname === "/api/dashboard")
          return route.fulfill({
            json: {
              connected: true,
              user: { email, name: "Calendar fixture" },
              events: [],
              unread: [],
            },
          });
        if (url.pathname === "/api/user-data") {
          if (request.method() !== "GET") writes++;
          return route.fulfill({
            json: {
              authenticated: true,
              email,
              exists: true,
              dbStatus: { configured: true },
              data: remote,
            },
          });
        }
        if (url.pathname === "/api/tracker-workspace") {
          if (request.method() !== "GET") writes++;
          return route.fulfill({
            json: {
              email,
              revision: 1,
              dbStatus: { configured: true },
              data: {
                subscriptions: [],
                airtel: emptyAirtelData(),
                subscriptionJournalImported: true,
              },
            },
          });
        }
        if (url.pathname === "/api/sync-health")
          return route.fulfill({
            json: {
              checkedAt: scenario.instant,
              database: {
                configured: true,
                provider: "synthetic",
                reachable: true,
                updatedAt: null,
              },
              snapshots: { supported: true, reachable: true, latestAt: null },
              external: { configured: false, reachable: false, latestAt: null },
            },
          });
        if (url.pathname.startsWith("/api/")) return route.fulfill({ json: { connected: false } });
        return route.continue();
      });
      const html = await (await page.request.get("/dashboard")).text();
      expect(html).toContain("Make today count");
      expect(html).toContain("Week ahead events");
      expect(html).toContain("Your ");
      await page.goto("/dashboard");
      await expect(page.getByText(`Your ${scenario.weekday}`, { exact: true })).toBeVisible();
      await expect(page.getByText(scenario.date, { exact: false })).toBeVisible();
      const week = page.getByRole("region", { name: "Week ahead events", exact: true });
      await expect(week.locator(".grid-cols-7 > div").first()).toContainText(
        scenario.weekday.slice(0, 3).toUpperCase(),
      );
      const month = page.getByLabel("Review month", { exact: true });
      await page.getByText("Monthly review", { exact: true }).click();
      await expect(month).toHaveValue(scenario.month);
      const completed = page
        .getByText("Dated completed tasks", { exact: true })
        .locator("..")
        .locator("strong");
      await expect(completed).toHaveText("0");
      remote.tasks = [
        {
          id: "completed-later",
          title: "Completed after mount",
          meta: "",
          checked: true,
          priority: false,
          createdAt: 1,
          activity: [
            { id: "later", action: "Completed", at: Date.parse(scenario.instant) + 30000 },
          ],
        },
      ];
      remote.coreRevision = 2;
      await page.clock.runFor(61000);
      await expect(completed).toHaveText("1");
      await month.fill(scenario.previous);
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await expect(month).toHaveValue(scenario.previous);
      await page.getByRole("heading", { name: "Make today count.", exact: true }).click();
      expect(writes).toBe(0);
      expect(errors).toEqual([]);
    });
  });
