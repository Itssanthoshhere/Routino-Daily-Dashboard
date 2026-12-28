import { expect, test } from "@playwright/test";
import { encryptPayload } from "../../lib/crypto";
const key = "routino_notes:account:notes-search@example.test";
test.beforeEach(async ({ page }) => {
  const encrypted = await encryptPayload(
    JSON.stringify({
      text: "Confidential nebula passage #vaulttag",
      checklist: [{ id: "private-step", text: "Confidential action", done: false }],
    }),
    "synthetic-pin",
  );
  const notes = [
    {
      id: "search-example",
      title: "Planning reference",
      content:
        "Opening section. " +
        "Earlier context. ".repeat(70) +
        "A deep needle appears here. <script>unsafe()</script>",
      checklist: [{ id: "check", text: "Review action target", done: false }],
      updatedAt: 1,
    },
    {
      id: "private-example",
      title: "Private unicorn title #privatetag",
      content: encrypted,
      isEncrypted: false,
      updatedAt: 2,
    },
  ];
  await page.route("**/*", (route) => {
    const request = route.request();
    if (
      new URL(request.url()).origin === "http://127.0.0.1:3198" &&
      new URL(request.url()).pathname === "/api/user-data" &&
      request.method() === "GET"
    )
      return route.fulfill({
        json: {
          authenticated: true,
          email: "notes-search@example.test",
          exists: true,
          data: { notes, tasks: [], habits: [], customEvents: [], quickLinks: [], coreRevision: 1 },
        },
      });
    if (
      new URL(request.url()).origin !== "http://127.0.0.1:3198" ||
      !["GET", "HEAD"].includes(request.method())
    )
      return route.abort();
    return route.continue();
  });
  await page.addInitScript(
    ({ key, notes }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(notes));
    },
    { key, notes },
  );
  await page.goto("/dashboard?tab=notes");
  await expect(page.getByRole("textbox", { name: "Search notes", exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Planning reference", exact: true }),
  ).toBeVisible();
});

test("deep content and checklist matches show highlights without editing notes", async ({
  page,
}) => {
  const before = await page.evaluate((key) => localStorage.getItem(key), key);
  const search = page.getByRole("textbox", { name: "Search notes", exact: true });
  await search.fill("deep needle");
  await expect(
    page.getByRole("heading", { name: "Planning reference", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Text match", { exact: true })).toBeVisible();
  await expect(page.locator("mark").filter({ hasText: "deep needle" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "1 matching note" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  await search.fill("action target");
  await expect(page.getByText("Checklist match", { exact: true })).toBeVisible();
  await expect(page.locator("mark").filter({ hasText: "action target" }).first()).toBeVisible();
  await search.fill("absent phrase");
  await expect(page.getByRole("heading", { name: "Planning reference", exact: true })).toHaveCount(
    0,
  );
  await search.fill("");
  await expect(
    page.getByRole("heading", { name: "Planning reference", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(before);
});

test("private title and decrypted matches disappear when the vault locks", async ({ page }) => {
  const before = await page.evaluate((key) => localStorage.getItem(key), key);
  const search = page.getByRole("textbox", { name: "Search notes", exact: true });
  await search.fill("unicorn");
  await expect(
    page.getByRole("heading", { name: "Private unicorn title #privatetag", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^#privatetag/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Notes Locked", exact: true }).click();
  const unlock = page.getByRole("dialog", { name: "Unlock Private Notes", exact: true });
  await unlock.getByLabel("Master PIN", { exact: true }).fill("synthetic-pin");
  await unlock.getByRole("button", { name: "Unlock Notes", exact: true }).click();
  await expect(unlock).toBeHidden();
  await page.getByRole("button", { name: /^#vaulttag/ }).click();
  await search.fill("nebula");
  await expect(page.locator("mark").filter({ hasText: "nebula" })).toBeVisible();
  await page.getByTitle("Lock notes immediately", { exact: true }).click();
  await expect(page.locator("mark").filter({ hasText: "nebula" })).toHaveCount(0);
  await expect(
    page.getByText("Confidential nebula passage #vaulttag", { exact: true }),
  ).toHaveCount(0);
  await search.fill("");
  await page.getByRole("button", { name: /^All \(2\)/ }).click();
  await expect(
    page.getByRole("heading", { name: "Planning reference", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(before);
  const persisted = await page.evaluate(() => Object.values(localStorage).join("\n"));
  expect(persisted).not.toContain("Confidential nebula passage");
});

test("workspace results keep readable selected text and exclude legacy encrypted notes", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Search or command palette", exact: true }).click();
  const search = page.getByRole("textbox", { name: "Search workspace", exact: true });
  await search.fill("Earlier context");
  const result = page.locator(".workspace-search-result").filter({ hasText: "Planning reference" });
  await expect(result).toBeVisible();
  await result.hover();
  for (const detail of await result.locator(".workspace-search-secondary").all()) {
    await expect(detail).toHaveCSS("color", "rgb(255, 255, 255)");
  }
  const fit = await result.evaluate((element) => ({
    width: element.clientWidth,
    scroll: element.scrollWidth,
  }));
  expect(fit.scroll).toBeLessThanOrEqual(fit.width + 1);
  await search.fill("unicorn");
  await expect(page.locator(".workspace-search-result")).toHaveCount(0);
  await search.fill("aes256");
  await expect(page.locator(".workspace-search-result")).toHaveCount(0);
});
