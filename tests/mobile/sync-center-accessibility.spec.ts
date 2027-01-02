import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("Sync Center supports keyboard navigation and accessible controls", async ({ page }) => {
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== "http://127.0.0.1:3198" || !["GET", "HEAD"].includes(request.method()))
      return route.abort();
    if (url.pathname === "/api/auth/session")
      return route.fulfill({
        json: { user: { email: "accessibility@example.test", name: "Demo" } },
      });
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: {
          connected: true,
          user: { email: "accessibility@example.test", name: "Demo" },
          events: [],
          unread: [],
        },
      });
    if (url.pathname === "/api/user-data")
      return route.fulfill({
        json: {
          authenticated: true,
          email: "accessibility@example.test",
          exists: true,
          data: {
            tasks: [],
            habits: [],
            notes: [],
            quickLinks: [],
            customEvents: [],
            workspacePreferences: [],
            coreRevision: 1,
          },
        },
      });
    if (url.pathname.startsWith("/api/"))
      return route.fulfill({ status: 503, json: { error: "Synthetic preview" } });
    return route.continue();
  });
  await page.goto("/dashboard?tab=overview");
  await expect(
    page.locator(".workspace-resume-status").filter({ visible: true }).first(),
  ).toBeVisible();
  const trigger = page.getByRole("button", {
    name: "Sync Center",
    exact: true,
  });
  const triggerIncludingHidden = page.getByRole("button", {
    name: "Sync Center",
    exact: true,
    includeHidden: true,
  });
  if (!(await trigger.isVisible()))
    await page.getByRole("button", { name: "Workspace tools", exact: true }).click();
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
  const dialogElement = page.locator('dialog[aria-labelledby="sync-center-title"]');
  await expect(dialogElement).toBeAttached();
  await trigger.focus();
  await expect(trigger).toBeFocused();
  await trigger.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Sync Center", exact: true });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByText("Account: accessibility@example.test", { exact: true }),
  ).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await dialog.getByText("Test a backup restore", { exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Choose backup file" })).toBeVisible();
  await expect(dialog.getByLabel("Choose backup file for restore drill")).toBeHidden();
  const result = await new AxeBuilder({ page })
    .include('dialog[aria-labelledby="sync-center-title"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    result.violations.map((violation) => ({
      id: violation.id,
      targets: violation.nodes.map((node) => node.target),
    })),
  ).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(triggerIncludingHidden).toHaveAttribute("aria-expanded", "false");
  if (await trigger.isVisible()) await expect(trigger).toBeFocused();
  else
    await expect(page.getByRole("button", { name: "Workspace tools", exact: true })).toBeFocused();
});
