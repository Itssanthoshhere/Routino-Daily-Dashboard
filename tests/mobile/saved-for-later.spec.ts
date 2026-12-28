import { revealSavedTools } from "./helpers/saved-tools";
import { expect, test, type Page } from "@playwright/test";
import { mergeCollection } from "../../lib/collectionChanges";
const account = "saved-links@example.test";
const legacy = {
  id: "old-reading",
  title: "Existing article",
  url: "https://example.test/article",
  subtitle: "Preserve this note",
  iconName: "link",
  available: true,
  readLater: true,
  readingStatus: "unread",
};
const ordinary = {
  id: "ordinary",
  title: "Home",
  url: "https://example.test/home",
  subtitle: "Unrelated quick link",
  iconName: "link",
  available: true,
};

const recipeSeed = {
  ...legacy,
  id: "recipe",
  title: "Example recipe",
  url: "https://www.instagram.com/reel/fictional/?igsh=one",
  subtitle: "Try on the weekend",
  readingTags: ["ideas", "recipes"],
  savedAt: 1,
  readingHistory: [{ status: "read", at: 1 }],
};
const tutorialSeed = {
  ...legacy,
  id: "tutorial",
  title: "Example tutorial",
  url: "https://www.youtube.com/watch?v=fictional",
  savedAt: 2,
};
async function setup(page: Page, saved: any[] = []) {
  let remote: any = {
    quickLinks: [legacy, ordinary, ...saved],
    tasks: [],
    notes: [],
    habits: [],
    customEvents: [],
    workspacePreferences: [
      {
        id: "quick-capture",
        order: ["task", "note", "scratchpad", "focus"],
        hidden: ["scratchpad"],
      },
    ],
    coreRevision: 1,
  };
  const externalRequests: string[] = [];
  await page.route("**/*", (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (url.origin !== "http://127.0.0.1:3198") {
      externalRequests.push(url.hostname);
      return route.abort();
    }
    if (url.pathname === "/api/user-data") {
      if (request.method() === "GET")
        return route.fulfill({
          json: { authenticated: true, email: account, exists: true, data: remote },
        });
      if (request.method() === "POST") {
        const body = request.postDataJSON();
        for (const key of ["quickLinks", "tasks", "notes", "workspacePreferences"])
          if (body[key])
            remote[key] = body.collectionChanges?.[key]
              ? mergeCollection(remote[key], body[key], body.collectionChanges[key])
              : body[key];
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
  await page.goto("/dashboard?tab=saved");
  await expect(page.getByRole("link", { name: "Existing article", exact: true })).toBeVisible();
  return { remote, externalRequests };
}

test("save review reminders and reopen links without changing existing records", async ({
  page,
}) => {
  const { remote } = await setup(page);
  const openReminders = async () => {
    const button = page.getByRole("button", { name: /^Reminders ·/ });
    if (!(await button.isVisible()))
      await page.getByRole("button", { name: "Workspace tools", exact: true }).click();
    await button.click();
  };
  await expect(
    page.getByRole("heading", { name: "Saved for Later", exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Existing article", exact: true })).toBeVisible();
  const menu = page.getByRole("button", { name: "Open menu", exact: true });
  if (await menu.isVisible()) {
    await menu.click();
    await page
      .getByRole("button", { name: "Overview", exact: true })
      .filter({ visible: true })
      .first()
      .click();
    await menu.click();
    await page
      .getByRole("button", { name: "Saved for Later", exact: true })
      .filter({ visible: true })
      .first()
      .click();
  } else {
    await page
      .getByRole("button", { name: "Overview", exact: true })
      .filter({ visible: true })
      .first()
      .click();
    await page
      .getByRole("button", { name: "Saved for Later", exact: true })
      .filter({ visible: true })
      .first()
      .click();
  }
  await expect(page).toHaveURL(/tab=saved/);
  await revealSavedTools(page);
  const filter = page.getByRole("combobox", { name: "Reading status filter", exact: true });
  expect(await filter.evaluate((element) => parseFloat(getComputedStyle(element).fontSize))).toBe(
    12,
  );
  expect((await filter.boundingBox())!.height).toBeGreaterThanOrEqual(44);

  await page.getByRole("button", { name: "Save link", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Save for later", exact: true });
  await dialog
    .getByRole("textbox", { name: "Link", exact: true })
    .fill("https://www.instagram.com/reel/fictional/?igsh=one");
  await dialog
    .getByRole("textbox", { name: "Title (optional)", exact: true })
    .fill("Example recipe");
  await dialog
    .getByRole("textbox", { name: "Why save this? (optional)", exact: true })
    .fill("Try on the weekend");
  await dialog
    .getByRole("textbox", { name: "Tags (optional)", exact: true })
    .fill("ideas, recipes");
  const today = await page.evaluate(() => new Intl.DateTimeFormat("en-CA").format(new Date()));
  await dialog.getByLabel("Remind me on (optional)", { exact: true }).fill(today);
  await dialog.getByRole("button", { name: "Save for later", exact: true }).click();
  await expect
    .poll(() => remote.quickLinks.some((link: any) => link.title === "Example recipe"))
    .toBe(true);
  expect(
    remote.quickLinks.find((link: any) => link.title === "Example recipe").readingReminderDate,
  ).toBe(today);
  await openReminders();
  const reminders = page.getByRole("dialog", { name: "Reminders inbox", exact: true });
  await reminders
    .getByRole("combobox", { name: "Reminder type", exact: true })
    .selectOption("saved");
  await reminders.getByRole("button", { name: /^Example recipe/ }).click();
  await expect(page.getByRole("link", { name: "Example recipe", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Search saved links", exact: true }).fill("");
  await revealSavedTools(page);
  await page.getByRole("button", { name: /^Needs review/ }).click();
  await expect(page.getByRole("link", { name: "Example recipe", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Existing article", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Mark Example recipe reviewed", exact: true }).click();
  await expect(page.getByRole("link", { name: "Example recipe", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: /^Needs review/ }).click();

  await expect
    .poll(
      () => remote.quickLinks.find((link: any) => link.title === "Example recipe")?.readingStatus,
    )
    .toBe("read");
  await expect(
    page.getByRole("article").last().getByRole("link", { name: "Example recipe", exact: true }),
  ).toBeVisible();
  await openReminders();
  await expect(reminders.getByRole("button", { name: /^Example recipe/ })).toHaveCount(0);
  await reminders.getByRole("button", { name: "Close", exact: true }).click();
  await page.reload();
  await revealSavedTools(page);
  await expect(
    page.getByRole("combobox", { name: "Reading status for Example recipe" }),
  ).toHaveValue("read");
  await page.getByRole("button", { name: "Mark Example recipe to review", exact: true }).click();
  await expect
    .poll(
      () => remote.quickLinks.find((link: any) => link.title === "Example recipe")?.readingStatus,
    )
    .toBe("unread");
  const recipe = page
    .getByRole("article")
    .filter({ has: page.getByRole("link", { name: "Example recipe", exact: true }) });
  await revealSavedTools(page);
  await recipe.getByRole("button", { name: /^Edit / }).click();
  await page.getByLabel("Remind me on (optional)", { exact: true }).fill("");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect
    .poll(
      () =>
        remote.quickLinks.find((link: any) => link.title === "Example recipe")?.readingReminderDate,
    )
    .toBeUndefined();

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
});

test("quick capture pins platform filters and bulk Undo preserve unrelated links", async ({
  page,
}) => {
  const { remote, externalRequests } = await setup(page, [recipeSeed]);
  const dialog = page.getByRole("dialog", { name: "Save for later", exact: true });
  await page.getByRole("button", { name: "Save link", exact: true }).click();
  await dialog
    .getByRole("textbox", { name: "Link", exact: true })
    .fill("https://www.instagram.com/reel/fictional/?igsh=two");
  await expect(dialog.getByRole("button", { name: "Save for later", exact: true })).toBeDisabled();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  const trigger = page.getByRole("button", { name: "Quick capture", exact: true });
  if (await trigger.isVisible()) await trigger.click();
  else await page.keyboard.press("q");
  const capture = page.getByRole("dialog", { name: "Quick capture", exact: true });
  await capture
    .getByRole("group", { name: "Quick Capture actions", exact: true })
    .getByRole("button", { name: "Save link", exact: true })
    .click();
  await capture
    .getByRole("textbox", { name: "Link", exact: true })
    .fill("https://www.youtube.com/watch?v=fictional");
  await capture
    .getByRole("textbox", { name: "Title (optional)", exact: true })
    .fill("Example tutorial");
  await capture.getByRole("button", { name: "Save for later", exact: true }).click();
  await expect.poll(() => remote.quickLinks.length).toBe(4);
  expect(remote.quickLinks.find((link: any) => link.id === legacy.id)).toEqual(legacy);
  expect(remote.quickLinks.find((link: any) => link.id === ordinary.id)).toEqual(ordinary);
  expect(remote.workspacePreferences[0]).toEqual({
    id: "quick-capture",
    order: ["task", "note", "scratchpad", "focus"],
    hidden: ["scratchpad"],
  });
  expect(externalRequests.some((host) => /instagram|youtube/.test(host))).toBe(false);
  await expect(page.getByRole("link", { name: "Example tutorial", exact: true })).toBeVisible();
  await revealSavedTools(page);
  await page.getByRole("button", { name: "Pin Example tutorial", exact: true }).click();
  await expect
    .poll(() => remote.quickLinks.find((link: any) => link.title === "Example tutorial").pinned)
    .toBe(true);
  await expect(
    page.getByRole("article").first().getByRole("link", { name: "Example tutorial", exact: true }),
  ).toBeVisible();
  await page.reload();
  await revealSavedTools(page);
  await expect(
    page.getByRole("button", { name: "Unpin Example tutorial", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await revealSavedTools(page);
  await page.getByRole("button", { name: "Unpin Example tutorial", exact: true }).click();
  await expect
    .poll(() => remote.quickLinks.find((link: any) => link.title === "Example tutorial").pinned)
    .toBe(false);
  await revealSavedTools(page);
  const platforms = page.getByRole("group", { name: "Saved link platforms", exact: true });
  await platforms.getByRole("button", { name: /^Instagram/ }).click();
  await expect(page.getByRole("link", { name: "Example recipe", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Example tutorial", exact: true })).toHaveCount(0);
  await platforms.getByRole("button", { name: /^YouTube/ }).click();
  await expect(page.getByRole("link", { name: "Example tutorial", exact: true })).toBeVisible();
  await platforms.getByRole("button", { name: /^LinkedIn/ }).click();
  await expect(page.getByText("No links match these filters.", { exact: true })).toBeVisible();
  await platforms.getByRole("button", { name: /^All platforms/ }).click();
  await page.getByRole("textbox", { name: "Search saved links", exact: true }).fill("Example ");
  await revealSavedTools(page);
  await page.getByRole("button", { name: "Select visible unreviewed", exact: true }).click();
  await page.getByRole("button", { name: "Mark selected reviewed", exact: true }).click();
  const bulk = page.getByRole("dialog", { name: "Mark selected links reviewed?", exact: true });
  await bulk.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(remote.quickLinks.find((link: any) => link.title === "Example recipe").readingStatus).toBe(
    "unread",
  );
  await page.getByRole("button", { name: "Mark selected reviewed", exact: true }).click();
  await bulk.getByRole("button", { name: "Confirm reviewed", exact: true }).click();
  await expect
    .poll(
      () =>
        remote.quickLinks.filter(
          (link: any) =>
            ["Example recipe", "Example tutorial"].includes(link.title) &&
            link.readingStatus === "read",
        ).length,
    )
    .toBe(2);
  expect(remote.quickLinks.find((link: any) => link.id === legacy.id)).toEqual(legacy);
  expect(remote.quickLinks.find((link: any) => link.id === ordinary.id)).toEqual(ordinary);
  await page
    .getByRole("button", { name: "Undo", exact: true })
    .filter({ visible: true })
    .last()
    .click();
  await expect
    .poll(
      () =>
        remote.quickLinks.filter(
          (link: any) =>
            ["Example recipe", "Example tutorial"].includes(link.title) &&
            link.readingStatus === "unread",
        ).length,
    )
    .toBe(2);

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
});

test("global saved search task creation export and weekly review preserve source links", async ({
  page,
}) => {
  const { remote } = await setup(page, [recipeSeed, tutorialSeed]);
  await page.keyboard.press("ControlOrMeta+k");
  await page
    .getByRole("textbox", { name: "Search workspace", exact: true })
    .fill("Example tutorial");
  await page
    .getByRole("button")
    .filter({ hasText: "Example tutorial" })
    .filter({ hasText: "saved" })
    .click();
  await expect(page.getByRole("link", { name: "Example tutorial", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Search saved links", exact: true }).fill("Example ");
  const tutorialCard = page
    .getByRole("article")
    .filter({ has: page.getByRole("link", { name: "Example tutorial", exact: true }) });
  await revealSavedTools(page);
  await tutorialCard.getByRole("button", { name: "Create task", exact: true }).click();
  const taskDialog = page.getByRole("dialog", { name: "Create task from saved link", exact: true });
  await taskDialog
    .getByRole("textbox", { name: "Task title", exact: true })
    .fill("Try example tutorial");
  await taskDialog.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(remote.tasks).toEqual([]);
  await revealSavedTools(page);
  await tutorialCard.getByRole("button", { name: "Create task", exact: true }).click();
  await taskDialog.getByRole("button", { name: "Confirm task", exact: true }).click();
  await expect.poll(() => remote.tasks.length).toBe(1);
  expect(remote.tasks[0].link).toBe("https://www.youtube.com/watch?v=fictional");
  await expect(
    tutorialCard.getByRole("button", { name: "Open linked task", exact: true }),
  ).toBeVisible();
  const beforeExport = JSON.stringify(remote.quickLinks);
  await revealSavedTools(page);
  await page.getByRole("button", { name: "Select all visible", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export selected CSV", exact: true }).click();
  expect((await downloaded).suggestedFilename()).toBe("routino-saved-links.csv");
  expect(JSON.stringify(remote.quickLinks)).toBe(beforeExport);
  expect(
    remote.quickLinks
      .find((link: any) => link.title === "Example recipe")
      .readingHistory.some((entry: any) => entry.status === "read"),
  ).toBe(true);
  await page.keyboard.press("1");
  await page.getByText("Weekly review", { exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Saved links in weekly review", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("7");
  await expect(page).toHaveURL(/tab=saved/);

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
});

test("bulk import previews duplicates and sorts recorded save dates", async ({ page }) => {
  const { remote } = await setup(page, [recipeSeed, tutorialSeed]);
  await revealSavedTools(page);
  await page.getByRole("button", { name: "Import links", exact: true }).click();
  const importer = page.getByRole("dialog", { name: "Import saved links", exact: true });
  await importer
    .getByRole("textbox", { name: "Pasted links", exact: true })
    .fill(
      "https://www.youtube.com/watch?v=fictional https://linkedin.com/posts/example-one https://github.com/example/repo",
    );
  await importer.getByRole("button", { name: "Preview import", exact: true }).click();
  await expect(
    importer.getByRole("button", { name: "Confirm import (2)", exact: true }),
  ).toBeVisible();
  await importer.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(remote.quickLinks.length).toBe(4);
  await revealSavedTools(page);
  await page.getByRole("button", { name: "Import links", exact: true }).click();
  await importer
    .getByRole("textbox", { name: "Pasted links", exact: true })
    .fill("https://linkedin.com/posts/example-one https://github.com/example/repo");
  await importer.getByRole("button", { name: "Preview import", exact: true }).click();
  await importer.getByRole("button", { name: "Confirm import (2)", exact: true }).click();
  await expect.poll(() => remote.quickLinks.length).toBe(6);
  expect(remote.quickLinks.find((link: any) => link.id === legacy.id).savedAt).toBeUndefined();
  expect(remote.quickLinks.find((link: any) => link.title === "Example tutorial").savedAt).toEqual(
    expect.any(Number),
  );
  await page.getByRole("textbox", { name: "Search saved links", exact: true }).fill("");
  await revealSavedTools(page);
  await page
    .getByRole("combobox", { name: "Sort saved links", exact: true })
    .selectOption("newest");
  await expect(
    page.getByRole("article").last().getByRole("link", { name: "Existing article", exact: true }),
  ).toBeVisible();
  await revealSavedTools(page);
  await page
    .getByRole("combobox", { name: "Sort saved links", exact: true })
    .selectOption("oldest");
  await expect(
    page.getByRole("article").first().getByRole("link", { name: "Example recipe", exact: true }),
  ).toBeVisible();

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
});

test("saved view restores locally without record writes and direct opens stay temporary", async ({
  page,
}) => {
  const foreign = {
    platform: "Instagram",
    status: "read",
    tag: "recipes",
    sortOrder: "oldest",
    needsReview: true,
    favouritesOnly: true,
  };
  await page.addInitScript(
    (value) =>
      localStorage.setItem(
        "routino_saved_link_view:account:other@example.test",
        JSON.stringify(value),
      ),
    foreign,
  );
  const { remote } = await setup(page, [recipeSeed, tutorialSeed]);
  const before = JSON.stringify(remote);
  await revealSavedTools(page);
  const platforms = page.getByRole("group", { name: "Saved link platforms", exact: true });
  await revealSavedTools(page);
  await expect(platforms.getByRole("button", { name: /^All platforms/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await platforms.getByRole("button", { name: /^YouTube/ }).click();
  await revealSavedTools(page);
  await page.getByLabel("Reading status filter", { exact: true }).selectOption("unread");
  await revealSavedTools(page);
  await page.getByLabel("Sort saved links", { exact: true }).selectOption("newest");
  await page.getByLabel("Search saved links", { exact: true }).fill("Example");
  await page.reload();
  await revealSavedTools(page);
  await expect(page.getByLabel("Sort saved links", { exact: true })).toHaveValue("newest");
  await revealSavedTools(page);
  await expect(page.getByLabel("Reading status filter", { exact: true })).toHaveValue("unread");
  await expect(page.getByLabel("Search saved links", { exact: true })).toHaveValue("");
  await revealSavedTools(page);
  await expect(platforms.getByRole("button", { name: /^YouTube/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("1");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.keyboard.press("7");
  await expect(page).toHaveURL(/tab=saved/);
  await revealSavedTools(page);
  await expect(platforms.getByRole("button", { name: /^YouTube/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByLabel("Search workspace", { exact: true }).fill("Existing article");
  await page
    .getByRole("button")
    .filter({ hasText: "Existing article" })
    .filter({ hasText: "saved" })
    .click();
  await expect(page.getByRole("link", { name: "Existing article", exact: true })).toBeVisible();
  await page.reload();
  await revealSavedTools(page);
  await expect(platforms.getByRole("button", { name: /^YouTube/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await revealSavedTools(page);
  await page.getByRole("button", { name: "Reset view", exact: true }).click();
  await revealSavedTools(page);
  await expect(page.getByLabel("Reading status filter", { exact: true })).toHaveValue("all");
  await revealSavedTools(page);
  await expect(page.getByLabel("Sort saved links", { exact: true })).toHaveValue("priority");
  await revealSavedTools(page);
  await page.getByLabel("Reading tag filter", { exact: true }).selectOption("recipes");
  await page.getByRole("button", { name: "Favourites", exact: true }).click();
  await revealSavedTools(page);
  await page.getByRole("button", { name: /^Needs review/ }).click();
  await page.reload();
  await revealSavedTools(page);
  await expect(page.getByLabel("Reading tag filter", { exact: true })).toHaveValue("recipes");
  await expect(page.getByRole("button", { name: "Favourites", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await revealSavedTools(page);
  await expect(page.getByRole("button", { name: /^Needs review/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await revealSavedTools(page);
  await page.getByRole("button", { name: "Reset view", exact: true }).click();
  expect(JSON.stringify(remote)).toBe(before);
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "routino_saved_link_view:account:saved-links@example.test")
        throw new DOMException("Blocked", "QuotaExceededError");
      return original.call(this, key, value);
    };
  });
  await page.reload();
  await revealSavedTools(page);
  await page.getByLabel("Sort saved links", { exact: true }).selectOption("oldest");
  await expect(
    page.getByText("View changed, but could not be remembered on this browser.", { exact: true }),
  ).toBeVisible();
  expect(JSON.stringify(remote)).toBe(before);
});
