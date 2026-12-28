import { tmpdir } from "node:os";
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
  let trackerWrites = 0,
    exports = 0;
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
    if (url.pathname === "/api/calendar/away") {
      exports++;
      const b = req.postDataJSON(),
        r = remote.workspacePreferences.find((r: any) => r.id === b.id);
      return route.fulfill({
        json: {
          event: {
            id: "routino0123",
            summary: "Time away · Demo gym",
            htmlLink: "https://calendar.google.com/calendar/event?eid=demo",
            start: { dateTime: r.departureAt },
            end: { dateTime: r.returnedAt },
          },
          snapshot: b.snapshot,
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
  return { remote, getExports: () => exports };
}

test("manual outing persists, edits overnight and exports only after confirmation", async ({
  page,
}, info) => {
  const { remote, getExports } = await setup(page);
  const leaving = page.locator("header").getByRole("button", { name: "Leaving", exact: true });
  await expect(leaving).toBeEnabled();
  const before = JSON.stringify({
    tasks: remote.tasks,
    notes: remote.notes,
    quickLinks: remote.quickLinks,
  });
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await page
      .locator(".workspace-header")
      .screenshot({ path: `${tmpdir()}/routino-time-away-header-${info.project.name}.png` });
  await leaving.click();
  await expect
    .poll(() => remote.workspacePreferences.filter((r: any) => r.kind === "away-session").length)
    .toBe(1);
  const departure = remote.workspacePreferences.find(
    (r: any) => r.kind === "away-session",
  ).departureAt;
  await page.reload();
  await expect(
    page.locator("header").getByRole("button", { name: "I’m back", exact: true }),
  ).toBeEnabled();
  await page.clock.fastForward(90 * 60000);
  await page.locator("header").getByRole("button", { name: "I’m back", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Time away", exact: true });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Label (optional)").fill("Demo gym");
  await dialog.getByRole("button", { name: "Save outing", exact: true }).click();
  await expect(dialog).toContainText("1h 30m");
  expect(getExports()).toBe(0);
  await expect
    .poll(() => remote.workspacePreferences.find((r: any) => r.kind === "away-session").label)
    .toBe("Demo gym");
  expect(remote.workspacePreferences.find((r: any) => r.kind === "away-session").departureAt).toBe(
    departure,
  );
  await dialog.getByRole("button", { name: "Edit Demo gym", exact: true }).click();
  await dialog.getByLabel("Departure", { exact: true }).fill("2026-12-02T23:30:00");
  await dialog.getByLabel("Return", { exact: true }).fill("2026-12-02T22:00:00");
  await dialog.getByRole("button", { name: "Save outing", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Use past times");
  await dialog.getByLabel("Return", { exact: true }).fill("2026-12-03T01:15:00");
  await dialog.getByRole("button", { name: "Save outing", exact: true }).click();
  await expect(dialog).toContainText("1h 45m 0s");
  await dialog.getByRole("button", { name: "Add to calendar", exact: true }).click();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(getExports()).toBe(0);
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await page.screenshot({ path: `${tmpdir()}/routino-time-away-${info.project.name}.png` });
  await dialog.getByRole("button", { name: "Add to calendar", exact: true }).click();
  await dialog.getByRole("button", { name: "Confirm calendar export", exact: true }).click();
  await expect(
    dialog.getByRole("link", { name: "View calendar copy ↗", exact: true }),
  ).toBeVisible();
  expect(getExports()).toBe(1);
  await expect
    .poll(() => !!remote.workspacePreferences.find((r: any) => r.kind === "away-session").calendar)
    .toBe(true);
  await dialog.getByRole("button", { name: "Close time away", exact: true }).click();
  await page.goto("/dashboard?tab=time-audit");
  await expect(page.getByRole("button", { name: "Review outings", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Review outings", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Time away", exact: true })).toContainText(
    "Demo gym",
  );
  expect(
    JSON.stringify({ tasks: remote.tasks, notes: remote.notes, quickLinks: remote.quickLinks }),
  ).toBe(before);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
});

test("long outing history scrolls inside the redesigned dialog without changing records", async ({
  page,
}, info) => {
  const { remote, getExports } = await setup(page);
  remote.workspacePreferences = Array.from({ length: 12 }, (_, i) => ({
    id: `away:demo-${i}`,
    kind: "away-session",
    label: i === 0 ? "Evening walk" : "Coffee and errands " + i,
    departureAt: new Date(Date.parse("2026-12-02T10:00:00Z") - i * 86400000).toISOString(),
    returnedAt: new Date(Date.parse("2026-12-02T10:44:00Z") - i * 86400000).toISOString(),
  }));
  await page.reload();
  await expect(
    page.locator("header").getByRole("button", { name: "Leaving", exact: true }),
  ).toBeEnabled();
  const before = JSON.stringify(remote.workspacePreferences);
  await page.locator("header").getByRole("button", { name: "Time away", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Time away", exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Time away", exact: true })).toHaveCount(0);
  await expect(dialog.getByText("12 outings · Newest first")).toBeVisible();
  const body = dialog.locator(".overflow-y-auto");
  expect(await body.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await body.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect(dialog.getByRole("heading", { name: "Time away", exact: true })).toBeInViewport();
  await expect(dialog.locator("footer")).toBeInViewport();
  await dialog.getByRole("button", { name: "Edit Coffee and errands 11", exact: true }).click();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await body.evaluate((el) => (el.scrollTop = 0));
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await dialog.screenshot({
      path: `${tmpdir()}/routino-time-away-redesign-${info.project.name}.png`,
    });
  expect(JSON.stringify(remote.workspacePreferences)).toBe(before);
  expect(getExports()).toBe(0);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
});
