import { tmpdir } from "node:os";
import { revealSavedTools } from "./helpers/saved-tools";
import { readFile } from "node:fs/promises";
import { SEED_TRACKERS_DATA } from "../../lib/trackersSeed";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { mergeCollection } from "../../lib/collectionChanges";
import { mergeTaskRecords } from "../../lib/taskMerge";
import { defaultFocusPreferences } from "../../lib/focusWorkspace";
import { encryptPayload } from "../../lib/crypto";
test.use({ timezoneId: "Asia/Kolkata" });
const account = "workflow-demo@example.test";
const task = {
  estimatedMinutes: 60,
  projectName: "Demo project",
  tags: ["opportunity"],
  opportunityProgress: { stage: "Applied", followUpDate: "2026-12-03" },
  milestone: "First draft",
  dueDate: "2026-12-03",
  id: "demo-task",
  title: "Prepare project outline",
  meta: "Work",
  checked: false,
  priority: false,
  createdAt: Date.parse("2026-12-01T09:00:00Z"),
};
const habit = {
  id: "demo-habit",
  name: "Read a chapter",
  icon: "book",
  streak: 0,
  completedDates: ["2026-11-30", "2026-12-02"],
};
const note = {
  id: "demo-note",
  title: "Project notes",
  content: "Original project outline.",
  updatedAt: Date.parse("2026-12-01T09:00:00Z"),
};
const plan = {
  id: "demo-plan",
  name: "Example Music",
  planName: "Demo plan",
  amount: 100,
  currency: "INR",
  cycle: "monthly",
  status: "active",
  category: "Music",
  notes: "Fictional subscription",
  renewalDate: "2026-12-05",
  documents: [
    {
      id: "demo-doc",
      name: "Example music invoice.pdf",
      pathname:
        "subscription-documents/0000000000000000000000000000000000000000000000000000000000000000/00000000-0000-0000-0000-000000000001",
      contentType: "application/pdf",
      uploadedAt: "2026-12-01T10:00:00Z",
    },
  ],
  payments: [
    {
      date: "2026-11-05",
      amount: 100,
      journal: "manual",
      rowId: "demo-receipt",
      notes: "Fictional payment",
    },
  ],
};
async function setup(page: Page, tab = "overview") {
  await page.clock.install({ time: new Date("2026-12-03T12:00:00+05:30") });
  const encrypted = await encryptPayload(JSON.stringify({ text: "Private demo body" }), "demo-pin");
  const remote: any = {
    tasks: [task],
    notes: [
      note,
      {
        id: "vault-demo",
        title: "Private demo",
        content: encrypted,
        isEncrypted: true,
        updatedAt: note.updatedAt,
      },
    ],
    habits: [habit],
    customEvents: [],
    quickLinks: [
      {
        id: "shortcut-linkedin",
        title: "Example LinkedIn",
        url: "https://www.linkedin.com/in/example-person/",
        subtitle: "Fictional profile",
        iconName: "link",
        available: true,
        readLater: false,
      },
      {
        id: "shortcut-github",
        title: "GitHub shortcut",
        url: "https://github.com/example/demo",
        subtitle: "Developer docs repo",
        iconName: "github",
        available: true,
      },
      {
        id: "shortcut-other",
        title: "Other shortcut",
        url: "https://example.test/shortcut",
        subtitle: "Shortcut only",
        iconName: "link",
        available: true,
        readLater: false,
      },
      {
        id: "saved-a",
        title: "Demo article",
        url: "https://example.test/article",
        subtitle: "Fictional link",
        available: true,
        readLater: true,
        readingStatus: "unread",
      },
      {
        id: "saved-b",
        title: "Other article",
        url: "https://example.test/other",
        subtitle: "Unchanged link",
        available: true,
        readLater: true,
        readingStatus: "unread",
      },
    ],
    taskTemplates: [],
    workspacePreferences: [],
    focusRecords: [
      defaultFocusPreferences,
      {
        id: "demo-session",
        kind: "session",
        taskId: task.id,
        taskTitle: task.title,
        minutes: 25,
        completedAt: "2026-12-02T10:00:00+05:30",
      },
    ],
    coreRevision: 1,
  };
  let trackerWrites = 0;
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/subscription-documents")
      return route.fulfill({ body: "%PDF-1.4 demo", contentType: "application/pdf" });
    if (url.pathname === "/api/trackers/sync") {
      const row = {
        id: "comparison",
        year: 2026,
        month: 12,
        dateStr: "2026-12-02",
        item: "Demo groceries",
        category: "Food",
        amount: 120,
      };
      const journal = {
        key: "2026",
        title: "2026 Demo journal",
        year: 2026,
        totalSpent: 120,
        totalIncome: 0,
        expenses: [row],
      };
      return route.fulfill({
        json: {
          success: true,
          data: {
            ...SEED_TRACKERS_DATA,
            isLive: true,
            syncAccount: account,
            journals: {
              "2026": journal,
              "2025": {
                ...journal,
                key: "2025",
                title: "2025 Demo journal",
                year: 2025,
                expenses: [{ ...row, year: 2025, amount: 80 }],
              },
            },
            expenses: [row],
          },
        },
      });
    }
    if (url.pathname === "/api/user-data") {
      if (req.method() === "POST") {
        const b = req.postDataJSON();
        for (const key of [
          "tasks",
          "notes",
          "habits",
          "focusRecords",
          "workspacePreferences",
          "customEvents",
          "quickLinks",
          "taskTemplates",
        ])
          if (b[key])
            remote[key] =
              key === "tasks" && b.replaceTaskIds
                ? mergeTaskRecords(remote.tasks, b.tasks, b.replaceTaskIds, b.deletedTaskIds || [])
                : b.collectionChanges?.[key]
                  ? mergeCollection(remote[key], b[key], b.collectionChanges[key])
                  : b[key];
        return route.fulfill({
          json: {
            success: true,
            revision: ++remote.coreRevision,
            savedAt: new Date().toISOString(),
          },
        });
      }
      return route.fulfill({
        json: { authenticated: true, email: account, exists: true, data: remote },
      });
    }
    if (url.pathname === "/api/tracker-workspace") {
      if (req.method() === "POST") trackerWrites++;
      return route.fulfill({
        json: {
          email: account,
          data: {
            subscriptions: [plan],
            airtel: { plan: null, records: [], deletedIds: [] },
            subscriptionJournalImported: true,
          },
          revision: 1,
        },
      });
    }
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: {
          connected: true,
          user: { name: "Demo", email: account },
          events: [
            {
              id: "demo-event",
              summary: "Example planning session",
              start: { dateTime: "2026-12-03T10:00:00+05:30" },
              end: { dateTime: "2026-12-03T11:00:00+05:30" },
              source: "google",
              tag: "WORK",
            },
          ],
          unread: [],
        },
      });
    if (url.pathname === "/api/data-health")
      return route.fulfill({
        json: {
          checkedAt: new Date().toISOString(),
          issues: [
            {
              id: "task-date:demo-task",
              level: "review",
              title: task.title,
              detail: "No due date.",
              target: { kind: "task", id: task.id },
            },
            {
              id: "missing",
              level: "review",
              title: "Deleted source",
              detail: "Source changed.",
              target: { kind: "task", id: "missing" },
            },
          ],
          files: { total: 0, checked: 0, available: 0, backedUp: 0, unavailable: 0, unchecked: 0 },
        },
      });
    if (!["GET", "HEAD"].includes(req.method())) return route.abort();
    return route.continue();
  });
  await page.goto(`/dashboard?tab=${tab}`);
  await expect
    .poll(() =>
      page.evaluate(
        (account) =>
          JSON.parse(localStorage.getItem(`routino_tasks:account:${account}`) || "[]").some(
            (item: any) => item.id === "demo-task",
          ),
        account,
      ),
    )
    .toBe(true);
  return { remote, getTrackerWrites: () => trackerWrites };
}
async function capture(page: Page, info: TestInfo, name: string, target?: any) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
  if (
    process.env.ROUTINO_UPGRADE_PREVIEWS &&
    ["desktop", "iphone-15-safari"].includes(info.project.name)
  ) {
    if (target)
      await target.screenshot({
        style: ".workspace-header {visibility:hidden !important;}",
        path: `${tmpdir()}/routino-separated-${name}-${info.project.name}.png`,
      });
    else
      await page.screenshot({
        path: `${tmpdir()}/routino-separated-${name}-${info.project.name}.png`,
      });
  }
}
test("Quick Links search pinning and group opening preserve saved records", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    (window as any).shortcutOpens = [];
    window.open = ((...args: any[]) => {
      (window as any).shortcutOpens.push(args);
      return null;
    }) as typeof window.open;
  });
  const { remote } = await setup(page);
  remote.quickLinks[0].shortcutGroup = "Work";
  remote.quickLinks[1].shortcutGroup = "Work";
  remote.quickLinks[1].pinned = true;
  remote.quickLinks[2].shortcutGroup = "College";
  remote.quickLinks.push(
    { ...remote.quickLinks[0], id: "duplicate-work", title: "Duplicate work link" },
    {
      ...remote.quickLinks[0],
      id: "unavailable-work",
      title: "Unavailable work link",
      available: false,
    },
  );
  const before = JSON.stringify(remote.quickLinks);
  await page.reload();
  const quick = page
    .getByRole("heading", { name: "Quick links", exact: true })
    .locator("xpath=ancestor::section[1]");
  await quick.getByLabel("Search Quick Links", { exact: true }).fill("github.com");
  await expect(quick.getByRole("link", { name: /^GitHub shortcut/ })).toBeVisible();
  await expect(quick.getByRole("link", { name: /^Example LinkedIn/ })).toHaveCount(0);
  await quick.getByRole("button", { name: "Clear search", exact: true }).click();
  await quick.getByLabel("Quick Link group", { exact: true }).selectOption("named:work");
  await expect(quick.getByRole("link").first()).toHaveText(/GitHub shortcut/);
  await quick.getByLabel("Search Quick Links", { exact: true }).fill("nothing matches");
  await expect(quick.getByRole("status")).toContainText("No shortcuts match");
  await quick.getByRole("button", { name: "Open group", exact: true }).click();
  let preview = page.getByRole("dialog", { name: "Open shortcut group", exact: true });
  await expect(preview.getByRole("link")).toHaveCount(2);
  await expect(preview).toContainText("including any hidden by search");
  expect(await page.evaluate(() => (window as any).shortcutOpens)).toEqual([]);
  await preview.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await quick.getByRole("button", { name: "Open group", exact: true }).click();
  preview = page.getByRole("dialog", { name: "Open shortcut group", exact: true });
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await preview.screenshot({
      path: `${tmpdir()}/routino-shortcut-group-${info.project.name}.png`,
    });
  await preview.getByRole("button", { name: "Open 2 tabs", exact: true }).click();
  await expect(preview.getByRole("status")).toContainText("Opening requested");
  expect(await page.evaluate(() => (window as any).shortcutOpens)).toEqual([
    ["https://www.linkedin.com/in/example-person/", "_blank", "noopener,noreferrer"],
    ["https://github.com/example/demo", "_blank", "noopener,noreferrer"],
  ]);
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await preview.getByRole("button", { name: "Close", exact: true }).click();
  await quick.getByRole("button", { name: "Clear search", exact: true }).click();
  await quick.scrollIntoViewIfNeeded();
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await page.screenshot({ path: `${tmpdir()}/routino-shortcut-search-${info.project.name}.png` });
  const savedBefore = JSON.stringify(remote.quickLinks.filter((l: any) => l.readLater));
  await quick.getByRole("button", { name: "Manage", exact: true }).click();
  const manager = page.getByRole("dialog", { name: "Manage quick links", exact: true });
  const row = manager.getByRole("listitem").filter({ hasText: "Example LinkedIn" }).first();
  await row.getByRole("button", { name: "Pin", exact: true }).click();
  await expect.poll(() => remote.quickLinks[0].pinned).toBe(true);
  expect(JSON.stringify(remote.quickLinks.filter((l: any) => l.readLater))).toBe(savedBefore);
});

