import { parseInvestmentJournal } from "../../lib/investmentJournal";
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
    workspacePreferences: [
      {
        id: "project-targets",
        entries: [{ project: "demo project", milestone: "First draft", date: "2026-12-12" }],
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
        expenses: [row, { ...row, id: "duplicate-demo" }],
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
          calendarCoverage: {
            source: "Google Calendar",
            start: "2026-11-01T00:00:00Z",
            end: "2027-01-01T00:00:00Z",
            checkedAt: "2026-12-03T06:30:00Z",
            complete: false,
          },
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
async function capture(page: Page, info: TestInfo, name: string) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
  if (
    process.env.ROUTINO_UPGRADE_PREVIEWS &&
    ["desktop", "iphone-15-safari"].includes(info.project.name)
  ) {
    const target =
      name === "calendar"
        ? page.getByRole("region", { name: "Monthly calendar", exact: true })
        : name === "project-targets"
          ? page.getByText("Project & milestone targets", { exact: true }).locator("..")
          : name === "collections"
            ? page.getByText("Move selected to collection", { exact: true }).locator("..")
            : name === "review"
              ? page
                  .getByText("Monthly review", { exact: true })
                  .locator("xpath=ancestor::details[1]")
              : null;
    if (target)
      await target.screenshot({
        style: ".workspace-header { visibility: hidden !important; }",
        path: `${tmpdir()}/routino-monthly-${name}-${info.project.name}.png`,
      });
    else
      await page.screenshot({
        path: `${tmpdir()}/routino-monthly-${name}-${info.project.name}.png`,
      });
  }
}
async function openFocus(page: Page) {
  await page.keyboard.press("f");
  return page.getByRole("dialog", { name: "Focus timer", exact: true });
}

async function preview(page: Page, info: TestInfo, name: string) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await page.screenshot({ path: `${tmpdir()}/routino-review-${name}-${info.project.name}.png` });
}
test("pending preview shows core record actions without protected note content", async ({
  page,
}, info) => {
  await setup(page);
  await page.route("**/api/user-data", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 503, json: { success: false, error: "Synthetic pending save" } })
      : route.fallback(),
  );
  await page.evaluate(
    (account) =>
      localStorage.setItem(
        `routino_workspace_pending:${account}`,
        JSON.stringify({
          tasks: [{ id: "pending-demo", title: "Prepare demo review" }],
          replaceTaskIds: ["pending-demo"],
          deletedTaskIds: ["demo-task"],
          notes: [
            {
              id: "private-demo",
              title: "Never expose this title",
              isEncrypted: true,
              content: "never expose this body",
            },
          ],
          collectionChanges: { notes: { replaceIds: ["private-demo"], deletedIds: [] } },
          expectedCoreRevision: 1,
        }),
      ),
    account,
  );
  const button = page.getByRole("button", { name: "Sync Center", exact: true });
  if (!(await button.isVisible()))
    await page.getByRole("button", { name: "Workspace tools", exact: true }).click();
  await button.click();
  await page.getByText(/^Pending change preview ·/).click();
  const panel = page.getByRole("dialog", { name: "Sync Center", exact: true });
  await expect(panel).toContainText("Prepare demo review");
  await expect(panel).toContainText("Protected note");
  await expect(panel).not.toContainText("Never expose this title");
  await expect(panel).not.toContainText("never expose this body");
  await preview(page, info, "pending");
});
test("project rename confirms linked targets and undo restores both", async ({ page }, info) => {
  const { remote } = await setup(page, "tasks");
  const original = JSON.stringify(remote.tasks),
    prefs = JSON.stringify(remote.workspacePreferences);
  await page.getByText("Project groups", { exact: true }).click();
  await page.getByText("Rename project safely", { exact: true }).click();
  await page.getByLabel("New name for demo project", { exact: true }).fill("Research project");
  await page.getByRole("button", { name: "Preview project rename", exact: true }).click();
  await expect(page.getByRole("region", { name: "Project rename preview" })).toContainText(
    "1 task · 1 target date",
  );
  expect(JSON.stringify(remote.tasks)).toBe(original);
  await preview(page, info, "rename");
  await page.getByRole("button", { name: "Confirm project rename", exact: true }).click();
  await expect.poll(() => remote.tasks[0].projectName).toBe("Research project");
  await expect
    .poll(
      () =>
        remote.workspacePreferences.find((r: any) => r.id === "project-targets").entries[0].project,
    )
    .toBe("research project");
  expect(remote.tasks[0].dueDate).toBe(task.dueDate);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => JSON.stringify(remote.tasks)).toBe(original);
  await expect.poll(() => JSON.stringify(remote.workspacePreferences)).toBe(prefs);
});
test("calendar coverage labels partial provider ranges without changing events", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "calendar");
  const before = JSON.stringify(remote);
  await page
    .getByRole("region", { name: "Calendar coverage", exact: true })
    .locator("summary")
    .click();
  await expect(page.getByText("Incomplete or failed", { exact: false })).toBeVisible();
  await expect(page.getByText(/Empty dates outside these ranges/)).toBeVisible();
  await preview(page, info, "coverage");
  expect(JSON.stringify(remote)).toBe(before);
});
test("duplicate expense candidates open the identified row without changing journals", async ({
  page,
}, info) => {
  const { getTrackerWrites } = await setup(page, "trackers&sub=expenses");
  await page.getByText("Possible duplicate expenses", { exact: true }).click();
  await expect(page.getByText(/Nothing is deleted or excluded from totals/)).toBeVisible();
  await preview(page, info, "duplicates");
  if (info.project.name === "desktop")
    await page
      .locator(".expense-review")
      .filter({ hasText: "Possible duplicate expenses" })
      .screenshot({
        style: "header,header *{visibility:hidden!important}",
        path: "/private/tmp/routino-expense-duplicates-redesign.png",
      });
  await page
    .getByRole("button", { name: /^Review 2026 Demo journal/ })
    .first()
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Transaction opened from global search" }),
  ).toBeVisible();
  expect(getTrackerWrites()).toBe(0);
});

