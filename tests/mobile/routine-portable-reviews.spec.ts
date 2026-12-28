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
    tasks: [
      task,
      ...["today", "older", "undated", "reopened", "skipped"].map((id, i) => ({
        ...task,
        id,
        title: `Completion ${id}`,
        checked: id !== "reopened",
        skipped: id === "skipped",
        activity:
          id === "undated"
            ? []
            : [
                {
                  action: "Completed",
                  at: Date.parse(
                    id === "older" ? "2026-12-02T08:00:00+05:30" : "2026-12-03T08:00:00+05:30",
                  ),
                },
              ],
      })),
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
        readingStatus: "unread",
        readingCollection: "Learning",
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
            purchases: [
              {
                sNo: 1,
                product: "Example Laptop",
                brand: "Example brand",
                model: "DemoBook",
                orderDate: "2026-12-01",
                deliveryDate: "2026-12-02",
                seller: "Demo store",
                price: 500,
                priceFormatted: "₹500",
                paymentMode: "Card",
                location: "Demo city",
                daysSinceDelivery: 1,
                timeSinceDelivery: "1 day",
              },
            ],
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
        path: `${tmpdir()}/routino-portable-${name}-${info.project.name}.png`,
      });
    else
      await page.screenshot({
        path: `${tmpdir()}/routino-portable-${name}-${info.project.name}.png`,
      });
  }
}
async function routine(page: Page) {
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByLabel("Search workspace", { exact: true }).fill("Daily Routine");
  await page
    .getByRole("button", { name: "Daily Routine: Morning Plan / Evening Wrap-up", exact: true })
    .click();
  return page.getByRole("dialog", { name: "Daily routine", exact: true });
}
test("evening reflection counts dated today completions rather than all checked tasks", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote.tasks);
  const dialog = await routine(page);
  await dialog.getByRole("button", { name: "Evening Reflection", exact: true }).click();
  const stat = dialog.getByText("Tasks completed today", { exact: true }).locator("..");
  await expect(stat).toContainText("1");
  await expect(dialog.getByText(/Undated legacy completions/)).toBeVisible();
  await capture(page, info, "evening", dialog);
  expect(JSON.stringify(remote.tasks)).toBe(before);
});
test("morning priority review skips existing matches and combines repeated draft titles", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote.tasks);
  const dialog = await routine(page);
  await dialog.getByRole("button", { name: "Morning Plan", exact: true }).click();
  await dialog.getByPlaceholder("Most critical task today...").fill("Prepare project outline");
  await dialog.getByPlaceholder("Second key priority...").fill("Try a demo recipe");
  await dialog.getByPlaceholder("Third essential accomplishment...").fill("Try a demo recipe");
  await dialog.getByRole("button", { name: "Review priorities", exact: true }).click();
  const review = dialog.getByRole("region", { name: "Morning priority review", exact: true });
  await expect(review.getByRole("listitem")).toHaveCount(2);
  await expect(
    dialog.getByLabel("Create another Prepare project outline", { exact: true }),
  ).not.toBeChecked();
  expect(JSON.stringify(remote.tasks)).toBe(before);
  await capture(page, info, "morning", dialog);
  await dialog.getByRole("button", { name: "Confirm priorities", exact: true }).click();
  await expect
    .poll(() => remote.tasks.filter((t: any) => t.title === "Try a demo recipe").length)
    .toBe(1);
  expect(remote.tasks.filter((t: any) => t.title === "Prepare project outline")).toHaveLength(1);
  expect(remote.tasks.find((t: any) => t.id === task.id)).toEqual(task);
});
test("weekly and monthly Markdown downloads preserve displayed totals and source distinctions", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote);
  await page.getByText("Weekly review", { exact: true }).click();
  let pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export weekly review Markdown", exact: true }).click();
  let content = await readFile((await (await pending).path())!, "utf8");
  expect(content).toContain("Recorded focus minutes: 25");
  expect(content).toContain("Dated completed tasks: 2");
  expect(content).toContain("Counting notes");
  await page.getByText("Weekly review", { exact: true }).click();
  await page.getByText("Monthly review", { exact: true }).click();
  await page.getByLabel("Review month", { exact: true }).fill("2026-12");
  pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export monthly review Markdown", exact: true }).click();
  content = await readFile((await (await pending).path())!, "utf8");
  expect(content).toContain("2026 Demo journal");
  expect(content).toContain("INR 120.00");
  expect(content).toContain("credits excluded");
  await capture(
    page,
    info,
    "reports",
    page.getByText("Monthly review", { exact: true }).locator("xpath=ancestor::details[1]"),
  );
  expect(JSON.stringify(remote)).toBe(before);
});
test("saved-link exports include the collection without changing records", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "saved");
  await revealSavedTools(page);
  const before = JSON.stringify(remote.quickLinks);
  await page.getByLabel("Select Demo article", { exact: true }).check();
  let pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export selected CSV", exact: true }).click();
  let content = await readFile((await (await pending).path())!, "utf8");
  expect(content).toContain('"Collection"');
  expect(content).toContain('"Learning"');
  pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export selected Markdown", exact: true }).click();
  content = await readFile((await (await pending).path())!, "utf8");
  expect(content).toContain("Collection: Learning");
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
});
test("global asset search opens the exact existing detail without writing records", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByLabel("Search workspace", { exact: true }).fill("DemoBook");
  const result = page
    .getByRole("button")
    .filter({ hasText: "Example Laptop · DemoBook" })
    .filter({ hasText: "asset" });
  await expect(result).toBeVisible();
  await capture(page, info, "asset-search");
  await result.click();
  await expect(page.getByRole("heading", { name: /Example Laptop/ }).first()).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get("asset")).toMatch(/^[a-f0-9]{64}$/);
  expect(JSON.stringify(remote)).toBe(before);
});
