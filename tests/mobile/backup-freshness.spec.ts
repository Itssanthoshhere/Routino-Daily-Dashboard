import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs/promises";

async function openSync(page: Page) {
  const button = page.getByRole("button", { name: "Sync Center", exact: true });
  if (!(await button.isVisible()))
    await page.getByRole("button", { name: "Workspace tools", exact: true }).click();
  await button.click();
}
const key = "routino_export_freshness:guest";
test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const request = route.request();
    if (
      new URL(request.url()).origin !== "http://127.0.0.1:3198" ||
      !["GET", "HEAD"].includes(request.method())
    )
      return route.abort();
    return route.continue();
  });
  await page.goto("/dashboard?tab=overview");
  await expect(
    page.getByRole("status").filter({ hasText: "Saved on this device" }).first(),
  ).toBeVisible();
});

test("export freshness compares data, keeps reminder settings and reports later changes", async ({
  page,
}) => {
  await openSync(page);
  const dialog = page.getByRole("dialog", { name: "Sync Center", exact: true });
  const panel = dialog.getByRole("region", { name: "Backup freshness", exact: true });
  await expect(
    panel.getByText("No export recorded on this device.", { exact: true }),
  ).toBeVisible();
  await panel.getByLabel("Backup export reminder", { exact: true }).selectOption("14");
  const downloadPromise = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export backup", exact: true }).click();
  const download = await downloadPromise;
  const payload = JSON.parse(await fs.readFile((await download.path())!, "utf8"));
  expect(payload.version).toBe("1.0.0");
  expect(payload.data).toHaveProperty("tasks");
  expect(payload.data).toHaveProperty("subscriptions");
  await expect(
    panel.getByText("Workspace export data matches that export.", { exact: true }),
  ).toBeVisible();
  const metadata = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
  expect(metadata.reminderDays).toBe(14);
  expect(metadata.lastExport.fingerprint).toMatch(/^[a-f0-9]{64}$/);
  expect(Object.keys(metadata).sort()).toEqual(["lastExport", "reminderDays", "version"]);
  const box = await panel.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await dialog.getByRole("button", { name: "Backups & export", exact: true }).click();
  const preferences = page.getByRole("dialog", { name: "Preferences", exact: true });
  await preferences.getByRole("button", { name: "45 min", exact: true }).click();
  await preferences.getByRole("button", { name: "Close", exact: true }).click();
  await openSync(page);
  await expect(
    panel.getByText("Workspace export data has changed since that export.", { exact: true }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.reload();
  await openSync(page);
  await expect(panel.getByLabel("Backup export reminder", { exact: true })).toHaveValue("14");
});

test("Preferences exports update the same freshness marker", async ({ page }) => {
  await openSync(page);
  await page
    .getByRole("dialog", { name: "Sync Center", exact: true })
    .getByRole("button", { name: "Backups & export", exact: true })
    .click();
  const preferences = page.getByRole("dialog", { name: "Preferences", exact: true });
  await preferences.getByRole("button", { name: "Database & Sync", exact: true }).click();
  const downloadPromise = page.waitForEvent("download");
  await preferences.getByRole("button", { name: "Export Workspace (JSON)", exact: true }).click();
  await downloadPromise;
  await expect(
    preferences.getByRole("status").filter({ hasText: "Export history updated" }),
  ).toBeVisible();
  await preferences.getByRole("button", { name: "Close", exact: true }).click();
  await openSync(page);
  await expect(
    page.getByText("Workspace export data matches that export.", { exact: true }),
  ).toBeVisible();
});

test("blocked history storage does not claim freshness was updated", async ({ page }) => {
  await openSync(page);
  await page.evaluate((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException("Synthetic quota failure", "QuotaExceededError");
      return original.call(this, name, value);
    };
  }, key);
  const panel = page.getByRole("region", { name: "Backup freshness", exact: true });
  const downloadPromise = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export backup", exact: true }).click();
  await downloadPromise;
  await expect(panel.getByRole("status")).toContainText("freshness was not updated");
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBeNull();
});
