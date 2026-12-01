import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const request = route.request();
    if (new URL(request.url()).origin !== "http://127.0.0.1:3198" || !["GET", "HEAD"].includes(request.method())) return route.abort();
    return route.continue();
  });
  await page.goto("/dashboard?tab=overview");
  await expect(page.getByRole("status").filter({ hasText: "Saved on this device" }).first()).toBeVisible();
});

async function openCapture(page: Page) {
  const capture = page.getByRole("button", { name: "Quick capture", exact: true });
  if (await capture.isVisible()) await capture.click();
  else await page.keyboard.press("q");
  await expect(page.getByRole("dialog", { name: "Quick capture", exact: true })).toBeVisible();
}

test("privacy control hides the workspace and requires explicit reveal", async ({ page }) => {
  const toggle = page.getByRole("button", { name: "Enable privacy mode" });
  if (!await toggle.isVisible()) await page.getByRole("button", { name: "Workspace tools", exact: true }).click();
  await toggle.click();
  const shield = page.getByRole("dialog", { name: "Your workspace is hidden" });
  await expect(shield).toBeVisible();
  await expect(page.locator("[data-privacy-hidden=true]")).toHaveAttribute("inert", "");
  await expect(page.locator("[data-privacy-hidden=true]")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator('button[aria-label="Search or command palette"]')).toBeHidden();
  await expect(page.getByRole("button", { name: "Reveal workspace" })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(shield).toBeVisible();
  await page.keyboard.press("q");
  await page.getByRole("button", { name: "Reveal workspace" }).click();
  await expect(shield).toBeHidden();
  await expect(page.getByRole("dialog", { name: "Quick capture", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Search or command palette" })).toBeVisible();
});

test("shortcut shields an open draft and restores it unchanged", async ({ page, browserName }) => {
  await openCapture(page);
  const input = page.getByPlaceholder("What needs to get done? (Press Enter to save)...", { exact: true });
  await input.fill("Synthetic private draft — do not save");
  await expect(input).toBeFocused();
  await page.keyboard.press("Alt+Shift+P");
  await expect(page.getByRole("dialog", { name: "Your workspace is hidden" })).toBeVisible();
  await expect(input).toBeHidden();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await page.keyboard.press("Alt+Shift+P");
  await expect(input).toBeHidden();
  await page.getByRole("button", { name: "Reveal workspace" }).click();
  await expect(input).toBeVisible();
  await expect(input).toHaveValue("Synthetic private draft — do not save");
  if (browserName === "webkit") await input.tap();
  else await input.click();
  await expect(input).toBeFocused();
});

test("privacy screen remains usable with a shortened viewport", async ({ page }) => {
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 420 });
  await page.evaluate(() => window.scrollTo(0, 400));
  const scrollBefore = await page.evaluate(() => window.scrollY);
  await page.keyboard.press("Alt+Shift+P");
  const reveal = page.getByRole("button", { name: "Reveal workspace" });
  await expect(reveal).toBeVisible();
  await reveal.scrollIntoViewIfNeeded();
  await expect(reveal).toBeInViewport({ ratio: 1 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await reveal.click();
  await expect(page.getByRole("dialog", { name: "Your workspace is hidden" })).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scrollBefore);
});
