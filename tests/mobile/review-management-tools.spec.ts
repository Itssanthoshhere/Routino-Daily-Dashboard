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
  completionNotes: { "2026-12-02": "Read a fictional chapter" },
  pauses: [{ id: "old-pause", start: "2026-11-01", end: "2026-11-02", reason: "Fictional pause" }],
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
    tasks: [
      task,
      {
        ...task,
        id: "unrelated-task",
        title: "Unrelated reminder task",
        projectName: undefined,
        milestone: undefined,
      },
    ],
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
        readingStatus: "read",
        readingCollection: "Learning",
        readingReminderDate: "2026-12-02",
        readingTags: ["article"],
      },
      {
        id: "saved-b",
        title: "Other article",
        url: "https://example.test/other",
        subtitle: "Unchanged link",
        available: true,
        readLater: true,
        readingStatus: "unread",
        readingCollection: "Learning",
      },
      {
        id: "saved-c",
        title: "Reference link",
        url: "https://example.test/reference",
        subtitle: "Fictional reference",
        available: true,
        readLater: true,
        readingStatus: "unread",
        readingCollection: "Reference",
      },
    ],
    taskTemplates: [],
    workspacePreferences: [
      {
        id: "project-targets",
        entries: [
          { project: "demo project", milestone: "", date: "2026-12-02" },
          { project: "demo project", milestone: "First draft", date: "2026-12-08" },
          { project: "old project", milestone: "", date: "2026-12-01" },
        ],
      },
    ],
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
      {
        id: "independent-session",
        kind: "session",
        taskTitle: "Independent focus",
        taskId: "missing-task",
        minutes: 15,
        completedAt: "2026-12-01T10:00:00+05:30",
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
        style: ".workspace-header { visibility: hidden !important; }",
        path: `${tmpdir()}/routino-management-${name}-${info.project.name}.png`,
      });
    else
      await page.screenshot({
        path: `${tmpdir()}/routino-management-${name}-${info.project.name}.png`,
      });
  }
}
test("search and bulk snooze preview cancel confirm only visible reminders without changing deadlines", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote.tasks);
  const trigger = page.getByRole("button", { name: /^Reminders ·/ });
  if (!(await trigger.isVisible()))
    await page.getByRole("button", { name: "Workspace tools", exact: true }).click();
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Reminders inbox", exact: true });
  await dialog.getByLabel("Search reminders", { exact: true }).fill("project outline");
  await dialog.getByRole("button", { name: "Select visible reminders", exact: true }).click();
  await dialog.getByLabel("Bulk snooze time", { exact: true }).selectOption("tomorrow");
  await dialog.getByRole("button", { name: "Preview bulk snooze", exact: true }).click();
  await dialog.getByRole("button", { name: "Cancel bulk snooze", exact: true }).click();
  expect(remote.workspacePreferences.some((r: any) => r.id === "reminder-snoozes")).toBe(false);
  await dialog.getByRole("button", { name: "Preview bulk snooze", exact: true }).click();
  await capture(page, info, "reminders", dialog);
  await dialog.getByRole("button", { name: "Confirm bulk snooze", exact: true }).click();
  await expect
    .poll(
      () =>
        remote.workspacePreferences.find((r: any) => r.id === "reminder-snoozes")?.entries.length,
    )
    .toBe(1);
  expect(JSON.stringify(remote.tasks)).toBe(before);
  await dialog.getByLabel("Search reminders", { exact: true }).fill("unrelated");
  await expect(
    dialog.getByRole("button").filter({ hasText: "Unrelated reminder task" }),
  ).toBeVisible();
  await dialog.getByLabel("Include snoozed reminders", { exact: true }).check();
  await dialog.getByLabel("Search reminders", { exact: true }).fill("project outline");
  await dialog.getByRole("button", { name: "Resume reminder", exact: true }).click();
  await expect
    .poll(
      () =>
        remote.workspacePreferences.find((r: any) => r.id === "reminder-snoozes")?.entries.length,
    )
    .toBe(0);
});
test("focus insights use existing filters and current projects without rewriting sessions", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote.focusRecords);
  await page.keyboard.press("f");
  const timer = page.getByRole("dialog", { name: "Focus timer", exact: true });
  await timer.getByText(/^Completed focus sessions ·/).click();
  await timer.getByText("Focus insights", { exact: true }).click();
  await timer.getByLabel("Group focus by", { exact: true }).selectOption("project");
  const insights = timer
    .getByText("Focus insights", { exact: true })
    .locator("xpath=ancestor::details[1]");
  await expect(insights).toContainText("Demo project");
  await expect(insights).toContainText("No current project");
  await capture(page, info, "focus", insights);
  await timer.getByLabel("Group focus by", { exact: true }).selectOption("month");
  await expect(insights).toContainText("40 min · 2 sessions");
  await timer.getByLabel("Search focus history", { exact: true }).fill("outline");
  await expect(insights).toContainText("25 min · 1 session");
  expect(JSON.stringify(remote.focusRecords)).toBe(before);
});
test("habit archive hides daily check-ins and restores preserved history after reload", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote.habits[0]);
  await page.getByTitle("Open Habits Manager Modal", { exact: true }).click();
  let manager = page.getByRole("dialog", { name: "Manage habits", exact: true });
  await manager.getByRole("button", { name: "Archive habit Read a chapter", exact: true }).click();
  await expect.poll(() => remote.habits[0].archived).toBe(true);
  const { archived, ...saved } = remote.habits[0];
  expect(JSON.stringify(saved)).toBe(before);
  await manager.getByLabel("Habit archive filter", { exact: true }).selectOption("archived");
  await expect(
    manager.getByRole("button", { name: "Restore habit Read a chapter", exact: true }),
  ).toBeVisible();
  await capture(page, info, "archive", manager);
  await manager.getByRole("button", { name: "Close modal", exact: true }).click();
  await page.reload();
  await expect(
    page.getByText("Read a chapter", { exact: true }).filter({ visible: true }),
  ).toHaveCount(0);
  await page.getByTitle("Open Habits Manager Modal", { exact: true }).click();
  manager = page.getByRole("dialog", { name: "Manage habits", exact: true });
  await manager.getByLabel("Habit archive filter", { exact: true }).selectOption("archived");
  await manager.getByRole("button", { name: "Restore habit Read a chapter", exact: true }).click();
  await expect.poll(() => remote.habits[0].archived).toBe(false);
  const { archived: restored, ...savedAgain } = remote.habits[0];
  expect(JSON.stringify(savedAgain)).toBe(before);
});
test("collection merge previews hidden source links and preserves statuses reminders and tags", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "saved");
  await revealSavedTools(page);
  const before = JSON.stringify(remote.quickLinks);
  await page.getByLabel("Search saved links", { exact: true }).fill("Other article");
  await page.getByText("Rename or merge collection", { exact: true }).click();
  await page.getByLabel("Source collection", { exact: true }).selectOption("Learning");
  await page.getByLabel("Destination collection", { exact: true }).fill("Reference");
  await page
    .getByRole("button", { name: "Preview collection rename or merge", exact: true })
    .click();
  const manager = page
    .getByText("Rename or merge collection", { exact: true })
    .locator("xpath=ancestor::details[1]");
  await expect(manager).toContainText("Demo article");
  await expect(manager).toContainText("Other article");
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await page
    .getByRole("button", { name: "Cancel collection rename or merge", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Preview collection rename or merge", exact: true })
    .click();
  await capture(page, info, "collections", manager);
  await page
    .getByRole("button", { name: "Confirm collection rename or merge", exact: true })
    .click();
  await expect.poll(() => remote.quickLinks[0].readingCollection).toBe("Reference");
  expect(remote.quickLinks[0]).toEqual({
    ...JSON.parse(before)[0],
    readingCollection: "Reference",
  });
  expect(remote.quickLinks[1]).toEqual({
    ...JSON.parse(before)[1],
    readingCollection: "Reference",
  });
  expect(remote.quickLinks[2]).toEqual(JSON.parse(before)[2]);
  await page.getByLabel("Search saved links", { exact: true }).fill("");
  await page.getByLabel("Saved link collection", { exact: true }).selectOption("named:Reference");
  await expect(
    page.getByRole("status").filter({ hasText: "3 of 3 saved links shown" }),
  ).toBeVisible();
});
test("upcoming targets sort saved dates and retain missing sources without changing tasks", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "tasks");
  const before = JSON.stringify(remote);
  await page.getByText("Project groups", { exact: true }).click();
  await page.getByText("Upcoming project targets", { exact: true }).click();
  const panel = page
    .getByText("Upcoming project targets", { exact: true })
    .locator("xpath=ancestor::details[1]");
  await expect(panel).toContainText("Source unavailable or renamed");
  await expect(panel.locator("li").first()).toContainText("2026-12-01");
  await page.getByLabel("Target period", { exact: true }).selectOption("overdue");
  await expect(panel.locator("li")).toHaveCount(2);
  await page.getByLabel("Target period", { exact: true }).selectOption("week");
  await expect(panel.locator("li")).toHaveCount(1);
  await expect(panel).toContainText("First draft");
  await capture(page, info, "targets", panel);
  expect(JSON.stringify(remote)).toBe(before);
  await panel.getByRole("button", { name: "View project tasks", exact: true }).click();
  await expect(page.getByLabel("Filter project group", { exact: true })).toHaveValue(
    "demo project",
  );
});

