import { readFile } from "node:fs/promises";
import { mergeCollection } from "../../lib/collectionChanges";
import { expect, test } from "@playwright/test";
import { SEED_TRACKERS_DATA } from "../../lib/trackersSeed";
const account = "expense-search@example.test";
const row = {
  id: "shared-id",
  year: 2025,
  month: 2,
  day: 3,
  dateStr: "2025-02-03",
  item: "Example train ticket",
  category: "Travel",
  amount: 123,
  notes: "Weekend journey",
};
const journal = {
  key: "2025",
  title: "2025 Expense Journal",
  year: 2025,
  totalSpent: 123,
  totalIncome: 0,
  expenses: [
    row,
    ...Array.from({ length: 70 }, (_, i) => ({
      ...row,
      id: `other-${i}`,
      item: `Other purchase ${i}`,
      dateStr: "2025-12-03",
      month: 12,
      day: 3,
      notes: "Different entry",
    })),
  ],
};
const journals = {
  "2025": journal,
  "2026": {
    ...journal,
    key: "2026",
    title: "2026 Expense Journal",
    year: 2026,
    expenses: [{ ...row, year: 2026, dateStr: "2026-02-03" }],
  },
};
const data = {
  ...SEED_TRACKERS_DATA,
  isLive: true,
  syncAccount: account,
  journals,
  expenses: journals["2026"].expenses,
};
test("global expense search opens the correct year and exact row without writes", async ({
  page,
}) => {
  const writes: unknown[] = [];
  let deviceReports = 0;
  const paginationTasks = Array.from({ length: 25 }, (_, i) => ({
    id: `page-task-${i}`,
    title: `Pagination task ${i}`,
    meta: "",
    checked: false,
    priority: false,
    createdAt: 1,
  }));
  const paginationEvents = Array.from({ length: 25 }, (_, i) => ({
    id: `page-event-${i}`,
    summary: `Pagination event ${i}`,
    description: "Demo calendar event",
    start: { dateTime: "2026-12-03T12:00:00+05:30" },
    end: { dateTime: "2026-12-03T12:30:00+05:30" },
    source: "google",
  }));
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/device-sync" && req.method() === "POST") {
      deviceReports++;
      return route.fulfill({ json: { success: true } });
    }
    if (!["GET", "HEAD"].includes(req.method())) {
      writes.push({ path: url.pathname, body: req.postData() });
      return route.abort();
    }
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: {
          connected: true,
          user: { name: "Demo", email: account },
          events: paginationEvents,
          unread: [],
        },
      });
    if (url.pathname === "/api/user-data")
      return route.fulfill({
        json: {
          authenticated: true,
          email: account,
          exists: true,
          data: {
            tasks: paginationTasks,
            notes: [],
            habits: [],
            customEvents: [],
            quickLinks: [],
            coreRevision: 1,
          },
        },
      });
    if (url.pathname === "/api/trackers/sync")
      return route.fulfill({ json: { success: true, data } });
    if (url.pathname === "/api/tracker-workspace")
      return route.fulfill({
        json: {
          email: account,
          data: {
            subscriptions: [],
            airtel: { plan: null, records: [], deletedIds: [] },
            subscriptionJournalImported: true,
          },
          revision: 1,
        },
      });
    return route.continue();
  });
  await page.goto("/dashboard?tab=overview");
  await expect
    .poll(() =>
      page.evaluate(
        (account) => !!localStorage.getItem(`routino_tasks:account:${account}`),
        account,
      ),
    )
    .toBe(true);
  await page.keyboard.press("ControlOrMeta+k");
  const search = page.getByRole("textbox", { name: "Search workspace", exact: true });
  const results = page.getByRole("region", { name: "Global search results", exact: true });
  await search.fill("Pagination task");
  await expect(
    page.getByRole("status").filter({ hasText: "Showing 20 of 25 tasks" }),
  ).toBeVisible();
  await expect(results.getByText("Pagination task 24", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Show more tasks", exact: true }).click();
  await expect(results.getByText("Pagination task 24", { exact: true })).toBeVisible();
  await search.fill("Pagination event");
  await expect(
    page.getByRole("status").filter({ hasText: "Showing 20 of 25 calendar events" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show more calendar events", exact: true }).click();
  await expect(results.getByText("Pagination event 24", { exact: true })).toBeVisible();
  await search.fill("Pagination task");
  await expect(
    page.getByRole("status").filter({ hasText: "Showing 20 of 25 tasks" }),
  ).toBeVisible();
  await search.fill("Other purchase");
  await expect(
    page.getByRole("status").filter({ hasText: "Showing 30 of 70 workspace results" }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export matching expenses CSV", exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("routino-matching-expenses.csv");
  const exported = await readFile((await file.path())!, "utf8");
  expect(exported.match(/Other purchase /g)).toHaveLength(70);
  expect(exported).toContain("Other purchase 69");
  expect(exported).not.toContain("Example train ticket");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "CSV download requested for 70 matching expense rows." }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Show more workspace results", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Showing 60 of 70 workspace results" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show more workspace results", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Showing 70 of 70 workspace results" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Show more workspace results", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByLabel("Minimum expense amount (₹)", { exact: true }).fill("100");
  await expect(
    page.getByRole("status").filter({ hasText: "Showing 30 of 70 workspace results" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show more workspace results", exact: true }).click();
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("ControlOrMeta+k");
  await search.fill("Other purchase");
  await expect(
    page.getByRole("status").filter({ hasText: "Showing 30 of 70 workspace results" }),
  ).toBeVisible();
  await expect(page.getByRole("button").filter({ hasText: "Other purchase 69" })).toHaveCount(0);
  await search.fill("weekend");
  const target = page
    .getByRole("button")
    .filter({ hasText: "Example train ticket" })
    .filter({ hasText: "2025 Expense Journal" });
  await expect(target).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Matching expense totals", exact: true }),
  ).toContainText("2 matching expense rows");
  await expect(
    page.getByRole("region", { name: "Matching expense totals", exact: true }),
  ).toContainText("₹246");
  const crossYear = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export matching expenses CSV", exact: true }).click();
  const crossCsv = await readFile((await (await crossYear).path())!, "utf8");
  expect(crossCsv).toContain("2025 Expense Journal");
  expect(crossCsv).toContain("2026 Expense Journal");
  expect(crossCsv.match(/Example train ticket/g)).toHaveLength(2);
  expect(crossCsv).not.toContain("Other purchase");

  await expect(
    page
      .getByRole("button")
      .filter({ hasText: "Example train ticket" })
      .filter({ hasText: "2026 Expense Journal" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByLabel("Minimum expense amount (₹)", { exact: true }).fill("123");
  await page.getByLabel("Maximum expense amount (₹)", { exact: true }).fill("122");
  await expect(
    page.getByRole("alert").filter({ hasText: "Maximum amount must be at least the minimum." }),
  ).toBeVisible();
  await page.getByLabel("Maximum expense amount (₹)", { exact: true }).fill("123");
  await expect(target).toBeVisible();
  await target.click();
  await expect(page).toHaveURL(/sub=expenses/);
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Transaction opened from global search · 2025 Expense Journal" }),
  ).toBeVisible();
  await expect(
    page.getByText("Example train ticket", { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Other purchase 0", { exact: true }).filter({ visible: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Show all journal transactions", exact: true }).click();
  await expect(
    page.getByText("Other purchase 0", { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  // Ensure the normal delayed heartbeat ran; it must not count as a record edit.
  await expect.poll(() => deviceReports).toBeGreaterThan(0);
  expect(writes).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
});

test("named searches save only on request and preserve unrelated preferences", async ({ page }) => {
  let preferences: any[] = [
    { id: "display", textSize: "standard", reduceMotion: false, contrast: "standard" },
  ];
  let revision = 1;
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/user-data") {
      if (req.method() === "POST") {
        const body = req.postDataJSON();
        if (body.workspacePreferences)
          preferences = body.collectionChanges?.workspacePreferences
            ? mergeCollection(
                preferences,
                body.workspacePreferences,
                body.collectionChanges.workspacePreferences,
              )
            : body.workspacePreferences;
        return route.fulfill({
          json: { success: true, revision: ++revision, savedAt: new Date().toISOString() },
        });
      }
      return route.fulfill({
        json: {
          authenticated: true,
          email: account,
          exists: true,
          data: {
            tasks: [],
            notes: [],
            habits: [],
            customEvents: [],
            quickLinks: [],
            workspacePreferences: preferences,
            coreRevision: revision,
          },
        },
      });
    }
    if (!["GET", "HEAD"].includes(req.method())) return route.abort();
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: { connected: true, user: { name: "Demo", email: account }, events: [], unread: [] },
      });
    if (url.pathname === "/api/trackers/sync")
      return route.fulfill({ json: { success: true, data } });
    if (url.pathname === "/api/tracker-workspace")
      return route.fulfill({
        json: {
          email: account,
          data: {
            subscriptions: [],
            airtel: { plan: null, records: [], deletedIds: [] },
            subscriptionJournalImported: true,
          },
          revision: 1,
        },
      });
    return route.continue();
  });
  await page.goto("/dashboard?tab=overview");
  await expect
    .poll(() =>
      page.evaluate(
        (account) => !!localStorage.getItem(`routino_workspace_preferences:account:${account}`),
        account,
      ),
    )
    .toBe(true);
  await page.keyboard.press("ControlOrMeta+k");
  const query = page.getByRole("textbox", { name: "Search workspace", exact: true });
  await query.fill("weekend");
  expect(preferences.some((value) => value.id === "saved-searches")).toBe(false);
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByLabel("Minimum expense amount (₹)", { exact: true }).fill("100");
  await page.getByRole("button", { name: /^Saved searches/ }).click();
  await page.getByRole("textbox", { name: "Search name", exact: true }).fill("Travel example");
  await page.getByRole("button", { name: "Save current search", exact: true }).click();
  await expect.poll(() => preferences.some((value) => value.id === "saved-searches")).toBe(true);
  expect(preferences.find((value) => value.id === "display")).toEqual({
    id: "display",
    textSize: "standard",
    reduceMotion: false,
    contrast: "standard",
  });
  await page.keyboard.press("Escape");
  await page.reload();
  await expect
    .poll(() =>
      page.evaluate(
        (account) =>
          JSON.parse(
            localStorage.getItem(`routino_workspace_preferences:account:${account}`) || "[]",
          ).some((value: any) => value.id === "saved-searches"),
        account,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Search or command palette", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Search workspace", exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Saved searches/ }).click();
  await page.getByRole("button", { name: "Travel example", exact: true }).click();
  await expect(query).toHaveValue("weekend");
  await expect(page.getByLabel("Minimum expense amount (₹)", { exact: true })).toHaveValue("100");
  await page.getByRole("button", { name: "Remove Travel example", exact: true }).click();
  expect(preferences.find((value) => value.id === "saved-searches").entries).toHaveLength(1);
  await page.getByRole("button", { name: "Confirm remove Travel example", exact: true }).click();
  await expect
    .poll(() => preferences.find((value) => value.id === "saved-searches").entries.length)
    .toBe(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
});
