import { expect, test } from "@playwright/test";
test.use({ timezoneId: "Asia/Kolkata" });
const account = "gap-preview@example.test";
const task = {
  id: "gap-task",
  title: "Example focus task",
  meta: "Work",
  checked: false,
  priority: false,
  createdAt: 1,
};
test("gap choices preview before booking, reset review and preserve task data", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-12-02T12:00:00+05:30") });
  let bookings = 0;
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.pathname === "/api/calendar/focus" && req.method() === "POST") {
      bookings++;
      return route.fulfill({
        status: 503,
        json: {
          error:
            "Could not recheck every connected calendar. No session was created; retry after syncing your calendars.",
        },
      });
    }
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
  const before = await page.evaluate(
    (account) => localStorage.getItem(`routino_tasks:account:${account}`),
    account,
  );
  const trigger = page.getByRole("button", { name: "Quick capture", exact: true });
  if (await trigger.isVisible()) await trigger.click();
  else await page.keyboard.press("q");
  await page
    .getByRole("group", { name: "Quick Capture actions" })
    .getByRole("button", { name: "Focus", exact: true })
    .click();
  await page.getByRole("button", { name: "Open focus timer", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Focus timer", exact: true });
  await dialog.getByRole("button", { name: "Find focus time in Calendar", exact: true }).click();
  await expect(dialog.getByText(/Calendar coverage may be incomplete/)).toBeVisible();
  await dialog.getByRole("combobox", { name: "Task", exact: true }).selectOption(task.id);
  for (const minutes of [15, 30, 60]) {
    await dialog.getByRole("button", { name: `${minutes} min`, exact: true }).click();
    await dialog.getByRole("button", { name: "Review selected time", exact: true }).click();
    const preview = dialog.getByRole("region", { name: "Booking preview" });
    await expect(preview).toContainText(`${minutes} minutes`);
    await expect(preview).toContainText(/Asia\/(Calcutta|Kolkata)/);
    expect(bookings).toBe(0);
  }
  await page.clock.fastForward(16 * 60000);
  await expect(dialog.getByRole("region", { name: "Booking preview" })).toHaveCount(0);
  expect(bookings).toBe(0);
  await dialog.getByRole("button", { name: "Review selected time", exact: true }).click();
  await expect(dialog.getByRole("region", { name: "Booking preview" })).toBeVisible();
  await dialog.getByRole("button", { name: "Refresh suggestions", exact: true }).click();
  await expect(dialog.getByRole("region", { name: "Booking preview" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Review selected time", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Approve & schedule into Google Calendar", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText("No session was created");
  expect(bookings).toBe(1);
  expect(
    await page.evaluate(
      (account) => localStorage.getItem(`routino_tasks:account:${account}`),
      account,
    ),
  ).toBe(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
