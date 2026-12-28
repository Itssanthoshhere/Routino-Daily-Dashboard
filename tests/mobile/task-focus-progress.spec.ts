import { expect, test, type Page } from "@playwright/test";
import { mergeCollection } from "../../lib/collectionChanges";
const account = "task-focus@example.test";
const task = {
  id: "focus-example",
  title: "Synthetic focus task",
  meta: "Work",
  checked: false,
  priority: false,
  createdAt: 1,
};
let remote: any;
async function openTimer(page: Page) {
  const trigger = page.getByRole("button", { name: "Quick capture", exact: true });
  if (await trigger.isVisible()) await trigger.click();
  else await page.keyboard.press("q");
  await page
    .getByRole("group", { name: "Quick Capture actions" })
    .getByRole("button", { name: "Focus", exact: true })
    .click();
  await page.getByRole("button", { name: "Open focus timer", exact: true }).click();
}
async function finishMinute(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Focus timer", exact: true });
  await dialog.getByLabel("Link focus to a task").selectOption(task.id);
  await dialog.getByRole("button", { name: "Custom", exact: false }).click();
  await dialog.getByRole("spinbutton").fill("1");
  await dialog.getByRole("button", { name: "Set Timer", exact: true }).click();
  await dialog.getByRole("button", { name: "Sound On", exact: true }).click();
  await dialog.getByRole("button", { name: "Start Focus", exact: true }).click();
  await page.clock.fastForward(61000);
  return dialog;
}
test.beforeEach(async ({ page }) => {
  remote = { tasks: [{ ...task }], focusRecords: [], coreRevision: 1 };
  await page.clock.install();
  await page.route("**/*", (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/user-data") {
      if (request.method() === "GET")
        return route.fulfill({
          json: {
            authenticated: true,
            email: account,
            exists: true,
            data: {
              ...remote,
              notes: [],
              habits: [],
              customEvents: [],
              quickLinks: [],
              workspacePreferences: [],
            },
          },
        });
      if (request.method() === "POST") {
        const body = request.postDataJSON();
        for (const field of ["tasks", "focusRecords"])
          if (body[field])
            remote[field] = body.collectionChanges?.[field]
              ? mergeCollection(remote[field], body[field], body.collectionChanges[field])
              : body[field];
        remote.coreRevision++;
        return route.fulfill({
          json: {
            success: true,
            revision: remote.coreRevision,
            savedAt: new Date().toISOString(),
            dbStatus: { configured: true },
          },
        });
      }
    }
    if (!["GET", "HEAD"].includes(request.method())) return route.abort();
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
  await openTimer(page);
});
test("linked completion records once and task completion preserves focus history", async ({
  page,
}) => {
  const dialog = await finishMinute(page);
  await expect(dialog.getByRole("region", { name: "Focus session complete" })).toBeVisible();
  expect(remote.tasks[0].checked).toBe(false);
  await expect
    .poll(() =>
      page.evaluate(
        (account) =>
          JSON.parse(
            localStorage.getItem(`routino_focus_records:account:${account}`) || "[]",
          ).filter((r: any) => r.kind === "session").length,
        account,
      ),
    )
    .toBe(1);
  await dialog.getByRole("button", { name: "Mark task complete", exact: true }).click();
  await expect(
    dialog.getByRole("button", { name: "Mark task complete", exact: true }),
  ).toBeDisabled();
  await expect
    .poll(() =>
      page.evaluate(
        (account) =>
          JSON.parse(localStorage.getItem(`routino_tasks:account:${account}`) || "[]")[0].checked,
        account,
      ),
    )
    .toBe(true);
  await page.clock.fastForward(2000);
  const records = await page.evaluate(
    (account) =>
      JSON.parse(localStorage.getItem(`routino_focus_records:account:${account}`) || "[]"),
    account,
  );
  expect(records.filter((r: any) => r.kind === "session")).toMatchObject([
    { taskId: task.id, taskTitle: task.title, minutes: 1 },
  ]);
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.goto("/dashboard?tab=tasks");
  await expect(page.getByText("1 min focused today", { exact: true }).first()).toBeVisible();
});
test("continue and breaks prepare timers without automatic starts or extra focus records", async ({
  page,
}) => {
  const dialog = await finishMinute(page);
  await dialog.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Start Focus", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Start Focus", exact: true }).click();
  await page.clock.fastForward(61000);
  await dialog.getByRole("button", { name: "Take a break", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Start Break", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Start Break", exact: true }).click();
  await page.clock.fastForward(301000);
  await expect(dialog.getByRole("region", { name: "Focus session complete" })).toHaveCount(0);
  const records = await page.evaluate(
    (account) =>
      JSON.parse(localStorage.getItem(`routino_focus_records:account:${account}`) || "[]"),
    account,
  );
  expect(records.filter((r: any) => r.kind === "session")).toHaveLength(2);
  expect(remote.tasks[0].checked).toBe(false);
});
test("task save failure keeps the saved session and allows retry", async ({ page }) => {
  const dialog = await finishMinute(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("routino_tasks:"))
        throw new DOMException("Synthetic quota", "QuotaExceededError");
      return original.call(this, key, value);
    };
  });
  await dialog.getByRole("button", { name: "Mark task complete", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Task could not be completed");
  await expect(
    dialog.getByRole("button", { name: "Mark task complete", exact: true }),
  ).toBeEnabled();
  expect(remote.tasks[0].checked).toBe(false);
  expect(
    await page.evaluate(
      (account) =>
        JSON.parse(localStorage.getItem(`routino_focus_records:account:${account}`) || "[]").filter(
          (r: any) => r.kind === "session",
        ).length,
      account,
    ),
  ).toBe(1);
});
test("failed session persistence offers retry before completion actions and saves once", async ({
  page,
}) => {
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("routino_focus_records:"))
        throw new DOMException("Synthetic quota", "QuotaExceededError");
      return original.call(this, key, value);
    };
  });
  const dialog = await finishMinute(page);
  await expect(dialog.getByRole("alert")).toContainText("Session could not be saved");
  await expect(dialog.getByRole("region", { name: "Focus session complete" })).toHaveCount(0);
  await page.evaluate(() => {
    delete (Storage.prototype as any).setItem;
  });
  // Restore the native writer from an isolated same-origin frame.
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    document.body.appendChild(frame);
    Storage.prototype.setItem = (
      frame.contentWindow as Window & typeof globalThis
    ).Storage.prototype.setItem;
    frame.remove();
  });
  await dialog.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(dialog.getByRole("region", { name: "Focus session complete" })).toBeVisible();
  await page.clock.fastForward(2000);
  expect(
    await page.evaluate(
      (account) =>
        JSON.parse(localStorage.getItem(`routino_focus_records:account:${account}`) || "[]").filter(
          (r: any) => r.kind === "session",
        ).length,
      account,
    ),
  ).toBe(1);
});
