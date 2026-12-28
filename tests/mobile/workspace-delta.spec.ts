import { test, expect } from "@playwright/test";
import { emptyAirtelData } from "../../types/airtel";

test("Changed workspace records arrive through a checkpoint without replacing unrelated records", async ({
  page,
}) => {
  const email = "delta@example.test",
    digest = (c: string) => c.repeat(64);
  const first = {
    version: digest("a"),
    fields: { habits: digest("b"), coreRevision: digest("c") },
    records: { habits: { typing: digest("b") } },
  };
  const second = {
    version: digest("d"),
    fields: { habits: digest("e"), coreRevision: digest("f") },
    records: { habits: { typing: digest("e") } },
  };
  let deltaReads = 0;
  const habit = {
    id: "typing",
    name: "Typing",
    icon: "brain",
    streak: 1,
    completedDates: ["2026-12-06"],
  };
  await page.clock.install({ time: new Date("2026-12-07T12:00:00+05:30") });
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: { connected: true, user: { email, name: "Demo" }, events: [], unread: [] },
      });
    if (url.pathname === "/api/user-data" && req.method() === "GET")
      return route.fulfill({
        headers: { "X-Workspace-Delta": "1", ETag: `W/"wd-core-${first.version}"` },
        json: {
          authenticated: true,
          email,
          exists: true,
          dbStatus: { configured: true },
          workspaceCheckpoint: first,
          data: {
            coreRevision: 1,
            tasks: [],
            notes: [],
            customEvents: [],
            quickLinks: [],
            workspacePreferences: [],
            habits: [habit],
          },
        },
      });
    if (url.pathname === "/api/workspace-delta") {
      const body = req.postDataJSON();
      if (body.scope === "trackers")
        return route.fulfill({ status: 501, json: { error: "Unavailable" } });
      expect(body.expectedAccount).toBe(email);
      if (body.version)
        return route.fulfill({ json: { email, scope: "core", version: second.version } });
      expect(body.checkpoint.version).toBe(deltaReads ? second.version : first.version);
      deltaReads++;
      return route.fulfill({
        json: {
          email,
          scope: "core",
          delta:
            deltaReads === 1
              ? {
                  checkpoint: second,
                  set: { coreRevision: 2 },
                  collections: {
                    habits: {
                      items: [
                        { ...habit, streak: 2, completedDates: ["2026-12-06", "2026-12-07"] },
                      ],
                      order: ["typing"],
                    },
                  },
                }
              : { checkpoint: second, unchanged: true },
        },
      });
    }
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
    if (url.pathname.startsWith("/api/"))
      return route.fulfill({ status: 503, json: { error: "Unused synthetic service" } });
    return route.continue();
  });
  await page.goto("/dashboard");
  await expect(page.getByText("1 practice day", { exact: true })).toBeVisible();
  await page.clock.runFor(31000);
  await expect(page.getByText("2 practice days", { exact: true })).toBeVisible();
  expect(deltaReads).toBeGreaterThan(0);
});
