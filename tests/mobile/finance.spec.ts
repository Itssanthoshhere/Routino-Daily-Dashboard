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

async function captureFinance(page: Page, info: TestInfo, name: string) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await (
      name === "holding-search"
        ? page.getByRole("region", { name: "Finance holding results" })
        : name === "refresh-changes"
          ? page.getByText(/Refresh changes ·/).locator("..")
          : name === "concentration"
            ? page.getByText("Largest holdings", { exact: true }).locator("..")
            : ["budget", "category-scenario", "privacy"].includes(name)
              ? page.getByRole("region", { name: "FIRE summary" })
              : name === "health"
                ? page.getByRole("region", { name: "Valuation health" })
                : ["history", "comparison", "allocation-history"].includes(name)
                  ? page.getByRole("region", { name: "Snapshot history" })
                  : page
    ).screenshot({
      style: ".workspace-header, .workspace-header * { visibility: hidden !important; }",
      path: `${tmpdir()}/routino-finance-${name}-${info.project.name}.png`,
    });
}
test("Finance navigation, separate portfolios and source links are read only", async ({
  page,
}, info) => {
  const { remote, getFinanceCalls } = await setup(page);
  const before = JSON.stringify({
    tasks: remote.tasks,
    notes: remote.notes,
    quickLinks: remote.quickLinks,
    workspacePreferences: remote.workspacePreferences,
  });
  expect(getFinanceCalls()).toBe(0);
  const menu = page.getByRole("button", { name: "Open menu", exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: "Finance", exact: true }).click();
  await expect(page).toHaveURL(/tab=finance/);
  const view = page.getByLabel("Finance workspace", { exact: true });
  await expect(view.getByRole("heading", { name: "My investments", exact: true })).toBeVisible();
  await expect(
    view.getByRole("heading", { name: "Mother’s investments", exact: true }),
  ).toBeVisible();
  await expect(view.getByText("₹200.00", { exact: true })).toBeVisible();
  await expect(view.getByText("₹60.00", { exact: true })).toBeVisible();
  await expect(view.getByText("₹260.00", { exact: true })).toHaveCount(0);
  const types = view.getByRole("region", { name: "My investment types" });
  await expect(types.getByRole("button", { name: /^Stocks/ })).toContainText("₹100.00");
  await expect(types.getByRole("button", { name: /^Mutual funds/ })).toContainText("₹100.00");
  await types.getByRole("button", { name: /^Stocks/ }).click();
  await expect(view.getByLabel("Holding type", { exact: true })).toHaveValue("Stocks");
  await expect(view.getByRole("article")).toHaveCount(1);
  await expect(view.getByRole("heading", { name: "Example stock", exact: true })).toBeVisible();
  await view.getByRole("button", { name: "Overview", exact: true }).click();
  await expect(view.getByRole("region", { name: "FIRE summary" })).toContainText("₹3,36,000.00");
  await expect(view.getByRole("region", { name: "FIRE summary" })).toContainText("28× annual");
  await captureFinance(page, info, "overview");
  await view.getByRole("button", { name: "Show combined value", exact: true }).click();
  await expect(view.getByText("₹260.00", { exact: false })).toBeVisible();
  await view.getByRole("button", { name: "My holdings", exact: true }).click();
  await view.getByRole("textbox", { name: "Search finance holdings", exact: true }).fill("stock");
  await expect(view.getByRole("article")).toHaveCount(1);
  await expect(view.getByRole("heading", { name: "Example stock", exact: true })).toBeVisible();
  await expect(
    view.getByRole("link", { name: "Open Example stock in spreadsheet", exact: true }),
  ).toHaveAttribute("href", /#gid=1944409347&range=A2:I2/);
  await view.getByRole("textbox", { name: "Search finance holdings", exact: true }).fill("");
  await view.getByLabel("Holding type", { exact: true }).selectOption("Mutual funds");
  await expect(view.getByRole("heading", { name: "Example fund", exact: true })).toBeVisible();
  await expect(view.getByRole("heading", { name: "Example stock", exact: true })).toHaveCount(0);
  await view.getByRole("button", { name: "Mother’s holdings", exact: true }).click();
  await expect(
    view.getByRole("heading", { name: "Example parent fund", exact: true }),
  ).toBeVisible();
  await captureFinance(page, info, "holdings");
  await view.getByRole("button", { name: "Allocation", exact: true }).click();
  await expect(view.getByText("Actual 20%", { exact: true })).toBeVisible();
  await captureFinance(page, info, "allocation");
  expect(
    JSON.stringify({
      tasks: remote.tasks,
      notes: remote.notes,
      quickLinks: remote.quickLinks,
      workspacePreferences: remote.workspacePreferences,
    }),
  ).toBe(before);
  expect(
    await page.evaluate(() =>
      Object.values(localStorage).join(" ").includes("Example parent fund"),
    ),
  ).toBe(false);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Meta+k");
  await page.getByRole("textbox", { name: "Search workspace", exact: true }).fill("finance");
  await expect(page.getByRole("button", { name: /Open Finance/ })).toBeVisible();
});
test("Finance retains the last snapshot after a failed refresh and clears it after access denial", async ({
  page,
}) => {
  const { setFailure, setIncomplete } = await setup(page, "finance");
  const view = page.getByLabel("Finance workspace", { exact: true });
  await expect(view.getByText("₹200.00", { exact: true })).toBeVisible();
  setFailure(503);
  await view.getByRole("button", { name: "Refresh Finance", exact: true }).click();
  await expect(view.getByRole("alert")).toContainText("Showing the last successful refresh");
  await expect(view.getByText("₹200.00", { exact: true })).toBeVisible();
  setFailure(0);
  setIncomplete();
  await view.getByRole("button", { name: "Refresh Finance", exact: true }).click();
  await expect(view.getByText("Incomplete", { exact: true })).toHaveCount(2);
  await expect(
    view
      .getByRole("region", { name: "My investment types" })
      .getByRole("button", { name: /^Mutual funds/ }),
  ).toContainText("Incomplete");
  await expect(
    view
      .getByRole("region", { name: "My investment types" })
      .getByRole("button", { name: /^Stocks/ }),
  ).toContainText("₹100.00");
  await expect(view.getByText(/Known subtotal ₹100.00/)).toBeVisible();
  await view.getByRole("button", { name: "My holdings", exact: true }).click();
  await expect(view.getByText(/Quote unavailable/)).toBeVisible();
  setFailure(403);
  await view.getByRole("button", { name: "Refresh Finance", exact: true }).click();
  await expect(view.getByRole("alert")).toContainText("not configured for this account");
  await expect(view.getByRole("heading", { name: "Example fund", exact: true })).toHaveCount(0);
  await expect(view.getByRole("link", { name: "Open spreadsheet" })).toHaveCount(0);
});

test("Finance budget scenarios, health, allocation gaps and dated snapshots stay read only", async ({
  page,
}, info) => {
  const { remote, getFinanceCalls, setIncomplete } = await setup(page, "finance");
  const before = JSON.stringify(remote);
  const view = page.getByLabel("Finance workspace", { exact: true });
  const fire = view.getByRole("region", { name: "FIRE summary" });
  await expect(fire).toBeVisible();
  await fire.getByText("Budget breakdown", { exact: true }).click();
  await expect(fire.locator("dt").filter({ hasText: "Demo housing" })).toBeVisible();
  await expect(
    fire.getByText("Categories match the recorded monthly total.", { exact: true }),
  ).toBeVisible();
  await fire.getByText("Try a FIRE scenario", { exact: true }).click();
  const calls = getFinanceCalls();
  await fire.getByLabel("Scenario monthly spending", { exact: true }).fill("2000");
  await fire.getByLabel("Scenario multiplier", { exact: true }).fill("30");
  await expect(fire.getByRole("status")).toContainText("₹7,20,000.00");
  expect(getFinanceCalls()).toBe(calls);
  await expect(fire.getByText("₹3,36,000.00", { exact: true })).toBeVisible();
  await fire.getByLabel("Scenario multiplier", { exact: true }).fill("0");
  await expect(fire.getByRole("status")).toContainText("Unavailable");
  await fire.getByRole("button", { name: "Reset to sheet values", exact: true }).click();
  await expect(fire.getByLabel("Scenario monthly spending", { exact: true })).toHaveValue("1000");
  await captureFinance(page, info, "budget");
  await view.getByRole("button", { name: "Health", exact: true }).click();
  await expect(view.getByText("3 of 3 holdings have usable values", { exact: true })).toBeVisible();
  setIncomplete();
  await view.getByRole("button", { name: "Refresh Finance", exact: true }).click();
  await expect(view.getByText("2 of 3 holdings have usable values", { exact: true })).toBeVisible();
  await expect(view.getByRole("link", { name: "Review source row", exact: true })).toHaveAttribute(
    "href",
    /#gid=1871855708&range=A2:I2/,
  );
  await captureFinance(page, info, "health");
  await view.getByRole("button", { name: "Allocation", exact: true }).click();
  await expect(view.getByText("On target", { exact: true })).toHaveCount(3);
  await view.getByRole("button", { name: "History", exact: true }).click();
  await expect(view.getByRole("status").filter({ hasText: "3 recorded entries" })).toBeVisible();
  await expect(
    view.getByRole("region", { name: "Snapshot history" }).getByRole("listitem").first(),
  ).toContainText("Historic demo stock");
  await view.getByLabel("Snapshot category", { exact: true }).selectOption("Equity");
  await expect(
    view.getByRole("region", { name: "Snapshot history" }).getByRole("listitem"),
  ).toHaveCount(2);
  await expect(
    view.getByRole("link", { name: "View recorded row", exact: true }).first(),
  ).toHaveAttribute("href", /#gid=1559675584&range=A4:D4/);
  await captureFinance(page, info, "history");
  expect(JSON.stringify(remote)).toBe(before);
});

test("Finance concentration comparisons category scenarios source health and amount hiding preserve data", async ({
  page,
}, info) => {
  const { remote, setFailure, setBudgetLayoutChanged } = await setup(page, "finance");
  const before = JSON.stringify(remote);
  const view = page.getByLabel("Finance workspace", { exact: true });
  await expect(view.getByText("₹200.00", { exact: true })).toBeVisible();
  await view.getByText("Largest holdings", { exact: true }).click();
  await expect(view.getByText("50% of portfolio", { exact: true })).toHaveCount(2);
  await view
    .getByLabel("Concentration portfolio", { exact: true })
    .selectOption("Mother’s portfolio");
  await expect(view.getByText("100% of portfolio", { exact: true })).toBeVisible();
  await captureFinance(page, info, "concentration");
  await view.getByText("Try a category budget scenario", { exact: true }).click();
  await view.getByLabel("Scenario category Demo housing", { exact: true }).fill("700");
  await expect(
    view.getByRole("status").filter({ hasText: "Category monthly total:" }),
  ).toContainText("₹1,100.00");
  await expect(
    view.getByRole("status").filter({ hasText: "Category monthly total:" }),
  ).toContainText("₹3,69,600.00");
  await captureFinance(page, info, "category-scenario");
  await expect(view.getByText("₹3,36,000.00", { exact: true })).toBeVisible();
  await view.getByRole("button", { name: "Hide amounts", exact: true }).click();
  await expect(view).not.toContainText("₹");
  await expect(view.getByLabel("Scenario category Demo housing", { exact: true })).toHaveValue(
    "Hidden",
  );
  await expect(view.getByLabel("Scenario category Demo housing", { exact: true })).toBeDisabled();
  await captureFinance(page, info, "privacy");
  await view.getByRole("button", { name: "Show amounts", exact: true }).click();
  await expect(view.getByLabel("Scenario category Demo housing", { exact: true })).toHaveValue(
    "700",
  );
  await view.getByRole("button", { name: "Reset category scenario", exact: true }).click();
  await expect(view.getByLabel("Scenario category Demo housing", { exact: true })).toHaveValue(
    "600",
  );
  await view.getByLabel("Scenario category Demo housing", { exact: true }).fill("700");
  setBudgetLayoutChanged();
  await view.getByRole("button", { name: "Refresh Finance", exact: true }).click();
  await expect(view.getByLabel("Scenario category Demo rent", { exact: true })).toHaveValue("600");
  await view.getByRole("button", { name: "History", exact: true }).click();
  await view.getByText("Compare recorded snapshots", { exact: true }).click();
  await view.getByLabel("Earlier snapshot", { exact: true }).selectOption("snapshot:2");
  await view.getByLabel("Later snapshot", { exact: true }).selectOption("snapshot:4");
  await expect(
    view.getByRole("status").filter({ hasText: "Recorded value difference:" }),
  ).toContainText("₹20.00");
  await captureFinance(page, info, "comparison");
  await view.getByRole("button", { name: "Hide amounts", exact: true }).click();
  await expect(view).not.toContainText("₹");
  await view.getByRole("button", { name: "Show amounts", exact: true }).click();
  await view.getByLabel("Later snapshot", { exact: true }).selectOption("snapshot:3");
  await expect(
    view.getByText(
      "Use the same item and category on two different known dates, with valid amounts and the earlier date first.",
      { exact: true },
    ),
  ).toBeVisible();
  await view.getByRole("button", { name: "Health", exact: true }).click();
  await view.getByText("Source health", { exact: true }).click();
  await expect(view.getByText(/Loaded ·/)).toHaveCount(7);
  await captureFinance(page, info, "health");
  setFailure(503);
  await view.getByRole("button", { name: "Refresh Finance", exact: true }).click();
  await expect(
    view.getByText(
      /The latest refresh failed; the entries below are from the previous successful read/,
    ),
  ).toBeVisible();
  await expect(view.getByText(/Loaded ·/)).toHaveCount(7);
  expect(JSON.stringify(remote)).toBe(before);
});

test("Finance global holding search refresh changes budget shares complete allocation dates and compact overview are read only", async ({
  page,
}, info) => {
  const { remote, setCompleteHistory, setChangedStock, setFailure } = await setup(page, "finance");
  const before = JSON.stringify(remote);
  const view = page.getByLabel("Finance workspace", { exact: true });
  await expect(view.getByText("₹200.00", { exact: true })).toBeVisible();
  await view.getByText("Budget breakdown", { exact: true }).click();
  await expect(view.getByText("60.0%", { exact: true })).toBeVisible();
  await expect(view.getByText("40.0%", { exact: true })).toBeVisible();
  await view.getByRole("button", { name: "Compact overview", exact: true }).click();
  await expect(view.getByRole("region", { name: "FIRE summary" })).toBeHidden();
  await expect(view.getByRole("heading", { name: "My investments", exact: true })).toBeVisible();
  await captureFinance(page, info, "compact");
  await view.getByRole("button", { name: "Expand overview", exact: true }).click();
  await expect(view.getByRole("region", { name: "FIRE summary" })).toBeVisible();
  await page.keyboard.press("Meta+k");
  await page.getByRole("textbox", { name: "Search workspace", exact: true }).fill("overview");
  await page.getByRole("button", { name: "Go to Overview", exact: true }).click();
  await page.keyboard.press("Meta+k");
  await page
    .getByRole("textbox", { name: "Search workspace", exact: true })
    .fill("DEMO:Example parent fund");
  const results = page.getByRole("region", { name: "Finance holding results" });
  await expect(results.getByRole("button")).toHaveCount(1);
  await expect(results).not.toContainText("₹");
  await captureFinance(page, info, "holding-search");
  await results.getByRole("button").click();
  await expect(view.getByRole("heading", { name: "Mother’s holdings", exact: true })).toBeVisible();
  await expect(view.locator('article[data-selected="true"]')).toContainText("Example parent fund");
  await view.getByRole("button", { name: "Overview", exact: true }).click();
  setChangedStock();
  await view.getByRole("button", { name: "Refresh Finance", exact: true }).click();
  await view.getByText(/Refresh changes ·/).click();
  await expect(
    view.getByText("My portfolio · Unit price · changed", { exact: true }),
  ).toBeVisible();
  await expect(view.getByText("₹10.00 → ₹11.00", { exact: true })).toBeVisible();
  await captureFinance(page, info, "refresh-changes");
  await view.getByRole("button", { name: "History", exact: true }).click();
  await view.getByText("Compare recorded allocation", { exact: true }).click();
  await expect(
    view.getByText("No complete same-date asset snapshot is available yet.", { exact: true }),
  ).toBeVisible();
  setCompleteHistory();
  await view.getByRole("button", { name: "Refresh Finance", exact: true }).click();
  await view.getByLabel("Earlier allocation date", { exact: true }).selectOption("2025-01-01");
  await view.getByLabel("Later allocation date", { exact: true }).selectOption("2025-02-01");
  await expect(
    view.getByText("20.0% → 40.0% · +20.0 percentage points", { exact: true }),
  ).toBeVisible();
  await captureFinance(page, info, "allocation-history");
  setFailure(403);
  await view.getByRole("button", { name: "Refresh Finance", exact: true }).click();
  await page.keyboard.press("Meta+k");
  await page
    .getByRole("textbox", { name: "Search workspace", exact: true })
    .fill("Example parent fund");
  await expect(page.getByRole("region", { name: "Finance holding results" })).toHaveCount(0);
  expect(JSON.stringify(remote)).toBe(before);
});
