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
test("shortcut tiles and manager exclude saved links and shortcut removal preserves saved history", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const quick = page.locator('[data-overview-widget="links"]');
  await expect(quick.getByRole("link", { name: /GitHub shortcut/ })).toBeVisible();
  await expect(
    quick.getByRole("link", { name: /Example LinkedIn/ }).locator("[data-shortcut-icon=linkedin]"),
  ).toHaveCount(1);
  await expect(
    quick
      .getByRole("link", { name: /Example LinkedIn/ })
      .locator("[data-shortcut-icon=linkedin]")
      .locator(".."),
  ).toHaveClass(/text-\[#0a66c2\]/);
  await expect(quick.getByRole("link", { name: /Demo article/ })).toHaveCount(0);
  const savedBefore = JSON.stringify(remote.quickLinks.filter((l: any) => l.readLater === true));
  await capture(page, info, "quick-links", quick);
  await quick.getByRole("button", { name: "Manage", exact: true }).click();
  const manager = page.getByRole("dialog", { name: "Manage quick links", exact: true });
  await expect(manager.getByText("GitHub shortcut", { exact: true })).toBeVisible();
  await expect(manager.getByText("Demo article", { exact: true })).toHaveCount(0);
  await manager.getByRole("button", { name: "Remove GitHub shortcut", exact: true }).click();
  await manager.getByRole("button", { name: "Confirm remove", exact: true }).click();
  await expect
    .poll(() => remote.quickLinks.some((l: any) => l.id === "shortcut-github"))
    .toBe(false);
  expect(JSON.stringify(remote.quickLinks.filter((l: any) => l.readLater === true))).toBe(
    savedBefore,
  );
});
test("same URL can be saved separately and reviewed or deleted without changing shortcut", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "saved");
  await revealSavedTools(page);
  const shortcut = JSON.stringify(remote.quickLinks.find((l: any) => l.id === "shortcut-github"));
  await expect(page.getByRole("link", { name: "GitHub shortcut", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Save link", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Save for later", exact: true });
  await dialog.getByLabel("Link", { exact: true }).fill("https://github.com/example/demo");
  await dialog.getByLabel("Title (optional)", { exact: true }).fill("Review this repository");
  await dialog.getByRole("button", { name: "Save for later", exact: true }).click();
  await expect
    .poll(
      () =>
        remote.quickLinks.filter((l: any) => l.url === "https://github.com/example/demo").length,
    )
    .toBe(2);
  await page
    .getByRole("button", { name: "Mark Review this repository reviewed", exact: true })
    .click();
  await expect
    .poll(
      () => remote.quickLinks.find((l: any) => l.title === "Review this repository").readingStatus,
    )
    .toBe("read");
  expect(JSON.stringify(remote.quickLinks.find((l: any) => l.id === "shortcut-github"))).toBe(
    shortcut,
  );
  await capture(page, info, "saved");
  await revealSavedTools(page);
  await page.getByRole("button", { name: "Delete Review this repository", exact: true }).click();
  const confirm = page.getByRole("dialog", { name: /Delete saved link/ });
  await confirm.getByRole("button", { name: /Delete|Remove/ }).click();
  await expect
    .poll(() => remote.quickLinks.some((l: any) => l.title === "Review this repository"))
    .toBe(false);
  expect(JSON.stringify(remote.quickLinks.find((l: any) => l.id === "shortcut-github"))).toBe(
    shortcut,
  );
});
test("saved import duplicate checks ignore shortcut URLs and remain scoped to saved records", async ({
  page,
}) => {
  const { remote } = await setup(page, "saved");
  await revealSavedTools(page);
  await page.getByRole("button", { name: "Import links", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Import saved links", exact: true });
  await dialog
    .getByLabel("Pasted links", { exact: true })
    .fill("https://github.com/example/demo https://example.test/article");
  await dialog.getByRole("button", { name: "Preview import", exact: true }).click();
  await expect(dialog).toContainText("1 ready to save");
  await expect(dialog).toContainText("1 duplicates");
  await dialog.getByRole("button", { name: "Confirm import (1)", exact: true }).click();
  await expect
    .poll(
      () =>
        remote.quickLinks.filter((l: any) => l.url === "https://github.com/example/demo").length,
    )
    .toBe(2);
});
