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
test("visible saved Edit supports cancel escape and preserves history and shortcut ownership", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "saved");
  const original = remote.quickLinks.find((l: any) => l.id === "saved-a");
  Object.assign(original, {
    readingStatus: "reading",
    readingHistory: [{ status: "reading", at: 123 }],
    readingCollection: "Learning",
    pinned: true,
    readingTags: ["reference"],
    readingReminderDate: "2026-12-08",
  });
  await page.reload();
  const before = JSON.stringify(remote.quickLinks);
  const card = page
    .getByRole("article")
    .filter({ has: page.getByRole("link", { name: "Demo article", exact: true }) });
  await card.getByRole("button", { name: /^Edit / }).click();
  let editor = page.getByRole("dialog", { name: "Edit saved link", exact: true });
  await expect(editor.getByLabel("Title", { exact: true })).toBeFocused();
  await editor.getByLabel("Title", { exact: true }).fill("Unsaved draft");
  await editor.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(editor).toHaveCount(0);
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await card.getByRole("button", { name: /^Edit / }).click();
  await editor.getByLabel("Title", { exact: true }).fill("Escape draft");
  await page.keyboard.press("Escape");
  await expect(editor).toHaveCount(0);
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await card.getByRole("button", { name: /^Edit / }).click();
  await editor.getByLabel("Title", { exact: true }).fill("Edited saved article");
  await editor.getByLabel("URL", { exact: true }).fill("https://github.com/example/demo");
  await editor.getByLabel("Notes (optional)", { exact: true }).fill("Updated takeaway");
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await editor.screenshot({ path: `${tmpdir()}/routino-edit-saved-${info.project.name}.png` });
  await editor.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect
    .poll(() => remote.quickLinks.find((l: any) => l.id === "saved-a").title)
    .toBe("Edited saved article");
  const saved = remote.quickLinks.find((l: any) => l.id === "saved-a");
  expect(saved).toMatchObject({
    url: "https://github.com/example/demo",
    subtitle: "Updated takeaway",
    readingStatus: "reading",
    readingHistory: [{ status: "reading", at: 123 }],
    readingCollection: "Learning",
    pinned: true,
    readingReminderDate: "2026-12-08",
  });
  expect(remote.quickLinks.find((l: any) => l.id === "shortcut-github").title).toBe(
    "GitHub shortcut",
  );
  await page.reload();
  const changed = page
    .getByRole("article")
    .filter({ has: page.getByRole("link", { name: "Edited saved article", exact: true }) });
  await changed.getByRole("button", { name: /^Edit / }).click();
  await editor.getByLabel("URL", { exact: true }).fill("https://example.test/other");
  const beforeDuplicate = JSON.stringify(remote.quickLinks);
  await editor.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(editor.getByRole("alert")).toContainText("valid, unique");
  expect(JSON.stringify(remote.quickLinks)).toBe(beforeDuplicate);
});
