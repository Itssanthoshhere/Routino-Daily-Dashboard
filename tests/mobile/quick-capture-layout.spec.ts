import { expect, test, type Page } from "@playwright/test";
import { mergeCollection } from "../../lib/collectionChanges";
const account = "capture-layout@example.test";
const key = `routino_workspace_preferences:account:${account}`;
const display = { id: "display", textSize: "standard", reduceMotion: false, contrast: "standard" };
const task = {
  id: "keep-task",
  title: "Unrelated example task",
  meta: "Work",
  checked: false,
  priority: false,
  createdAt: 1,
};
const note = {
  id: "keep-note",
  title: "Unrelated example note",
  content: "Keep this content",
  updatedAt: 1,
};
let remote: {
  workspacePreferences: any[];
  tasks: (typeof task)[];
  notes: (typeof note)[];
  coreRevision: number;
};
async function openCapture(page: Page) {
  const trigger = page.getByRole("button", { name: "Quick capture", exact: true });
  if (await trigger.isVisible()) await trigger.click();
  else await page.keyboard.press("q");
  await expect(page.getByRole("dialog", { name: "Quick capture", exact: true })).toBeVisible();
}
test.beforeEach(async ({ page }) => {
  remote = { workspacePreferences: [display], tasks: [task], notes: [note], coreRevision: 1 };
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
            data: { ...remote, habits: [], customEvents: [], quickLinks: [] },
          },
        });
      if (request.method() === "POST") {
        const body = request.postDataJSON();
        if (body.workspacePreferences)
          remote.workspacePreferences = body.collectionChanges?.workspacePreferences
            ? mergeCollection(
                remote.workspacePreferences,
                body.workspacePreferences,
                body.collectionChanges.workspacePreferences,
              )
            : body.workspacePreferences;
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
  await expect.poll(() => page.evaluate((key) => !!localStorage.getItem(key), key)).toBe(true);
  await openCapture(page);
});

