import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("landing page accessibility across demo and FAQ states", async ({ page }) => {
  test.setTimeout(90_000);
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== "http://127.0.0.1:3198" || url.pathname.startsWith("/api/"))
      return route.abort();
    return route.continue();
  });
  await page.goto("/");
  const scan = async (state: string) => {
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      result.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        targets: v.nodes.map((n) => n.target),
      })),
      state,
    ).toEqual([]);
  };
  await scan("Overview and landing content");
  await page
    .getByRole("button", { name: "Inbox", exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await page.getByText("Project update · Unread", { exact: true }).click();
  await scan("Expanded inbox");
  await page
    .getByRole("button", { name: "Notes", exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await scan("Notes editor");
  await page.getByRole("button", { name: /Return with confidence/ }).click();
  await page.getByRole("button", { name: "Encrypted notes", exact: true }).click();
  await scan("Workflow and FAQ");
});
