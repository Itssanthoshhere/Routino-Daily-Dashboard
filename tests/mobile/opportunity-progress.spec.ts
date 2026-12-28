import { expect, test } from "@playwright/test";
import { mergeTaskRecords } from "../../lib/taskMerge";
const account = "opportunity-progress@example.test";
const role = {
  id: "example-role",
  title: "Example graduate role",
  meta: "Opportunity · Gmail",
  tags: ["opportunity"],
  priority: false,
  checked: false,
  createdAt: 1,
  dueDate: "2026-12-10",
  link: "https://example.com/role",
};
const ordinary = {
  id: "example-other",
  title: "Example ordinary task",
  meta: "Personal",
  priority: false,
  checked: false,
  createdAt: 2,
};
test("opportunity progress previews cancels saves and reloads independently of task completion and deadline", async ({
  page,
}) => {
  let tasks: any[] = [role, ordinary],
    revision = 1,
    writes = 0;
  await page.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/user-data") {
      if (req.method() === "POST") {
        const body = req.postDataJSON();
        if (body.tasks) {
          writes++;
          tasks = mergeTaskRecords(tasks, body.tasks, body.replaceTaskIds, body.deletedTaskIds);
        }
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
            tasks,
            notes: [],
            habits: [],
            customEvents: [],
            quickLinks: [],
            coreRevision: revision,
          },
        },
      });
    }
    if (!["GET", "HEAD"].includes(req.method())) return route.abort();
    return route.continue();
  });
  await page.goto("/dashboard?tab=tasks");
  await expect(page.getByText("To apply", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: `Edit ${role.title}`, exact: true }).click();
  let editor = page.getByRole("dialog", { name: "Task editor", exact: true });
  await editor.getByLabel("Application stage", { exact: true }).selectOption("Applied");
  await editor.getByLabel("Follow-up date (optional)", { exact: true }).fill("2026-12-06");
  await editor.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(writes).toBe(0);
  expect(tasks).toEqual([role, ordinary]);
  await page.getByRole("button", { name: `Edit ${role.title}`, exact: true }).click();
  editor = page.getByRole("dialog", { name: "Task editor", exact: true });
  await expect(editor.getByLabel("Application stage", { exact: true })).toHaveValue("To apply");
  await editor.getByLabel("Application stage", { exact: true }).selectOption("Interview");
  await editor.getByLabel("Follow-up date (optional)", { exact: true }).fill("2026-12-06");
  await editor.getByRole("button", { name: "Save changes", exact: false }).click();
  await expect
    .poll(() => tasks.find((t) => t.id === role.id)?.opportunityProgress)
    .toEqual({ stage: "Interview", followUpDate: "2026-12-06" });
  await expect
    .poll(() =>
      page.evaluate(
        (account) =>
          !!JSON.parse(localStorage.getItem(`routino_workspace_pending:${account}`) || "{}").tasks,
        account,
      ),
    )
    .toBe(false);
  expect(tasks.find((t) => t.id === role.id)).toMatchObject({
    ...role,
    opportunityProgress: { stage: "Interview", followUpDate: "2026-12-06" },
  });
  expect(tasks.find((t) => t.id === ordinary.id)).toEqual(ordinary);
  await page.reload();
  await expect(page.getByText("Interview · Follow up 2026-12-06", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: `Edit ${role.title}`, exact: true }).click();
  editor = page.getByRole("dialog", { name: "Task editor", exact: true });
  await editor.getByLabel("Application stage", { exact: true }).selectOption("Closed");
  await editor.getByLabel("Follow-up date (optional)", { exact: true }).fill("");
  await editor.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect
    .poll(() => tasks.find((t) => t.id === role.id)?.opportunityProgress)
    .toEqual({ stage: "Closed" });
  await expect
    .poll(() =>
      page.evaluate(
        (account) =>
          !!JSON.parse(localStorage.getItem(`routino_workspace_pending:${account}`) || "{}").tasks,
        account,
      ),
    )
    .toBe(false);
  expect(tasks).toHaveLength(2);
  expect(tasks.find((t) => t.id === ordinary.id)).toEqual(ordinary);
  expect(tasks.find((t) => t.id === role.id)).toMatchObject({
    checked: false,
    dueDate: role.dueDate,
    opportunityProgress: { stage: "Closed" },
  });
  expect(tasks.find((t) => t.id === role.id).opportunityProgress.followUpDate).toBeUndefined();
  await page.getByRole("button", { name: `Edit ${ordinary.title}`, exact: true }).click();
  await expect(page.getByRole("region", { name: "Application progress" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
