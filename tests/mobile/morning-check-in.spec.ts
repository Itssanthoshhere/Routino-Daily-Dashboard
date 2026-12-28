import { expect, test } from "@playwright/test";
import { mergeTaskRecords } from "../../lib/taskMerge";
const account = "morning-demo@example.test";
const existing = {
  id: "existing-task",
  title: "Example existing task",
  meta: "Personal",
  priority: false,
  checked: false,
  createdAt: 1,
};
const gmail = {
  id: "example-gmail-role",
  subject: "Graduate internship · Example Studio",
  from: "Example Careers",
  snippet:
    "Applications are open for a graduate engineering internship. Review eligibility and the application deadline.",
  date: "2026-12-03T07:00:00+05:30",
  source: "google",
  href: "https://mail.google.com/mail/u/0/#all/example-gmail-role",
};
test("Morning Brief previews and saves Gmail and manual opportunities without changing messages", async ({
  page,
}, testInfo) => {
  await page.clock.install({ time: new Date("2026-12-03T09:00:00+05:30") });
  let tasks: any[] = [existing],
    revision = 1,
    writes: any[] = [];
  await page.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/user-data") {
      if (req.method() === "POST") {
        const body = req.postDataJSON();
        writes.push(body);
        tasks = body.tasks
          ? mergeTaskRecords(tasks, body.tasks, body.replaceTaskIds, body.deletedTaskIds)
          : tasks;
        revision++;
        return route.fulfill({
          json: { success: true, revision, savedAt: "2026-12-03T03:30:00Z" },
        });
      }
      return route.fulfill({
        json: {
          authenticated: true,
          email: account,
          exists: true,
          data: {
            tasks,
            notes: [],
            habits: [],
            quickLinks: [],
            customEvents: [],
            focusRecords: [],
            coreRevision: revision,
          },
        },
      });
    }
    if (!["GET", "HEAD"].includes(req.method())) return route.abort();
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: {
          connected: true,
          user: { name: "Demo Guest", email: account },
          events: [],
          unread: [
            gmail,
            {
              ...gmail,
              id: "example-update",
              subject: "Your weekly campus update",
              from: "Example College",
              snippet: "This week’s campus news and events.",
              href: "https://mail.google.com/mail/u/0/#all/example-update",
            },
          ],
          sourcesStatus: { gmail: "checked" },
          unread48hStatus: "ok",
          unread48hEstimate: 2,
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
  await page.getByRole("button", { name: "Morning Brief", exact: true }).click();
  const check = page.getByRole("region", { name: "Morning check-in", exact: true });
  await expect(check.getByText("Possible opportunity", { exact: true })).toBeVisible();
  expect(
    await check.getByRole("link", { name: "College Outlook", exact: false }).getAttribute("href"),
  ).toBe("https://outlook.office.com/mail/");
  if (["desktop", "iphone-15-safari"].includes(testInfo.project.name))
    await page.screenshot({
      path: testInfo.outputPath(`morning-check-in-${testInfo.project.name}.png`),
    });
  await check.getByRole("button", { name: "Save as opportunity", exact: true }).first().click();
  const form = check.getByRole("form", { name: "Review opportunity" });
  await form.getByLabel("Application deadline (optional)", { exact: true }).fill("2026-12-10");
  expect(writes).toHaveLength(0);
  await form.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(writes).toHaveLength(0);
  await check.getByRole("button", { name: "Save as opportunity", exact: true }).first().click();
  await check.getByLabel("Application deadline (optional)", { exact: true }).fill("2026-12-10");
  await check.getByRole("button", { name: "Confirm save opportunity", exact: true }).click();
  await expect.poll(() => tasks.length).toBe(2);
  await expect(check.getByRole("button", { name: "Already tracked", exact: true })).toBeDisabled();
  expect(tasks.find((t) => t.title === gmail.subject)).toMatchObject({
    title: gmail.subject,
    link: gmail.href,
    tags: ["opportunity"],
    dueDate: "2026-12-10",
  });
  expect(tasks.find((t) => t.id === existing.id)).toEqual(existing);
  await check.getByRole("button", { name: "Add role from Outlook", exact: true }).click();
  await check.getByLabel("Role name", { exact: true }).fill("Example College placement role");
  await check.getByRole("button", { name: "Confirm save opportunity", exact: true }).click();
  await expect.poll(() => tasks.length).toBe(3);
  expect(tasks.find((t) => t.title === "Example College placement role")).toMatchObject({
    title: "Example College placement role",
    meta: "Opportunity · College Outlook",
    link: "https://outlook.office.com/mail/",
    tags: ["opportunity"],
  });
  expect(tasks.find((t) => t.title === "Example College placement role").dueDate).toBeUndefined();
  await check.getByRole("button", { name: "Add role from Outlook", exact: true }).click();
  await check.getByLabel("Role name", { exact: true }).fill("Example College placement role");
  await check.getByRole("button", { name: "Confirm save opportunity", exact: true }).click();
  await expect(check.getByRole("status")).toContainText("already tracked");
  expect(tasks).toHaveLength(3);
  await check.getByRole("button", { name: "Cancel", exact: true }).click();
  await check.getByRole("button", { name: "Add role from Outlook", exact: true }).click();
  await check.getByLabel("Role name", { exact: true }).fill("Example unsaved role");
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("routino_tasks:account:"))
        throw new DOMException("Synthetic storage failure", "QuotaExceededError");
      return original.call(this, key, value);
    };
  });
  await check.getByRole("button", { name: "Confirm save opportunity", exact: true }).click();
  await expect(check.getByRole("form", { name: "Review opportunity" })).toBeVisible();
  await expect(check.getByRole("status")).toContainText("Synthetic storage failure");
  expect(tasks).toHaveLength(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(writes.filter((write) => write.tasks)).toHaveLength(2);
  for (const write of writes) expect(write.expectedAccount).toBe(account);
});
