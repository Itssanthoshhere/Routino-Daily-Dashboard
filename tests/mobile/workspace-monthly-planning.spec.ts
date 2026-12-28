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

test("document metadata search opens the authenticated preview without changing records", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByLabel("Search workspace", { exact: true }).fill("Example music invoice");
  const result = page
    .getByRole("button")
    .filter({ hasText: "Example music invoice.pdf" })
    .filter({ hasText: "document" });
  await expect(result).toBeVisible();
  await capture(page, info, "document-search");
  await result.click();
  const preview = page.getByRole("dialog", { name: "Search document preview", exact: true });
  await expect(preview).toBeVisible();
  await expect(
    preview.getByRole("link", { name: "Open original document", exact: true }),
  ).toHaveAttribute("href", /api\/subscription-documents\?path=subscription-documents/);
  expect(JSON.stringify(remote)).toBe(before);
});
test("month calendar selects loaded events and task due days without booking", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "calendar");
  const before = JSON.stringify(remote);
  await page.getByRole("button", { name: "Month", exact: true }).click();
  const calendar = page.getByRole("region", { name: "Monthly calendar", exact: true });
  await calendar.getByLabel("Calendar month", { exact: true }).fill("2026-12");
  await calendar
    .getByRole("button", { name: "2026-12-03: 1 events, 1 tasks due", exact: true })
    .click();
  await expect(
    calendar.getByRole("button", { name: "Example planning session", exact: true }),
  ).toBeVisible();
  await expect(
    calendar.getByText("Task due · Prepare project outline", { exact: true }),
  ).toBeVisible();
  await calendar.scrollIntoViewIfNeeded();
  await capture(page, info, "calendar");
  await calendar.getByRole("button", { name: "Next month", exact: true }).click();
  await expect(calendar.getByLabel("Calendar month", { exact: true })).toHaveValue("2027-01");
  expect(JSON.stringify(remote)).toBe(before);
});
test("project targets cancel save reload and clear without changing task deadlines", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "tasks");
  const before = JSON.stringify(remote.tasks);
  await page.getByText("Project groups", { exact: true }).click();
  await page.getByText("Project & milestone targets", { exact: true }).click();
  await page.getByRole("button", { name: "Edit targets", exact: true }).click();
  await page.getByLabel("Project target date", { exact: true }).fill("2026-12-20");
  await page.getByRole("button", { name: "Cancel targets", exact: true }).click();
  expect(remote.workspacePreferences.some((r: any) => r.id === "project-targets")).toBe(false);
  await page.getByRole("button", { name: "Edit targets", exact: true }).click();
  await page.getByLabel("Project target date", { exact: true }).fill("2026-12-20");
  await page.getByLabel("First draft target date", { exact: true }).fill("2026-12-10");
  await page.getByRole("button", { name: "Save targets", exact: true }).click();
  await expect
    .poll(
      () =>
        remote.workspacePreferences.find((r: any) => r.id === "project-targets")?.entries.length,
    )
    .toBe(2);
  expect(JSON.stringify(remote.tasks)).toBe(before);
  await capture(page, info, "project-targets");
  await page.reload();
  await page.getByText("Project groups", { exact: true }).click();
  await page.getByText("Project & milestone targets", { exact: true }).click();
  await expect(page.getByText("Project · 2026-12-20", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit targets", exact: true }).click();
  await page.getByLabel("First draft target date", { exact: true }).fill("");
  await page.getByRole("button", { name: "Save targets", exact: true }).click();
  await expect
    .poll(
      () =>
        remote.workspacePreferences.find((r: any) => r.id === "project-targets")?.entries.length,
    )
    .toBe(1);
});
test("collection move previews cancels confirms and filters selected visible records", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "saved");
  await revealSavedTools(page);
  const before = JSON.stringify(remote.quickLinks);
  await page.getByLabel("Search saved links", { exact: true }).fill("Demo article");
  await page.getByLabel("Select Demo article", { exact: true }).check();
  await page.getByText("Move selected to collection", { exact: true }).click();
  await page.getByLabel("Collection name", { exact: true }).fill("Learning");
  await page.getByRole("button", { name: "Preview collection move", exact: true }).click();
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await page.getByRole("button", { name: "Cancel collection move", exact: true }).click();
  await page.getByRole("button", { name: "Preview collection move", exact: true }).click();
  await capture(page, info, "collections");
  await page.getByRole("button", { name: "Confirm collection move", exact: true }).click();
  await expect.poll(() => remote.quickLinks[0].readingCollection).toBe("Learning");
  expect(remote.quickLinks[0].readingStatus).toBe("unread");
  expect(remote.quickLinks[1].readingCollection).toBeUndefined();
  await page.getByLabel("Search saved links", { exact: true }).fill("");
  await page.getByLabel("Saved link collection", { exact: true }).selectOption("named:Learning");
  await expect(
    page.getByRole("status").filter({ hasText: "1 of 2 saved links shown" }),
  ).toBeVisible();
  await page.reload();
  await revealSavedTools(page);
  await page.getByLabel("Saved link collection", { exact: true }).selectOption("named:Learning");
  await expect(page.getByText("Collection · Learning", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reset view", exact: true }).click();
  await expect(page.getByLabel("Saved link collection", { exact: true })).toHaveValue("all");
});
test("monthly review shows recorded activity and separate journals without writes", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote);
  const header = page
    .getByText("Monthly review", { exact: true })
    .locator("xpath=ancestor::summary[1]");
  await expect(header).toBeVisible();
  expect((await header.boundingBox())!.height).toBeLessThanOrEqual(110);
  const daily = await page.getByText("Daily review", { exact: true }).boundingBox();
  const weekly = await page.getByText("Weekly review", { exact: true }).boundingBox();
  const monthly = await page.getByText("Monthly review", { exact: true }).boundingBox();
  expect(daily!.y).toBeLessThan(weekly!.y);
  expect(weekly!.y).toBeLessThan(monthly!.y);
  expect(Math.abs(daily!.x - monthly!.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(weekly!.x - monthly!.x)).toBeLessThanOrEqual(1);
  await header.click();
  await page.getByLabel("Review month", { exact: true }).fill("2026-12");
  await expect(page.getByText("Recorded focus minutes", { exact: true })).toBeVisible();
  const spending = page.getByRole("region", { name: "Monthly journal spending", exact: true });
  await expect(spending).toContainText("2026 Demo journal");
  await expect(spending).toContainText("120.00");
  await page.getByLabel("Review month", { exact: true }).scrollIntoViewIfNeeded();
  await capture(page, info, "review");
  await page.getByLabel("Review month", { exact: true }).fill("2025-12");
  await expect(spending).toContainText("2025 Demo journal");
  expect(JSON.stringify(remote)).toBe(before);
});

