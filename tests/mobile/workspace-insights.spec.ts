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
async function setup(page: Page, tab = "overview") {
  await page.clock.install({ time: new Date("2026-12-03T12:00:00+05:30") });
  const encrypted = await encryptPayload(JSON.stringify({ text: "Private demo body" }), "demo-pin");
  const remote: any = {
    tasks: [
      task,
      {
        ...task,
        id: "late-task",
        dependsOn: ["missing-source"],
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
  let trackerData: any = {
      subscriptions: [plan],
      airtel: { plan: null, records: [], deletedIds: [] },
      subscriptionJournalImported: true,
    },
    trackerRevision = 1;
  let trackerWrites = 0,
    exports = 0,
    financeCalls = 0,
    financeFailure = 0,
    incomplete = false,
    budgetLayoutChanged = false,
    completeHistory = false,
    changedStock = false,
    googleFailure = false;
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
      if (req.method() === "PATCH") {
        trackerWrites++;
        trackerData = { ...trackerData, ...req.postDataJSON().patch };
        trackerRevision++;
      }
      return route.fulfill({
        json: {
          success: true,
          email: account,
          data: trackerData,
          revision: trackerRevision,
          savedAt: new Date().toISOString(),
        },
      });
    }
    if (url.pathname === "/api/dashboard" && googleFailure)
      return route.fulfill({
        status: 503,
        json: { connected: true, error: "Demo provider outage" },
      });
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: {
          connected: true,
          user: { name: "Demo", email: account },
          sourcesStatus: {
            gmail: "checked",
            calendarList: "checked",
            calendarsTotal: 1,
            calendarsChecked: 1,
            calendarsFailed: 0,
          },
          lastSyncedAt: "2026-12-03T06:30:00.000Z",
          calendarCoverage: {
            source: "Google Calendar",
            start: "2026-12-01T00:00:00.000Z",
            end: "2026-12-31T00:00:00.000Z",
            checkedAt: "2026-12-03T06:30:00.000Z",
            complete: true,
          },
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
    setGoogleFailure: () => {
      googleFailure = true;
    },
    getTrackerData: () => trackerData,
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
        name === "freshness"
          ? ""
          : ".workspace-header,.workspace-header *{visibility:hidden!important}",
      path: `${tmpdir()}/routino-insights-${name}-${info.project.name}.png`,
    });
}
test("Existing workload estimates and new project health explain loaded tasks without modifying them", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "tasks");
  const original = JSON.stringify(remote.tasks);
  await page.getByText("Today’s workload", { exact: true }).click();
  await expect(page.getByText("60 min", { exact: true }).first()).toBeVisible();
  await page.getByText("Project groups", { exact: true }).click();
  const health = page.getByRole("group", { name: "Project health", exact: true });
  await health.locator("summary").click();
  await expect(health.getByText(/1 blocked/)).toBeVisible();
  await expect(health.getByText("Next available actions", { exact: true })).toBeVisible();
  await capture(page, info, "projects", health);
  expect(JSON.stringify(remote.tasks)).toBe(original);
});
test("Saved review note saves separately and session completion preserves the note", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "saved");
  const tasksBefore = JSON.stringify(remote.tasks);
  const card = page
    .getByRole("article")
    .filter({ has: page.getByRole("link", { name: "Demo article", exact: false }) })
    .first();
  await card.getByText("Review note", { exact: true }).click();
  await card
    .getByLabel("Review note for Demo article", { exact: true })
    .fill("Demo insight from the article");
  await card.getByRole("button", { name: "Save review note", exact: true }).click();
  await expect
    .poll(() => remote.quickLinks.find((l: any) => l.id === "saved-a")?.readingReviewNote)
    .toBe("Demo insight from the article");
  expect(remote.quickLinks.find((l: any) => l.id === "saved-a").readingStatus).toBe("unread");
  await capture(page, info, "review-note", card);
  await page.getByRole("button", { name: "Start review session", exact: true }).click();
  await page.getByLabel("Session review note", { exact: true }).fill("A second demo insight");
  await page.getByRole("button", { name: "Complete", exact: true }).click();
  await expect
    .poll(() => remote.quickLinks.find((l: any) => l.id === "saved-a")?.readingStatus)
    .toBe("read");
  await expect
    .poll(() => remote.quickLinks.find((l: any) => l.id === "saved-a")?.readingReviewNote)
    .toBe("A second demo insight");
  expect(JSON.stringify(remote.tasks)).toBe(tasksBefore);
});
test("Subscription decision reasons append history and leave status and payments intact", async ({
  page,
}, info) => {
  const { remote, getTrackerData } = await setup(page, "trackers&sub=subscriptions");
  const originalPayments = JSON.stringify(getTrackerData().subscriptions[0].payments);
  const section = page.getByRole("region", {
    name: "Renewal decision for Example Music",
    exact: true,
  });
  await section
    .getByLabel("Decision reason for Example Music", { exact: true })
    .fill("Useful for my study sessions");
  await section.getByRole("button", { name: "Keep", exact: true }).click();
  await expect.poll(() => remote.workspacePreferences.length).toBe(0);
  await section.getByText(/Decision history \(/).click();
  await expect(
    section.locator("li p").filter({ hasText: "Useful for my study sessions" }),
  ).toBeVisible();
  await section
    .getByLabel("Decision reason for Example Music", { exact: true })
    .fill("Taking a break");
  await section.getByRole("button", { name: "Decide later", exact: true }).click();
  await expect(section.locator("li p").filter({ hasText: "Taking a break" })).toBeVisible();
  await expect(
    section.locator("li p").filter({ hasText: "Useful for my study sessions" }),
  ).toBeVisible();
  await expect.poll(() => getTrackerData().subscriptions[0].decisionHistory?.length).toBe(2);
  expect(getTrackerData().subscriptions[0].status).toBe("active");
  expect(JSON.stringify(getTrackerData().subscriptions[0].payments)).toBe(originalPayments);
  await capture(page, info, "decisions", section);
});
test("Data freshness reports observed loads separately from saving and leaves Finance unqueried", async ({
  page,
}, info) => {
  const { getFinanceCalls, setGoogleFailure } = await setup(page);
  const trigger = page.getByRole("button", { name: "Sync Center", exact: true });
  if (!(await trigger.isVisible()))
    await page.getByRole("button", { name: "Workspace tools", exact: true }).click();
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Sync Center", exact: true });
  await dialog.getByText("Data freshness", { exact: true }).click();
  await expect(dialog.getByText("Gmail", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Google Calendar", { exact: true })).toBeVisible();
  await expect(dialog.getByText(/loaded · Last successful load/).first()).toHaveCount(1);
  await expect(dialog.getByText("Finance", { exact: true }).locator("..")).toContainText(
    "Not observed this visit",
  );
  expect(getFinanceCalls()).toBe(0);
  await capture(page, info, "freshness", dialog);
  const gmailRow = dialog.getByText("Gmail", { exact: true }).locator("..");
  const loaded = await gmailRow.innerText();
  setGoogleFailure();
  // Let the source refresh gate's one-second cooldown elapse before testing a new focus read.
  await page.clock.runFor(1100);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(gmailRow).toContainText("failed");
  expect((await gmailRow.innerText()).split("Last successful load:")[1]).toBe(
    loaded.split("Last successful load:")[1],
  );
});