test("weekly habit checks and unchecks use week streaks without changing prior history", async ({
  page,
}) => {
  const { remote } = await setup(page);
  const habitWrites: any[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/api/user-data") {
      const body = request.postDataJSON();
      if (body.habits) habitWrites.push(body);
    }
  });
  remote.habits[0] = {
    ...remote.habits[0],
    target: { frequency: "weekly", count: 2 },
    completedDates: ["2026-12-02"],
    streak: 0,
  };
  const unrelated = JSON.stringify(remote.tasks);
  await page.reload();
  const toggle = page.getByRole("button", { name: "Toggle habit Read a chapter", exact: true });
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect.poll(() => remote.habits[0].streak).toBe(1);
  expect(remote.habits[0].completedDates).toEqual(["2026-12-02", "2026-12-03"]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => remote.habits[0].completedDates).toEqual(["2026-12-02"]);
  expect(habitWrites[habitWrites.length - 1].replaceHabitIds).toContain("demo-habit");
  await toggle.click();
  await expect.poll(() => remote.habits[0].completedDates).toEqual(["2026-12-02", "2026-12-03"]);
  await toggle.click();
  await expect.poll(() => remote.habits[0].streak).toBe(0);
  expect(remote.habits[0].completedDates).toEqual(["2026-12-02"]);
  expect(remote.habits[0].completionNotes).toEqual(habit.completionNotes);
  expect(remote.habits[0].pauses).toEqual(habit.pauses);
  expect(JSON.stringify(remote.tasks)).toBe(unrelated);
});
