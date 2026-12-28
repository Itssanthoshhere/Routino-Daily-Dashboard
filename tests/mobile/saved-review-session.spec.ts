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

test("five item review session keeps skips and completes only explicit items", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "saved");
  for (let n = 0; n < 5; n++)
    remote.quickLinks.push({
      ...remote.quickLinks[0],
      id: `extra-${n}`,
      title: `Extra link ${n}`,
      url: `https://example.test/${n}`,
      readLater: true,
      readingStatus: "unread",
    });
  await page.reload();
  const queue = page.getByRole("region", { name: "Saved link review queue", exact: true });
  await queue.getByRole("button", { name: "Start review session", exact: true }).click();
  await expect(queue.getByRole("status")).toContainText("0 of 5");
  const before = JSON.stringify(remote.quickLinks);
  await queue.getByRole("button", { name: "Keep for later", exact: true }).click();
  await queue.getByRole("button", { name: "Skip", exact: true }).click();
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await queue.getByRole("button", { name: "Complete", exact: true }).click();
  await expect
    .poll(() => remote.quickLinks.filter((l: any) => l.readingStatus === "read").length)
    .toBe(1);
  await queue.getByRole("button", { name: "Skip", exact: true }).click();
  await queue.scrollIntoViewIfNeeded();
  await capture(page, info, "session");
  await queue.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(queue.getByText("Session finished", { exact: true })).toBeVisible();
  await expect(queue).toContainText("1 completed · 1 kept for later · 3 skipped");
  await expect(queue.getByRole("status")).toContainText("5 of 5");
  await queue.getByRole("button", { name: "Close review session" }).click();
  await page.reload();
  await expect
    .poll(() => remote.quickLinks.filter((l: any) => l.readingStatus === "read").length)
    .toBe(1);
});
test("timed review ends without writing records and can restart", async ({ page }) => {
  const { remote } = await setup(page, "saved");
  const before = JSON.stringify(remote.quickLinks);
  const queue = page.getByRole("region", { name: "Saved link review queue", exact: true });
  await queue.getByLabel("Review session mode").selectOption("timed");
  await queue.getByRole("button", { name: "Start review session" }).click();
  await expect(queue).toContainText("10:00 left");
  await page.clock.fastForward(600001);
  await expect(queue.getByText("Time is up", { exact: true })).toBeVisible();
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await queue.getByRole("button", { name: "Close review session" }).click();
  await queue.getByRole("button", { name: "Start review session" }).click();
  await expect(queue).toContainText("10:00 left");
  await queue.getByRole("button", { name: "Close review session" }).click();
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
});

test("saved layout hides advanced tools and focuses the session without altering links", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "saved");
  const before = JSON.stringify(remote.quickLinks);
  await expect(page.getByRole("button", { name: "Import links", exact: true })).toBeHidden();
  await expect(page.getByLabel("Reading tag filter")).toBeHidden();
  await expect(page.getByRole("button", { name: "Export selected CSV" })).toBeHidden();
  await expect(page.getByLabel("Select Demo article", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: /^To review / }).click();
  await expect(page.getByRole("link", { name: "Demo article", exact: true })).toBeVisible();
  await page.getByText("Filters", { exact: true }).click();
  await expect(page.getByLabel("Reading tag filter")).toBeVisible();
  await page.getByText("Filters", { exact: true }).click();
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.getByLabel("Select Demo article", { exact: true }).check();
  await expect(page.getByRole("button", { name: "Export selected CSV" })).toBeEnabled();
  await page.getByRole("button", { name: "Done selecting" }).click();
  await page.getByRole("button", { name: "Start review session" }).click();
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.getByRole("button", { name: "Close review session" }).click();
  await expect(page.getByRole("article")).toHaveCount(2);
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await page.getByRole("button", { name: /^All /, exact: false }).first().click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await capture(page, info, "clean-layout");
});

test("save link survives a stale dialog close event and persists after confirmation", async ({
  page,
}) => {
  const { remote } = await setup(page, "saved");
  const before = JSON.stringify(remote.quickLinks);
  await page.getByRole("button", { name: "Save link", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Save for later", exact: true });
  await expect(dialog).toBeVisible();
  await dialog.dispatchEvent("close");
  await expect(dialog).toBeVisible();
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await dialog.getByLabel("Link", { exact: true }).fill("https://example.test/new-reviewed-source");
  await dialog.getByLabel("Title (optional)", { exact: true }).fill("New saved source");
  await dialog.getByRole("button", { name: "Save for later", exact: true }).click();
  await expect
    .poll(() => remote.quickLinks.some((link: any) => link.title === "New saved source"))
    .toBe(true);
  await page.reload();
  await expect(page.getByRole("link", { name: "New saved source", exact: true })).toBeVisible();
});
