import { expect, test } from "@playwright/test";
test.use({ timezoneId: "Asia/Kolkata" });
const account = "daily-review@example.test";
const task = {
  id: "review-completed",
  title: "Example completed task",
  meta: "Work",
  checked: true,
  priority: false,
  createdAt: 1,
  activity: [{ action: "Completed", at: Date.parse("2026-12-02T09:00:00+05:30") }],
};
const core = {
  tasks: [
    task,
    {
      ...task,
      id: "review-overdue",
      title: "Example overdue task",
      checked: false,
      dueDate: "2026-12-01",
      activity: [],
    },
  ],
  focusRecords: [
    {
      id: "review-focus",
      kind: "session",
      taskTitle: "Example focus",
      minutes: 25,
      completedAt: "2026-12-02T10:00:00+05:30",
    },
  ],
  customEvents: [
    {
      id: "review-tomorrow",
      summary: "Example early UTC event",
      start: { dateTime: "2026-12-02T19:00:00Z" },
      end: { dateTime: "2026-12-02T20:00:00Z" },
    },
  ],
  notes: [],
  habits: [],
  quickLinks: [],
  coreRevision: 1,
};
const plan = {
  id: "review-renewal",
  name: "Example renewal choice",
  amount: 69,
  currency: "INR",
  cycle: "monthly",
  status: "active",
  category: "Music",
  notes: "",
  renewalDate: "2026-12-03",
};
const cache = {
  data: {
    subscriptions: [plan],
    airtel: { records: [], plan: null, deletedIds: [] },
    subscriptionJournalImported: true,
  },
  revision: 0,
  pending: false,
};
test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-02T12:00:00+05:30") });
  await page.addInitScript(
    ({ account, cache }) =>
      localStorage.setItem("routino_trackers_v2:guest", JSON.stringify(cache)),
    { account, cache },
  );
  await page.route("**/*", (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (url.origin !== "http://127.0.0.1:3198" || !["GET", "HEAD"].includes(request.method()))
      return route.abort();
    if (url.pathname === "/api/user-data")
      return route.fulfill({
        json: { authenticated: true, email: account, exists: true, data: core },
      });
    return route.continue();
  });
  await page.goto("/dashboard?tab=overview");
  await page
    .locator("summary")
    .filter({ hasText: /^Daily review/ })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Tasks in daily review", exact: true })
      .getByText("✓ Example completed task", { exact: true }),
  ).toBeVisible();
});
test("daily review shows recorded summaries without changing source records", async ({ page }) => {
  const before = await page.evaluate(
    (account) => ({
      tasks: localStorage.getItem(`routino_tasks:account:${account}`),
      focus: localStorage.getItem(`routino_focus_records:account:${account}`),
      trackers: localStorage.getItem("routino_trackers_v2:guest"),
    }),
    account,
  );
  await expect(page.getByText("Overdue · Example overdue task", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Focus in daily review", exact: true }),
  ).toContainText("25 minutes across 1 recorded timer session");
  await expect(
    page.getByRole("region", { name: "Tomorrow in daily review", exact: true }),
  ).toContainText("Example early UTC event");
  await expect(
    page.getByRole("region", { name: "Renewals in daily review", exact: true }),
  ).toContainText("Example renewal choice");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  const after = await page.evaluate(
    (account) => ({
      tasks: localStorage.getItem(`routino_tasks:account:${account}`),
      focus: localStorage.getItem(`routino_focus_records:account:${account}`),
      trackers: localStorage.getItem("routino_trackers_v2:guest"),
    }),
    account,
  );
  expect(after).toEqual(before);
});
test("daily review links open existing tasks calendar and subscriptions", async ({ page }) => {
  await page.getByRole("button", { name: "Review tasks", exact: true }).click();
  await expect(page).toHaveURL(/tab=tasks/);
  await page.goto("/dashboard?tab=overview");
  await page
    .locator("summary")
    .filter({ hasText: /^Daily review/ })
    .click();
  await page.getByRole("button", { name: "Open calendar", exact: true }).click();
  await expect(page).toHaveURL(/tab=calendar/);
  await page.goto("/dashboard?tab=overview");
  await page
    .locator("summary")
    .filter({ hasText: /^Daily review/ })
    .click();
  await page.getByRole("button", { name: "Review renewals", exact: true }).click();
  await expect(page).toHaveURL(/tab=trackers.*sub=subscriptions/);
});
