import { expect, test } from "@playwright/test";
test.use({ timezoneId: "Asia/Kolkata" });
const account = "weekly-review@example.test";
const done = {
  id: "weekly-done",
  title: "Example completed task",
  meta: "Work",
  checked: true,
  priority: false,
  createdAt: 1,
  activity: [{ action: "Completed", at: Date.parse("2026-11-30T09:00:00+05:30") }],
};
const core = {
  tasks: [
    done,
    {
      ...done,
      id: "weekly-priority",
      title: "Example unfinished priority",
      checked: false,
      priority: true,
      activity: [],
    },
  ],
  focusRecords: [
    {
      id: "weekly-focus",
      kind: "session",
      taskTitle: "Example focus",
      minutes: 25,
      completedAt: "2026-12-01T10:00:00+05:30",
    },
  ],
  habits: [
    {
      id: "weekly-habit",
      name: "Example reading habit",
      streak: 0,
      completedDates: ["2026-11-30", "2026-12-01"],
      target: { frequency: "weekly", count: 3 },
    },
  ],
  notes: [],
  customEvents: [],
  quickLinks: [],
  coreRevision: 1,
};
const plan = {
  id: "weekly-renewal",
  name: "Example weekly renewal",
  amount: 69,
  currency: "INR",
  cycle: "monthly",
  status: "active",
  category: "Music",
  notes: "",
  renewalDate: "2026-12-08",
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
    (cache) => localStorage.setItem("routino_trackers_v2:guest", JSON.stringify(cache)),
    cache,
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
  await expect
    .poll(() =>
      page.evaluate(
        (account) => !!localStorage.getItem(`routino_tasks:account:${account}`),
        account,
      ),
    )
    .toBe(true);
});
test("weekly review shows saved progress without changing records and fits the viewport", async ({
  page,
}) => {
  const read = () =>
    page.evaluate(
      (account) => ({
        tasks: localStorage.getItem(`routino_tasks:account:${account}`),
        focus: localStorage.getItem(`routino_focus_records:account:${account}`),
        habits: localStorage.getItem(`routino_habits:account:${account}`),
        trackers: localStorage.getItem("routino_trackers_v2:guest"),
      }),
      account,
    );
  const before = await read();
  await page
    .locator("summary")
    .filter({ hasText: /^Weekly review/ })
    .click();
  await expect(page.getByText("Completed this week", { exact: true }).locator("..")).toContainText(
    "1",
  );
  await expect(page.getByRole("region", { name: "Focus in weekly review" })).toContainText(
    "25 minutes across 1 recorded timer session",
  );
  await expect(page.getByRole("region", { name: "Priorities in weekly review" })).toContainText(
    "Example unfinished priority",
  );
  await expect(page.getByRole("region", { name: "Habits in weekly review" })).toContainText(
    "2 / 3 weekly target",
  );
  await expect(page.getByRole("region", { name: "Renewals in weekly review" })).toContainText(
    "Example weekly renewal",
  );
  await expect(page.getByText("Nov 30 – Dec 2 · Week so far", { exact: true })).toBeVisible();
  await page.getByText("About this week", { exact: true }).click();
  await expect(page.getByText(/Loaded records only, Monday through now/)).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  expect(await read()).toEqual(before);
});
test("weekly review links open existing tools without completing or rescheduling records", async ({
  page,
}) => {
  const open = async () => {
    await page.goto("/dashboard?tab=overview");
    await page
      .locator("summary")
      .filter({ hasText: /^Weekly review/ })
      .click();
  };
  await open();
  await page.getByRole("button", { name: "Review weekly tasks", exact: true }).click();
  await expect(page).toHaveURL(/tab=tasks/);
  await open();
  await page.getByRole("button", { name: "Review habits", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Manage habits", exact: true })).toBeVisible();
  await open();
  await page.getByRole("button", { name: "Open focus timer", exact: true }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Focus timer", exact: true })
      .getByRole("button", { name: "Start Focus", exact: true }),
  ).toBeVisible();
  await open();
  await page.getByRole("button", { name: "Review upcoming renewals", exact: true }).click();
  await expect(page).toHaveURL(/tab=trackers.*sub=subscriptions/);
  expect(
    await page.evaluate(
      (account) => JSON.parse(localStorage.getItem(`routino_tasks:account:${account}`) || "[]"),
      account,
    ),
  ).toEqual(core.tasks);
});
test("week-to-date dates refresh when the local week changes", async ({ page }) => {
  await page
    .locator("summary")
    .filter({ hasText: /^Weekly review/ })
    .click();
  await page.clock.setSystemTime(new Date("2026-12-07T00:01:00+05:30"));
  await page.clock.runFor(60001);
  await expect(page.getByText("Dec 7 – Dec 7 · Week so far", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Focus in weekly review" })).toContainText(
    "0 minutes across 0 recorded timer sessions",
  );
});
