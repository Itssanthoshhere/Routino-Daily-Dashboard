import { tmpdir } from "node:os";
import { buildFinance, type FinanceRows } from "../../lib/finance";
import { SEED_TRACKERS_DATA } from "../../lib/trackersSeed";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { mergeCollection } from "../../lib/collectionChanges";
import { mergeTaskRecords } from "../../lib/taskMerge";
import { defaultFocusPreferences } from "../../lib/focusWorkspace";
import { encryptPayload } from "../../lib/crypto";
test.use({ timezoneId: "Asia/Kolkata" });
const account = "workflow-demo@example.test";
const cells = (...values: unknown[]) => values.map((v) => (v === null ? null : { v }));
const holdings = (name: string, price: number, units: number): FinanceRows => [
  cells(
    "Name",
    "Symbol",
    "Category",
    "Sub-cateogry",
    null,
    null,
    null,
    null,
    "Remarks",
    "Total",
    price * units,
  ),
  cells(name, "DEMO:" + name, "Equity", "Demo", price, units, price * units),
];
const financeTables = {
  "Monthly Budget": [
    cells("Item name", "Amount"),
    cells("Demo housing", 600),
    cells("Demo food", 400),
    cells("Total", 1000),
    cells("FIRE number (28x)", 336000),
  ],
  Stocks: holdings("Example stock", 10, 10),
  MF: holdings("Example fund", 20, 5),
  "Mummy MF ": holdings("Example parent fund", 30, 2),
  "Ideal Allocation": [
    cells("Item", "Type", "Category", "Percentage"),
    cells("Cash", "Asset", "Cash", 0.2),
    cells("Indian Stocks", "Asset", "Equity", 0.4),
    cells("Indian Equity MF", "Asset", "Equity", 0.4),
  ],
  Snapshot: [
    cells("Category", "Item", "Amount", "Date"),
    cells("Equity", "Historic demo stock", 80, "18-Jan-2025"),
    cells("Cash", "Historic demo cash", 50, "19-Jan-2025"),
    cells("Equity", "Historic demo stock", 100, "18-Feb-2025"),
  ],
  "Current Networth": [
    cells(
      "Category",
      "Item",
      "Demo sheet date",
      "Current Allocation",
      "Ideal Allocation",
      "Difference",
      "Diff Amount",
      "Total",
      250,
    ),
    cells("Cash", "Cash", 50),
    cells("Equity", "Indian Stocks", 100),
    cells("Equity", "Indian Equity MF", 100),
  ],
};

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
  renewalDate: "2026-12-03",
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
async function setup(page: Page, tab = "overview", emptyQueue = false) {
  await page.clock.install({ time: new Date("2026-12-03T12:00:00+05:30") });
  const encrypted = await encryptPayload(JSON.stringify({ text: "Private demo body" }), "demo-pin");
  const remote: any = {
    tasks: [
      task,
      {
        ...task,
        id: "late-task",
        title: "Overdue demo task",
        dueDate: "2026-12-02",
        opportunityProgress: undefined,
      },
      {
        ...task,
        id: "next-task",
        title: "Next week demo deadline",
        dueDate: "2026-12-08",
        opportunityProgress: undefined,
      },
      { ...task, id: "finished-task", title: "Finished demo task", checked: true },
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
        readingTags: ["learning"],
        readingReminderDate: "2026-12-03",
      },
      {
        id: "saved-b",
        title: "Other article",
        url: "https://example.test/other",
        subtitle: "Unchanged link",
        available: true,
        readLater: true,
        readingStatus: "read",
        readingReminderDate: "2026-12-02",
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
  if (emptyQueue) {
    remote.tasks = remote.tasks.map((row: any) => ({ ...row, checked: true }));
    remote.quickLinks = remote.quickLinks.map((row: any) => ({ ...row, readingStatus: "read" }));
  }
  let trackerWrites = 0,
    exports = 0,
    financeCalls = 0,
    financeFailure = 0,
    incomplete = false,
    budgetLayoutChanged = false,
    completeHistory = false,
    changedStock = false;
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
    if (url.pathname === "/api/finance") {
      financeCalls++;
      expect(req.method()).toBe("GET");
      if (financeFailure)
        return route.fulfill({
          status: financeFailure,
          json: {
            error:
              financeFailure === 403
                ? "Finance access is not configured for this account."
                : "Could not refresh the finance spreadsheet. Previously loaded values are unchanged.",
          },
        });
      const tables = structuredClone(financeTables);
      if (changedStock) tables.Stocks = holdings("Example stock", 11, 10);
      if (completeHistory)
        tables.Snapshot = [
          cells("Category", "Item", "Amount", "Date"),
          ...["2025-01-01", "2025-02-01"].flatMap((date, i) => [
            cells("Cash", "Cash", i ? 100 : 50, date),
            cells("Equity", "Indian Stocks", 100, date),
            cells("Equity", "Indian Equity MF", i ? 50 : 100, date),
          ]),
        ];
      if (budgetLayoutChanged) tables["Monthly Budget"][1][0] = { v: "Demo rent" };
      if (incomplete) {
        tables.MF[1][4] = null;
        tables.MF[1][6] = null;
        tables.MF[0][10] = null;
      }
      const data = buildFinance(tables, account, "fictional-finance-sheet-1234567890", new Date());
      data.sources = Object.keys(tables).map((sheet) => ({
        sheet,
        checkedAt: "2026-12-05T12:00:00Z",
      }));
      return route.fulfill({ json: { data } });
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
            subscriptions: [emptyQueue ? { ...plan, renewalDate: "2027-12-03" } : plan],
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
  return {
    remote,
    getFinanceCalls: () => financeCalls,
    setFailure: (status: number) => {
      financeFailure = status;
    },
    setIncomplete: () => {
      incomplete = true;
    },
    setBudgetLayoutChanged: () => {
      budgetLayoutChanged = true;
    },
    setCompleteHistory: () => {
      completeHistory = true;
    },
    setChangedStock: () => {
      changedStock = true;
    },
  };
}

async function capture(page: Page, info: TestInfo, name: string, locator: any) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await locator.screenshot({
      style:
        name === "undo" ? "" : ".workspace-header,.workspace-header *{visibility:hidden!important}",
      path: `${tmpdir()}/routino-planning-${name}-${info.project.name}.png`,
    });
}
test("Today queue opens original records, view presets save explicitly and collapsed cards persist safely", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const tasksBefore = JSON.stringify(remote.tasks);
  const queue = page.getByRole("region", { name: "Today queue", exact: true });
  await queue.locator("summary").click();
  await expect(
    queue.getByRole("button").filter({ hasText: "Prepare project outline" }),
  ).toHaveCount(1);
  await expect(queue).not.toContainText("Finished demo task");
  await expect(queue).not.toContainText("Other article");
  await expect(queue.getByRole("button").filter({ hasText: "Demo article" })).toBeVisible();
  await capture(page, info, "today", queue);
  await queue.getByRole("button").filter({ hasText: "Prepare project outline" }).click();
  await expect(page.getByRole("dialog", { name: "Task editor", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  expect(JSON.stringify(remote.tasks)).toBe(tasksBefore);
  await page.keyboard.press("Meta+k");
  await page.getByRole("button", { name: /Saved searches/ }).click();
  const searches = page.getByRole("region", { name: "Saved searches", exact: true });
  await searches.getByRole("button", { name: "Overdue tasks", exact: true }).click();
  await expect(
    page
      .getByRole("region", { name: "Global search results" })
      .getByText("Overdue demo task", { exact: true }),
  ).toBeVisible();
  expect(remote.workspacePreferences.some((r: any) => r.id === "saved-searches")).toBe(false);
  await searches.getByRole("button", { name: "Save current search", exact: true }).click();
  await expect
    .poll(
      () =>
        remote.workspacePreferences.find((r: any) => r.id === "saved-searches")?.entries[0]?.filters
          .datePreset,
    )
    .toBe("overdue");
  await capture(page, info, "saved-view", searches);
  await page.keyboard.press("Escape");
  await page.goto("/dashboard");
  await expect(page.getByRole("button", { name: "Customise Overview", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Customise Overview", exact: true }).click();
  const settings = page
    .getByRole("heading", { name: "Overview widgets", exact: true })
    .locator("..");
  await settings.getByRole("button", { name: "Collapse Today queue", exact: true }).click();
  await expect(queue).toBeHidden();
  await expect
    .poll(() => remote.workspacePreferences.find((r: any) => r.id === "overview")?.collapsed)
    .toContain("today-queue");
  await page.getByRole("button", { name: "Close customisation", exact: true }).click();
  await page.getByRole("button", { name: "Expand Today queue", exact: true }).click();
  await expect(queue).toBeVisible();
  expect(JSON.stringify(remote.tasks)).toBe(tasksBefore);
});
test("Weekly planning previews cancels confirms and reuses guarded task Undo", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const original = JSON.stringify(remote.tasks);
  await page.getByText("Weekly review", { exact: true }).click();
  const planning = page.getByRole("region", { name: "Weekly planning preview", exact: true });
  await planning.locator("summary").click();
  await expect(
    planning.getByText("Next week demo deadline · 2026-12-08", { exact: true }),
  ).toBeVisible();
  await planning.getByLabel("Carry forward Prepare project outline", { exact: true }).check();
  await planning.getByRole("button", { name: "Preview carry-forward (1)", exact: true }).click();
  await capture(page, info, "weekly", planning);
  await planning.getByRole("button", { name: "Cancel planning", exact: true }).click();
  expect(JSON.stringify(remote.tasks)).toBe(original);
  await planning.getByRole("button", { name: "Preview carry-forward (1)", exact: true }).click();
  await planning.getByRole("button", { name: "Confirm carry-forward", exact: true }).click();
  await expect
    .poll(() => remote.tasks.find((t: any) => t.id === task.id)?.dueDate)
    .toBe("2026-12-07");
  expect(remote.tasks.find((t: any) => t.id === "next-task").dueDate).toBe("2026-12-08");
  const undo = page.getByRole("button", { name: "Undo history", exact: true });
  if (!(await undo.isVisible()))
    await page.getByRole("button", { name: "Workspace tools", exact: true }).click();
  await undo.click();
  const history = page.getByRole("dialog", { name: "Recent Undo actions", exact: true });
  await history
    .getByRole("listitem")
    .filter({ hasText: "Weekly plan applied" })
    .getByRole("button", { name: "Undo", exact: true })
    .click();
  await expect
    .poll(() => remote.tasks.find((t: any) => t.id === task.id)?.dueDate)
    .toBe(task.dueDate);
  expect(remote.tasks.find((t: any) => t.id === "finished-task").checked).toBe(true);
});
test("Bulk reminder snooze appears in Undo history and preserves deadlines", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const original = JSON.stringify(remote.tasks);
  const trigger = page.getByRole("button", { name: /^Reminders ·/ });
  if (!(await trigger.isVisible()))
    await page.getByRole("button", { name: "Workspace tools", exact: true }).click();
  await trigger.click();
  const reminders = page.getByRole("dialog", { name: "Reminders inbox", exact: true });
  await reminders.getByLabel("Search reminders", { exact: true }).fill("project outline");
  await reminders.getByRole("button", { name: "Select visible reminders", exact: true }).click();
  await reminders.getByRole("button", { name: "Preview bulk snooze", exact: true }).click();
  await reminders.getByRole("button", { name: "Confirm bulk snooze", exact: true }).click();
  await expect
    .poll(
      () =>
        remote.workspacePreferences.find((r: any) => r.id === "reminder-snoozes")?.entries.length,
    )
    .toBe(1);
  await reminders.getByRole("button", { name: "Close", exact: true }).click();
  const undo = page.getByRole("button", { name: "Undo history", exact: true });
  if (!(await undo.isVisible()))
    await page.getByRole("button", { name: "Workspace tools", exact: true }).click();
  await undo.click();
  const history = page.getByRole("dialog", { name: "Recent Undo actions", exact: true });
  await capture(page, info, "undo", history);
  await history
    .getByRole("listitem")
    .filter({ hasText: "Bulk reminders snoozed" })
    .getByRole("button", { name: "Undo", exact: true })
    .click();
  await expect
    .poll(
      () =>
        remote.workspacePreferences.find((r: any) => r.id === "reminder-snoozes")?.entries.length,
    )
    .toBe(0);
  expect(JSON.stringify(remote.tasks)).toBe(original);
});

test("Today queue empty state stays compact and preserves loaded records", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "overview", true);
  const before = JSON.stringify({ tasks: remote.tasks, quickLinks: remote.quickLinks });
  const queue = page.getByRole("region", { name: "Today queue", exact: true });
  await queue.locator("summary").click();
  await expect(queue.getByText("Nothing due in loaded records", { exact: true })).toBeVisible();
  await expect(queue.locator("summary")).toContainText("0 due");
  await expect(queue.getByRole("button")).toHaveCount(0);
  await capture(page, info, "today-empty", queue);
  await queue.locator("summary").click();
  await expect(queue.getByText("Nothing due in loaded records", { exact: true })).toBeHidden();
  await queue.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(queue.getByText("Nothing due in loaded records", { exact: true })).toBeVisible();
  expect(JSON.stringify({ tasks: remote.tasks, quickLinks: remote.quickLinks })).toBe(before);
});