test("calendar retains the familiar schedule first and day week controls", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "calendar");
  const before = JSON.stringify(remote);
  const heading = page.getByRole("heading", { name: "Calendar Schedule", exact: true });
  const coverage = page.locator("summary").filter({ hasText: /^Calendar coverage/ });
  await expect(heading).toBeVisible();
  await expect(page.getByRole("button", { name: "Selected Day", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^All 7 Days/ })).toBeVisible();
  expect((await coverage.boundingBox())!.y).toBeGreaterThan((await heading.boundingBox())!.y);
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await page.screenshot({
      path: `${tmpdir()}/routino-restored-calendar-${info.project.name}.png`,
    });
  expect(JSON.stringify(remote)).toBe(before);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
});

test("a remembered month view reopens in the familiar day layout", async ({ page }) => {
  await setup(page, "calendar");
  await page.getByRole("button", { name: "Month", exact: true }).click();
  await expect(page.getByRole("region", { name: "Monthly calendar", exact: true })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        (account) =>
          JSON.parse(localStorage.getItem(`routino_calendar_view:${account}`) || "{}").viewMode,
        account,
      ),
    )
    .toBe("month");
  await page.reload();
  await expect(
    page.locator(".workspace-header").getByRole("button", { name: "Leaving", exact: true }),
  ).toBeEnabled();
  await expect(page.getByRole("button", { name: "Selected Day", exact: true })).toHaveClass(
    /bg-forest/,
  );
  await expect(page.getByRole("region", { name: "Monthly calendar", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^All 7 Days/ })).toBeVisible();
});