test("large shortcut groups require individual opening and cancel leaves records unchanged", async ({
  page,
}) => {
  const { remote } = await setup(page);
  remote.quickLinks.push(
    ...Array.from({ length: 11 }, (_, i) => ({
      id: `large-${i}`,
      title: `Reference ${i}`,
      subtitle: "Fictional shortcut",
      url: `https://example.test/reference/${i}`,
      available: true,
      shortcutGroup: "Large",
    })),
  );
  const before = JSON.stringify(remote.quickLinks);
  await page.reload();
  const quick = page
    .getByRole("heading", { name: "Quick links", exact: true })
    .locator("xpath=ancestor::section[1]");
  await quick.getByLabel("Quick Link group", { exact: true }).selectOption("named:large");
  await quick.getByRole("button", { name: "Open group", exact: true }).click();
  const preview = page.getByRole("dialog", { name: "Open shortcut group", exact: true });
  await expect(preview.getByRole("link")).toHaveCount(11);
  await expect(preview.getByRole("button", { name: "Open 11 tabs", exact: true })).toBeDisabled();
  await preview.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
});

test("shortcut search waits for account loading and keeps typed query", async ({ page }) => {
  const { remote } = await setup(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/user-data", async (route) => {
    if (route.request().method() === "GET") {
      await gate;
      await route.fulfill({
        json: { authenticated: true, email: account, exists: true, data: remote },
      });
    } else await route.fallback();
  });
  await page.reload();
  const search = page.getByRole("textbox", { name: "Search Quick Links", exact: true });
  await expect(search).toBeDisabled();
  release();
  await expect(search).toBeEnabled();
  await search.fill("github.com");
  await expect(search).toHaveValue("github.com");
  const quick = page
    .getByRole("heading", { name: "Quick links", exact: true })
    .locator("xpath=ancestor::section[1]");
  await expect(quick.getByRole("link", { name: /^Example LinkedIn/ })).toHaveCount(0);
});
