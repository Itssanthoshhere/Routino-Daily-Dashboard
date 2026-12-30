import { test, expect, type Page } from "@playwright/test";
import { emptyAirtelData } from "../../types/airtel";
test.use({ timezoneId: "Asia/Kolkata" });
const email = "phase1@example.test";
async function mockedWorkspace(page: Page, extra: (route: any, url: URL) => any) {
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    const result = extra(route, url);
    if (result !== undefined) return result;
    if (url.pathname === "/api/user-data")
      return route.fulfill({
        json:
          req.method() === "GET"
            ? {
                authenticated: true,
                email,
                exists: true,
                dbStatus: { configured: true },
                data: {
                  tasks: [],
                  notes: [],
                  habits: [],
                  customEvents: [],
                  quickLinks: [],
                  workspacePreferences: [],
                  coreRevision: 1,
                },
              }
            : {
                success: true,
                revision: 2,
                dbStatus: { configured: true },
                savedAt: new Date().toISOString(),
              },
      });
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: { connected: true, user: { email, name: "Synthetic" }, events: [], unread: [] },
      });
    if (url.pathname === "/api/tracker-workspace")
      return route.fulfill({
        json: {
          email,
          revision: 1,
          dbStatus: { configured: true },
          data: {
            subscriptions: [],
            airtel: emptyAirtelData(),
            subscriptionJournalImported: false,
          },
        },
      });
    if (url.pathname.startsWith("/api/"))
      return route.fulfill({ status: 503, json: { error: "Mocked unused service" } });
    return route.continue();
  });
  await page.goto("/dashboard");
}
async function openSync(page: Page) {
  const status = page.locator(".workspace-resume-status");
  await expect(status).toBeVisible();
  await status.locator("summary").click();
  await expect(status).toHaveAttribute("open", "");
  const openSyncCenter = status.getByRole("button", { name: "Open Sync Center", exact: true });
  await expect(openSyncCenter).toBeVisible();
  await openSyncCenter.click();
  return page.getByRole("dialog", { name: "Sync Center", exact: true });
}
test("retention keeps manual confirmation and rejects references added after review", async ({
  page,
}) => {
  let deletes = 0,
    reads = 0;
  const path = "subscription-documents/synthetic/unreferenced.pdf";
  await mockedWorkspace(page, (route, url) => {
    if (url.pathname !== "/api/document-storage") return undefined;
    if (route.request().method() === "DELETE") {
      deletes++;
      expect(route.request().postDataJSON()).toEqual({ confirm: true, paths: [path] });
      return route.fulfill({
        status: 409,
        json: {
          error: "Deletion could not complete. Reload the retention review before retrying.",
        },
      });
    }
    reads++;
    return route.fulfill({
      json: { files: [{ pathname: path, size: 123, uploadedAt: "2000-01-01T00:00:00Z" }] },
    });
  });
  const sync = await openSync(page);
  await sync.getByRole("button", { name: "Backups & export", exact: true }).click();
  const preferences = page.getByRole("dialog", { name: "Preferences", exact: true });
  const panel = preferences
    .getByRole("heading", { name: "Document storage retention", exact: true })
    .locator("..");
  await panel.getByRole("button", { name: "Review unused files", exact: true }).click();
  await expect(panel.getByText("1 eligible files · 1 KB", { exact: true })).toBeVisible();
  expect(deletes).toBe(0);
  await panel.getByRole("button", { name: "Delete reviewed unused files", exact: true }).click();
  const confirmation = page.getByRole("dialog").filter({
    has: page.getByRole("heading", { name: "Permanently delete unused files?", exact: true }),
  });
  await confirmation.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(deletes).toBe(0);
  await panel.getByRole("button", { name: "Delete reviewed unused files", exact: true }).click();
  await confirmation.getByRole("button", { name: "Permanently delete", exact: true }).click();
  await expect(panel.getByRole("alert")).toContainText("Reload the retention review");
  expect(deletes).toBe(1);
  expect(reads).toBe(1);
});
test("document pages retain complete contexts, bundle selection and health results", async ({
  page,
}) => {
  const rows = Array.from({ length: 21 }, (_, i) => ({
    id: `doc-${i}`,
    name: `Receipt ${i}`,
    contexts: i === 0 ? ["Task · attachment", "Service · payment"] : ["Asset · document"],
    size: 12,
    status: i === 20 ? "external" : "protected",
    detail: "Synthetic coverage",
  }));
  let coverage = 0,
    bundles = 0;
  await mockedWorkspace(page, (route, url) => {
    if (url.pathname === "/api/document-coverage") {
      coverage++;
      const more = url.searchParams.has("cursor");
      if (more) expect(url.searchParams.get("inventory")).toBe("fixture-v1");
      return route.fulfill({
        json: {
          inventoryId: "fixture-v1",
          total: 21,
          rows: more ? rows.slice(20) : rows.slice(0, 20),
          nextCursor: more ? null : 20,
          checkedAt: "2026-12-09T10:00:00Z",
          configured: false,
        },
      });
    }
    if (url.pathname === "/api/document-bundle") {
      bundles++;
      expect(route.request().postDataJSON()).toEqual({ ids: ["doc-0"], inventoryId: "fixture-v1" });
      return route.fulfill({
        body: "synthetic archive",
        headers: {
          "Content-Type": "application/gzip",
          "X-Routino-Included": "1",
          "X-Routino-Warnings": "0",
        },
      });
    }
    if (url.pathname === "/api/data-health")
      return route.fulfill({
        json: {
          checkedAt: "2026-12-09T10:00:00Z",
          issues: [
            {
              id: "duplicate",
              level: "warning",
              title: "Duplicate ID in habits",
              detail: "Preserved fixture copies",
            },
          ],
          files: {
            total: 20,
            checked: 20,
            available: 20,
            backedUp: 0,
            unavailable: 0,
            unchecked: 0,
          },
        },
      });
    return undefined;
  });
  const preferences = await openSync(page);
  await preferences.getByText("Attachment backup coverage & export", { exact: true }).click();
  expect(coverage).toBe(0);
  await preferences.getByRole("button", { name: "Check coverage", exact: true }).click();
  await expect(
    preferences.getByText("Task · attachment · Service · payment", { exact: true }),
  ).toBeVisible();
  await preferences.getByRole("button", { name: "Check next page", exact: true }).click();
  await expect(preferences.getByText(/21\/21 checked/)).toBeVisible();
  expect(coverage).toBe(2);
  await preferences.getByLabel("Receipt 0", { exact: false }).check();
  const download = page.waitForEvent("download");
  await preferences.getByRole("button", { name: "Download selected · 1", exact: true }).click();
  await download;
  expect(bundles).toBe(1);
  await preferences.getByRole("button", { name: "Check saved data", exact: true }).click();
  await expect(
    preferences.getByText("Needs attention: Duplicate ID in habits", { exact: true }),
  ).toBeVisible();
});

