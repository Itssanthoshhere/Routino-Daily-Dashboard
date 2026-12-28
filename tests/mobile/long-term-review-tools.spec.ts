import { tmpdir } from "node:os";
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
        json: { connected: true, user: { name: "Demo", email: account }, events: [], unread: [] },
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
async function capture(page: Page, info: TestInfo, name: string) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
  if (
    process.env.ROUTINO_UPGRADE_PREVIEWS &&
    ["desktop", "iphone-15-safari"].includes(info.project.name)
  )
    await page.screenshot({ path: `${tmpdir()}/routino-review-${name}-${info.project.name}.png` });
}
async function openFocus(page: Page) {
  await page.keyboard.press("f");
  return page.getByRole("dialog", { name: "Focus timer", exact: true });
}

test("habit trends show recorded history and complete CSV without changing habits", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote.habits);
  await page.getByTitle("Toggle weekly habit consistency insights", { exact: true }).click();
  await page.getByText("Long-term habit trends", { exact: true }).click();
  await page.getByLabel("Habit trend period", { exact: true }).selectOption("90");
  await expect(page.getByText(/2 recorded check-ins/)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export habit trends CSV", exact: true }).click();
  const file = await download;
  const csv = await readFile((await file.path())!, "utf8");
  expect(csv).toContain("Read a chapter");
  expect(csv.split("\r\n")).toHaveLength(91);
  expect(JSON.stringify(remote.habits)).toBe(before);
  await page.getByText("Long-term habit trends", { exact: true }).scrollIntoViewIfNeeded();
  await capture(page, info, "habits");
});
test("journal comparison keeps source totals separate and labels ledger categories", async ({
  page,
}, info) => {
  await setup(page, "trackers&sub=expenses");
  const show = page.getByRole("button", { name: "Show yearly summaries", exact: true });
  if (await show.isVisible()) await show.click();
  await page.getByText("Compare journal years", { exact: true }).click();
  await page.getByLabel("First journal", { exact: true }).selectOption("2026");
  await page.getByLabel("Second journal", { exact: true }).selectOption("2025");
  await page.getByLabel("Comparison month", { exact: true }).selectOption("12");
  const table = page.getByRole("table", {
    name: "Same-month journal category comparison",
    exact: true,
  });
  await expect(table).toContainText("Food");
  await expect(table).toContainText("120.00");
  await expect(table).toContainText("80.00");
  await expect(table).toContainText("40.00");
  await table.scrollIntoViewIfNeeded();
  await capture(page, info, "journals");
  if (info.project.name === "desktop")
    await page.locator(".expense-review").filter({ hasText: "Compare journal years" }).screenshot({
      style: "header,header *{visibility:hidden!important}",
      path: "/private/tmp/routino-journal-comparison-redesign.png",
    });
  await page.getByLabel("Comparison month", { exact: true }).selectOption("1");
  await expect(
    page.getByText("No dated rows loaded for this month.", { exact: true }),
  ).toBeVisible();
});
test("filtered saved review queue skips temporarily and persists only explicit review", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "saved");
  const before = JSON.stringify(remote.quickLinks);
  await page.getByRole("button", { name: "Start review session", exact: true }).click();
  const queue = page.getByRole("region", { name: "Saved link review queue", exact: true });
  await expect(queue.getByRole("heading", { name: "Demo article", exact: true })).toBeVisible();
  await queue.getByRole("button", { name: "Skip", exact: true }).click();
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await expect(queue.getByRole("heading", { name: "Other article", exact: true })).toBeVisible();
  await queue.scrollIntoViewIfNeeded();
  await capture(page, info, "queue");
  await queue.getByRole("button", { name: "Complete", exact: true }).click();
  await expect
    .poll(() => remote.quickLinks.find((l: any) => l.id === "saved-b").readingStatus)
    .toBe("read");
  expect(remote.quickLinks.find((l: any) => l.id === "saved-a").readingStatus).toBe("unread");
  await expect(queue.getByText(/Session finished/)).toBeVisible();
});
test("ordinary note Markdown downloads text without changing saved content", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "notes");
  const before = JSON.stringify(remote.notes);
  await page.getByRole("heading", { name: note.title, exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export note Markdown (text only)", exact: true }).click();
  const file = await download;
  const markdown = await readFile((await file.path())!, "utf8");
  expect(markdown).toContain("# Project notes");
  expect(markdown).toContain(note.content);
  expect(markdown).not.toContain("Private demo body");
  expect(JSON.stringify(remote.notes)).toBe(before);
  await capture(page, info, "note-export");
});
test("task template retains valid estimate and leaves existing task unchanged", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote.tasks);
  await page.getByRole("button", { name: "Add task", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Task editor", exact: true });
  await dialog
    .getByPlaceholder("e.g. Build a sample project / Plan a trip")
    .fill("Demo estimated template");
  await dialog.getByLabel("Estimated effort (minutes, optional)", { exact: true }).fill("40");
  await dialog.getByRole("button", { name: "Save current task as template", exact: true }).click();
  await expect.poll(() => remote.taskTemplates?.[0]?.estimatedMinutes).toBe(40);
  await dialog.getByLabel("Estimated effort (minutes, optional)", { exact: true }).fill("12");
  await dialog
    .getByLabel("Task template", { exact: true })
    .selectOption({ label: "Demo estimated template" });
  await expect(
    dialog.getByLabel("Estimated effort (minutes, optional)", { exact: true }),
  ).toHaveValue("40");
  expect(JSON.stringify(remote.tasks)).toBe(before);
  await capture(page, info, "template");
});