test("preview cancel and save preserve content and the layout survives reload", async ({
  page,
}) => {
  const dialog = page.getByRole("dialog", { name: "Quick capture", exact: true });
  await dialog.getByRole("button", { name: "Customise Quick Capture", exact: true }).click();
  const settings = dialog.getByRole("region", { name: "Quick Capture settings", exact: true });
  await settings.getByRole("button", { name: "Move Note up", exact: true }).click();
  await settings.getByRole("checkbox", { name: "Show Scratchpad", exact: true }).uncheck();
  await settings.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(remote.workspacePreferences).toEqual([display]);
  await dialog.getByRole("button", { name: "Customise Quick Capture", exact: true }).click();
  await settings.getByRole("button", { name: "Move Note up", exact: true }).click();
  await settings.getByRole("checkbox", { name: "Show Scratchpad", exact: true }).uncheck();
  await settings.getByRole("button", { name: "Save layout", exact: true }).click();
  await expect
    .poll(() => remote.workspacePreferences.some((p) => p.id === "quick-capture"))
    .toBe(true);
  expect(remote.workspacePreferences.find((p) => p.id === "display")).toEqual(display);
  expect(remote.tasks).toEqual([task]);
  expect(remote.notes).toEqual([note]);
  await dialog.getByRole("button", { name: "Close quick capture", exact: true }).click();
  await openCapture(page);
  const actions = dialog.getByRole("group", { name: "Quick Capture actions", exact: true });
  expect(await actions.getByRole("button").allTextContents()).toEqual([
    "Note",
    "Task",
    "Focus",
    "Save link",
  ]);
  await expect(actions.getByRole("button", { name: "Note", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.reload();
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) || "[]").some((p: any) => p.id === "quick-capture"),
        key,
      ),
    )
    .toBe(true);
  await openCapture(page);
  await expect(
    dialog
      .getByRole("group", { name: "Quick Capture actions", exact: true })
      .getByRole("button", { name: "Note", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("hiding a draft keeps it reachable and Focus needs a separate action", async ({ page }) => {
  const dialog = page.getByRole("dialog", { name: "Quick capture", exact: true });
  await dialog
    .getByRole("textbox", { name: "Capture text", exact: true })
    .fill("Synthetic unfinished draft");
  await dialog.getByRole("button", { name: "Customise Quick Capture", exact: true }).click();
  const settings = dialog.getByRole("region", { name: "Quick Capture settings", exact: true });
  await settings.getByRole("checkbox", { name: "Show Task", exact: true }).uncheck();
  await settings.getByRole("checkbox", { name: "Show Note", exact: true }).uncheck();
  await settings.getByRole("checkbox", { name: "Show Scratchpad", exact: true }).uncheck();
  await settings.getByRole("checkbox", { name: "Show Save link", exact: true }).uncheck();
  await expect(settings.getByRole("checkbox", { name: "Show Focus", exact: true })).toBeDisabled();
  await settings.getByRole("button", { name: "Save layout", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Task · draft", exact: true })).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: "Capture text", exact: true })).toHaveValue(
    "Synthetic unfinished draft",
  );
  await dialog
    .getByRole("group", { name: "Quick Capture actions", exact: true })
    .getByRole("button", { name: "Focus", exact: true })
    .click();
  await expect(
    dialog.getByRole("button", { name: "Open focus timer", exact: true }),
  ).toBeDisabled();
  await dialog.getByRole("button", { name: "Clear capture draft", exact: true }).click();
  await dialog.getByRole("button", { name: "Open focus timer", exact: true }).click();
  const focus = page.getByRole("dialog", { name: "Focus timer", exact: true });
  await expect(focus).toBeVisible();
  await expect(focus.getByRole("button", { name: "Start Focus", exact: true })).toBeVisible();
});

test("storage failure leaves the layout draft open without claiming success", async ({ page }) => {
  const before = await page.evaluate((key) => localStorage.getItem(key), key);
  const dialog = page.getByRole("dialog", { name: "Quick capture", exact: true });
  await dialog.getByRole("button", { name: "Customise Quick Capture", exact: true }).click();
  const settings = dialog.getByRole("region", { name: "Quick Capture settings", exact: true });
  await settings.getByRole("button", { name: "Move Note up", exact: true }).click();
  await page.evaluate((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException("Synthetic quota failure", "QuotaExceededError");
      return original.call(this, name, value);
    };
  }, key);
  await settings.getByRole("button", { name: "Save layout", exact: true }).click();
  await expect(settings.getByRole("status")).toContainText("Layout was not saved");
  await expect(settings.getByRole("button", { name: "Save layout", exact: true })).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(before);
  expect(remote.workspacePreferences).toEqual([display]);
});

test("a newer remote layout blocks a stale editor", async ({ page }) => {
  const dialog = page.getByRole("dialog", { name: "Quick capture", exact: true });
  await dialog.getByRole("button", { name: "Customise Quick Capture", exact: true }).click();
  remote.workspacePreferences = [
    display,
    { id: "quick-capture", order: ["note", "task", "focus", "scratchpad"], hidden: ["scratchpad"] },
  ];
  remote.coreRevision++;
  // Focus refreshes coalesce within one second of the initial workspace read.
  await page.waitForTimeout(1100);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  const settings = dialog.getByRole("region", { name: "Quick Capture settings", exact: true });
  await expect(settings.getByRole("alert")).toContainText("Settings changed elsewhere");
  await expect(settings.getByRole("button", { name: "Save layout", exact: true })).toBeDisabled();
});

test("anonymous reload uses only the guest layout", async ({ page }) => {
  const guest = [
    { id: "quick-capture", order: ["note", "focus", "task", "scratchpad"], hidden: ["task"] },
  ];
  await page.evaluate(
    (guest) =>
      localStorage.setItem("routino_workspace_preferences:account:guest", JSON.stringify(guest)),
    guest,
  );
  await page.route(
    (url) => url.pathname === "/api/user-data",
    (route) => route.fulfill({ status: 401, json: { authenticated: false } }),
  );
  await page.reload();
  await expect(
    page.getByRole("status").filter({ hasText: "Saved on this device" }).first(),
  ).toBeVisible();
  await openCapture(page);
  const actions = page.getByRole("group", { name: "Quick Capture actions", exact: true });
  await expect(actions.getByRole("button", { name: "Task", exact: true })).toHaveCount(0);
  expect(await actions.getByRole("button").allTextContents()).toEqual([
    "Note",
    "Focus",
    "Scratchpad",
    "Save link",
  ]);
});