test("empty retry avoids core writes and preserves a queued deletion", async ({ page }) => {
  let posts = 0,
    deleted = false;
  await mockedWorkspace(page, (route, url) => {
    if (url.pathname === "/api/user-data" && route.request().method() === "POST") {
      posts++;
      const body = route.request().postDataJSON();
      expect(body.deletedTaskIds).toEqual(["pending-task"]);
      deleted = true;
      return route.fulfill({
        json: {
          success: true,
          revision: 2,
          savedAt: "2026-12-09T11:00:00Z",
          dbStatus: { configured: true },
        },
      });
    }
    return undefined;
  });
  const sync = await openSync(page);
  await sync.getByRole("button", { name: "Retry sync", exact: true }).click();
  await expect(sync.getByRole("button", { name: "Retry sync", exact: true })).toBeEnabled();
  expect(posts).toBe(0);
  await page.evaluate(
    (email) =>
      localStorage.setItem(
        `routino_workspace_pending:${email}`,
        JSON.stringify({
          tasks: [],
          replaceTaskIds: [],
          deletedTaskIds: ["pending-task"],
          expectedCoreRevision: 1,
        }),
      ),
    email,
  );
  await sync.getByRole("button", { name: "Retry sync", exact: true }).click();
  await expect.poll(() => deleted).toBe(true);
  expect(posts).toBe(1);
  await expect
    .poll(() =>
      page.evaluate((email) => localStorage.getItem(`routino_workspace_pending:${email}`), email),
    )
    .toBeNull();
});