test("investment journal renders real detail rows and source calculations without supporter funding", async ({
  page,
}, info) => {
  await setup(page, "trackers&sub=investments");
  const row = (...values: (string | number | null)[]) => ({
    c: values.map((v) => (v === null ? null : { v })),
  });
  const investments = parseInvestmentJournal([
    row("For Pre-School"),
    row("Yearly Expense: ₹100"),
    row("Total for 1 Year: ₹100 × 1 = ₹100"),
    row("2010-2011", "LKG", 100, 100),
    row("One-Time Deposit: ₹20"),
    row("Alumni Contribution: ₹5"),
    row("2020-2021", "1st year", 1000, null, 700, 100, 20, 820, 820),
    row("Updated Overall Summary"),
    row("Pre-School", 100),
    row("University (1st to 4th Year)", 900),
    row("Grand Total (School + University)", 1000),
  ]);
  await page.route("**/api/trackers/sync**", (route) =>
    route.fulfill({
      json: { success: true, data: { ...SEED_TRACKERS_DATA, isLive: true, investments } },
    }),
  );
  await page.reload();
  await expect(page.getByText("Investment journal · source notes", { exact: true })).toBeVisible();
  await expect(page.getByText(/University detail total ₹845 differs/)).toBeVisible();
  const calculations = page.getByRole("region", {
    name: "Calculations from the sheet",
    exact: true,
  });
  await calculations.getByText("For Pre-School", { exact: true }).click();
  await expect(
    calculations.getByText("Total for 1 Year: ₹100 × 1 = ₹100", { exact: true }),
  ).toBeVisible();
  await page.getByText("School year-by-year details · 1 years", { exact: true }).click();
  await expect(
    page.getByRole("table", { name: "Recorded school fees", exact: true }),
  ).toContainText("LKG");
  await expect(page.getByText("Family & Supporter Contributions", { exact: true })).toHaveCount(0);
  await expect(page.getByText("2020-2021", { exact: true })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
  if (info.project.name === "desktop")
    await calculations.screenshot({
      style: "header,header *{visibility:hidden!important}",
      path: "/private/tmp/routino-investment-calculations.png",
    });
});
