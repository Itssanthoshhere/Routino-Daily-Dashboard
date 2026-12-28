import { expect, test, type Locator, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // Never contact external integrations or mutate a workspace during layout checks.
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== "http://127.0.0.1:3198" || !["GET", "HEAD"].includes(request.method()))
      return route.abort();
    return route.continue();
  });
});

async function openSection(page: Page, section: string) {
  await page.goto(`/dashboard?tab=${section}`);
  await expect(
    page.getByRole("button", { name: "Search or command palette", exact: true }),
  ).toBeVisible();
  // Wait for anonymous workspace hydration, not just server-rendered markup.
  await expect(
    page.getByRole("status").filter({ hasText: "Saved on this device" }).first(),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

async function expectNoPageOverflow(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
}

async function expectInViewport(page: Page, element: Locator) {
  await expect(element).toBeVisible();
  await expect
    .poll(async () => {
      const box = await element.boundingBox();
      const viewport = page.viewportSize();
      return {
        box,
        viewport,
        inside:
          !!box &&
          !!viewport &&
          box.x >= -1 &&
          box.y >= -1 &&
          box.x + box.width <= viewport.width + 1 &&
          box.y + box.height <= viewport.height + 1,
      };
    })
    .toMatchObject({ inside: true })
    .catch(async (error) => {
      throw new Error(
        `${error.message}\nLayout bounds: ${JSON.stringify({ box: await element.boundingBox(), viewport: page.viewportSize() })}`,
      );
    });
}

async function checkDialog(page: Page, name: string, closeName: string) {
  const dialog = page.getByRole("dialog", { name, exact: true });
  await expectInViewport(page, dialog);
  await expectNoPageOverflow(page);
  const close = dialog.getByRole("button", { name: closeName, exact: true });
  await close.scrollIntoViewIfNeeded();
  await expectInViewport(page, close);
  // Long forms may scroll. Their last enabled control must remain reachable.
  const lastControl = dialog
    .locator("button:enabled, input:enabled, select:enabled, textarea:enabled")
    .filter({ visible: true })
    .last();
  await lastControl.scrollIntoViewIfNeeded();
  await expectInViewport(page, lastControl);
  await close.click();
  await expect(dialog).toBeHidden();
}

for (const section of [
  "overview",
  "calendar",
  "time-audit",
  "trackers",
  "inbox",
  "tasks",
  "notes",
  "recycle-bin",
]) {
  test(`${section} fits the viewport`, async ({ page }) => {
    await openSection(page, section);
    await expectNoPageOverflow(page);
    await expectInViewport(
      page,
      page.getByRole("button", { name: "Search or command palette", exact: true }),
    );
  });
}

test("navigation remains reachable", async ({ page }) => {
  await openSection(page, "overview");
  const menu = page.getByRole("button", { name: "Open menu", exact: true });
  if (await menu.isVisible()) {
    await menu.click();
    const drawer = page.getByRole("dialog", { name: "Workspace navigation" });
    await expectInViewport(page, drawer);
    const notes = drawer.getByRole("button", { name: "Notes", exact: true });
    await notes.scrollIntoViewIfNeeded();
    await expectInViewport(page, notes);
    await notes.click();
  } else {
    await page.getByRole("button", { name: "Notes", exact: true }).click();
  }
  await expect(page).toHaveURL(/tab=notes/);
  await expectNoPageOverflow(page);
});

for (const entry of [
  { trigger: "Add task", dialog: "Task editor", close: "Close" },
  { trigger: "Add Habit", dialog: "Habit editor", close: "Close modal" },
  { trigger: "Start focus timer", dialog: "Focus timer", close: "Close" },
  { trigger: "Quick capture", dialog: "Quick capture", close: "Close quick capture" },
]) {
  test(`${entry.dialog} stays inside the viewport`, async ({ page }) => {
    await openSection(page, "overview");
    const trigger = page.getByRole("button", { name: entry.trigger, exact: true });
    if (entry.trigger === "Quick capture" && !(await trigger.isVisible()))
      await page.keyboard.press("q");
    else await trigger.click();
    await checkDialog(page, entry.dialog, entry.close);
  });
}

test("rules editor actions remain reachable", async ({ page }) => {
  await openSection(page, "time-audit");
  await page.getByRole("button", { name: "Customize Rules", exact: true }).click();
  const rules = page.getByRole("dialog", { name: "Customize Categories & Keywords", exact: true });
  const preview = rules.getByLabel("Preview your current draft rules before saving.", {
    exact: true,
  });
  for (const title of ["Fish fry", "Chicken soup", "Lunch", "Coffee", "Cooking dinner"]) {
    await preview.fill(title);
    await expect(rules.getByText("Category: Food & meals", { exact: true })).toBeVisible();
  }
  await preview.fill("Bath");
  await expect(rules.getByText("Category: Daily Routine", { exact: true })).toBeVisible();
  await checkDialog(page, "Customize Categories & Keywords", "Close Customize Rules");
});

test("quick capture fits a shortened viewport", async ({ page }) => {
  await openSection(page, "overview");
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 420 });
  const trigger = page.getByRole("button", { name: "Quick capture", exact: true });
  if (await trigger.isVisible()) await trigger.click();
  else await page.keyboard.press("q");
  await checkDialog(page, "Quick capture", "Close quick capture");
});

test("workspace tool labels fit without overlapping on compact screens", async ({ page }) => {
  await openSection(page, "overview");
  const toggle = page.getByRole("button", { name: "Workspace tools", exact: true });
  if (!(await toggle.isVisible())) return;
  await toggle.click();
  const buttons = page.locator(".workspace-header-tools > button");
  await expect(buttons).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Enable privacy mode", exact: true })).toHaveCount(
    0,
  );
  for (const button of await buttons.all()) {
    await expect(button).toBeVisible();
    const fit = await button.evaluate((element) => ({
      scroll: element.scrollWidth,
      width: element.clientWidth,
      height: element.getBoundingClientRect().height,
    }));
    expect(fit.scroll).toBeLessThanOrEqual(fit.width + 1);
    expect(fit.height).toBeGreaterThanOrEqual(44);
  }
  const boxes = await Promise.all((await buttons.all()).map((button) => button.boundingBox()));
  for (let a = 0; a < boxes.length; a++)
    for (let b = a + 1; b < boxes.length; b++) {
      const first = boxes[a]!,
        second = boxes[b]!;
      expect(
        first.x + first.width <= second.x + 1 ||
          second.x + second.width <= first.x + 1 ||
          first.y + first.height <= second.y + 1 ||
          second.y + second.height <= first.y + 1,
      ).toBeTruthy();
    }
  await expectNoPageOverflow(page);
});
