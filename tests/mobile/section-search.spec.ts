import { expect, test } from "@playwright/test";
const account = "section-search@example.test";
const task = {
  id: "search-task",
  title: "Example task",
  meta: "Work",
  checked: false,
  priority: false,
  createdAt: 1,
  projectName: "Orbit",
  tags: ["college"],
};
const plan = {
  id: "search-plan",
  name: "Example provider",
  planName: "Student annual",
  amount: 69,
  currency: "INR",
  cycle: "monthly",
  status: "active",
  category: "Music",
  notes: "General note",
  renewalDate: "2027-01-01",
  payments: [
    {
      date: "2026-12-01",
      amount: 69,
      journal: "manual",
      rowId: "example",
      notes: "Voucher ABC[12] received",
    },
  ],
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
  await page.addInitScript(
    (cache) => localStorage.setItem("routino_trackers_v2:guest", JSON.stringify(cache)),
    cache,
  );
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198" || !["GET", "HEAD"].includes(req.method()))
      return route.abort();
    if (url.pathname === "/api/user-data")
      return route.fulfill({
        json: {
          authenticated: true,
          email: account,
          exists: true,
          data: {
            tasks: [task],
            notes: [],
            habits: [],
            customEvents: [],
            quickLinks: [],
            coreRevision: 1,
          },
        },
      });
    return route.continue();
  });
});
test("task project and hashtag matches show context counts and clear without saving", async ({
  page,
}) => {
  await page.goto("/dashboard?tab=tasks");
  const search = page.getByRole("textbox", { name: "Search tasks", exact: true });
  await expect
    .poll(() =>
      page.evaluate(
        (account) =>
          JSON.parse(localStorage.getItem(`routino_tasks:account:${account}`) || "[]").some(
            (item: any) => item.id === "search-task",
          ),
        account,
      ),
    )
    .toBe(true);
  await expect(
    page.locator("#task-row-search-task").getByText("Example task", { exact: true }),
  ).toBeVisible();
  await search.fill(" Orbit ");
  await expect(page.getByRole("status").filter({ hasText: "1 matching task" })).toBeVisible();
  await expect(page.locator("mark").filter({ hasText: "Orbit" })).toBeVisible();
  await search.fill("#college");
  await expect(page.locator("mark").filter({ hasText: "#college" })).toBeVisible();
  await search.fill("missing");
  await expect(page.getByRole("status").filter({ hasText: "0 matching tasks" })).toBeVisible();
  await page.getByRole("button", { name: "Clear task search", exact: true }).click();
  await expect(search).toHaveValue("");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  expect(
    await page.evaluate(
      (account) => JSON.parse(localStorage.getItem(`routino_tasks:account:${account}`) || "[]"),
      account,
    ),
  ).toEqual([task]);
});
test("subscription plan and literal payment-note searches preserve recorded payments", async ({
  page,
}) => {
  await page.goto("/dashboard?tab=trackers&sub=subscriptions");
  const search = page.getByRole("textbox", { name: "Search subscriptions", exact: true });
  await expect
    .poll(() =>
      page.evaluate(
        (account) =>
          JSON.parse(localStorage.getItem(`routino_tasks:account:${account}`) || "[]").some(
            (item: any) => item.id === "search-task",
          ),
        account,
      ),
    )
    .toBe(true);
  await expect(page.locator("#subscription-search-plan")).toBeVisible();
  await search.fill("student");
  await expect(
    page.getByRole("status").filter({ hasText: "1 matching subscription" }),
  ).toBeVisible();
  await expect(
    page
      .locator("mark")
      .filter({ hasText: /student/i })
      .first(),
  ).toBeVisible();
  await search.fill("ABC[12]");
  await expect(page.getByText("Payment note match ·", { exact: true })).toBeVisible();
  await expect(page.locator("mark").filter({ hasText: "ABC[12]" }).first()).toBeVisible();
  await page.getByRole("combobox", { name: "Filter by status" }).selectOption("cancelled");
  await expect(
    page.getByRole("status").filter({ hasText: "0 matching subscriptions" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear subscription search", exact: true }).click();
  await expect(search).toHaveValue("");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("routino_trackers_v2:guest") || "{}").data.subscriptions,
    ),
  ).toEqual([plan]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
});
