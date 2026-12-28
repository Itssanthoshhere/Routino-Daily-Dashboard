import type { Page } from "@playwright/test";
/** Use native keyboard disclosure activation; avoid WebKit pointer-stability waits as expanded content reflows. */
export async function revealSavedTools(
  page: Page,
  { expandItems = true }: { expandItems?: boolean } = {},
) {
  if (new URL(page.url()).searchParams.get("tab") === "saved")
    await page
      .locator("summary")
      .filter({ hasText: /^Filters(?: · Active)?$/ })
      .waitFor({ state: "visible" });
  for (const name of [/^Filters(?: · Active)?$/, /^Manage$/]) {
    const summary = page.locator("summary").filter({ hasText: name });
    if (
      (await summary.count()) === 1 &&
      (await summary.isVisible()) &&
      (await summary.locator("..").getAttribute("open")) === null
    ) {
      await summary.focus();
      await summary.press("Enter");
    }
  }
  const select = page.getByRole("button", { name: "Select", exact: true });
  if (await select.isVisible()) await select.click();
  if (expandItems)
    for (const summary of await page.locator("article > details > summary").all())
      if (
        (await summary.isVisible()) &&
        (await summary.locator("..").getAttribute("open")) === null
      ) {
        await summary.focus();
        await summary.press("Enter");
      }
}
