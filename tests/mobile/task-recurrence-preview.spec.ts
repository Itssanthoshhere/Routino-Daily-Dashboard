import { expect, test } from "@playwright/test";
test.use({ timezoneId: "Asia/Kolkata" });
const account = "recurrence-preview@example.test";
const task = {
  id: "example-repeat",
  title: "Example recurring task",
  meta: "Work",
  checked: false,
  priority: false,
  createdAt: 1,
  dueDate: "2027-01-31",
  recurrence: { frequency: "monthly", interval: 1, anchorDate: "2027-01-31", until: "2027-03-31" },
};
const tasks = [
  task,
  {
    ...task,
    id: "paused-repeat",
    title: "Paused recurring task",
    recurrence: { ...task.recurrence, paused: true },
  },
];
test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-02T12:00:00+05:30") });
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
            tasks,
            notes: [],
            habits: [],
            customEvents: [],
            quickLinks: [],
            workspacePreferences: [],
            focusRecords: [],
            coreRevision: 1,
          },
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
});
test("draft repeat changes preview five dates without saving tasks", async ({ page }) => {
  const before = await page.evaluate(
    (account) => localStorage.getItem(`routino_tasks:account:${account}`),
    account,
  );
  await page.getByRole("button", { name: "Add task", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Task editor", exact: true });
  await dialog.getByRole("combobox", { name: "Repeat", exact: true }).selectOption("weekdays");
  const preview = dialog.getByRole("region", { name: "Repeat schedule preview" });
  await expect(preview.locator("time")).toHaveCount(5);
  expect(
    await preview
      .locator("time")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("datetime"))),
  ).toEqual(["2026-12-03", "2026-12-04", "2026-12-07", "2026-12-08", "2026-12-09"]);
  await dialog.getByRole("combobox", { name: "Repeat", exact: true }).selectOption("monthly");
  await dialog.getByLabel("Due date", { exact: true }).fill("2027-01-31");
  expect(
    await preview
      .locator("time")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("datetime"))),
  ).toEqual(["2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31", "2027-06-30"]);
  await dialog.getByLabel("End repeat (optional)", { exact: true }).fill("2027-03-31");
  await expect(preview.locator("time")).toHaveCount(2);
  await expect(preview).toContainText("nothing is saved by this preview");
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(
    await page.evaluate(
      (account) => localStorage.getItem(`routino_tasks:account:${account}`),
      account,
    ),
  ).toBe(before);
});
test("single occurrence edits explain unchanged future series and respect the saved anchor", async ({
  page,
}) => {
  await page.goto("/dashboard?tab=tasks");
  await page.getByRole("button", { name: "Edit Example recurring task", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Task editor", exact: true }),
    preview = dialog.getByRole("region", { name: "Repeat schedule preview" });
  expect(
    await preview
      .locator("time")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("datetime"))),
  ).toEqual(["2027-02-28", "2027-03-31"]);
  await dialog.getByLabel("Apply changes to", { exact: false }).selectOption("occurrence");
  await expect(preview).toContainText("The saved future series stays unchanged");
  await expect(preview.locator("time")).toHaveCount(0);
  await dialog.getByLabel("Apply changes to", { exact: false }).selectOption("future");
  await expect(preview.locator("time")).toHaveCount(2);
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(
    await page.evaluate(
      (account) => JSON.parse(localStorage.getItem(`routino_tasks:account:${account}`) || "[]"),
      account,
    ),
  ).toEqual(tasks);
});
test("paused series and invalid drafts show guidance instead of misleading dates", async ({
  page,
}) => {
  await page.goto("/dashboard?tab=tasks");
  await page.getByRole("button", { name: "Edit Paused recurring task", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Task editor", exact: true }),
    preview = dialog.getByRole("region", { name: "Repeat schedule preview" });
  await expect(preview).toContainText("Series paused");
  await expect(preview.locator("time")).toHaveCount(0);
  await dialog.getByLabel("Repeat every (months)", { exact: true }).fill("0");
  await expect(preview).toContainText("Choose a valid due date");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
});
