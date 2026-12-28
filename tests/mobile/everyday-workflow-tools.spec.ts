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
  documents: [
    {
      id: "certificate-demo",
      name: "Example certificate.pdf",
      url: "https://example.test/certificate",
      uploadedAt: "2026-12-01T00:00:00Z",
    },
  ],
  dependsOn: ["prerequisite-demo"],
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
  startDate: "2026-10-05",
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
  // Only the calendar date is fixed; keep navigation and browser timers native.
  await page.clock.setFixedTime(new Date("2026-12-03T12:00:00+05:30"));
  const encrypted = await encryptPayload(JSON.stringify({ text: "Private demo body" }), "demo-pin");
  const remote: any = {
    tasks: [
      task,
      {
        ...task,
        id: "prerequisite-demo",
        title: "Prepare reading list",
        documents: [],
        dependsOn: [],
        dueDate: undefined,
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
    await page.screenshot({
      path: `${tmpdir()}/routino-everyday-${name}-${info.project.name}.png`,
    });
}
test("shared links open confirmed drafts and do not save on cancel", async ({ page }, info) => {
  const { remote } = await setup(page, "overview");
  const before = JSON.stringify(remote.quickLinks);
  const response = await page.request.post("/api/share-link", {
    form: {
      url: "https://www.instagram.com/reel/fictional-demo",
      title: "Demo idea",
      text: "Review this fictional example",
    },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(303);
  const destination = response.headers()["location"];
  expect(destination).toContain("#");
  await page.goto(destination);
  const dialog = page.getByRole("dialog", { name: "Save for later", exact: true });
  await expect(dialog.getByLabel("Link", { exact: true })).toHaveValue(
    "https://www.instagram.com/reel/fictional-demo",
  );
  await expect.poll(() => page.evaluate(() => location.hash)).toBe("");
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await preview(page, info, "share");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await page.goto(destination);
  await page
    .getByRole("dialog", { name: "Save for later", exact: true })
    .getByRole("button", { name: "Save for later", exact: true })
    .click();
  await expect
    .poll(() =>
      remote.quickLinks.some((l: any) => l.url === "https://www.instagram.com/reel/fictional-demo"),
    )
    .toBe(true);
  expect(
    remote.quickLinks.filter((l: any) => l.url === "https://www.instagram.com/reel/fictional-demo"),
  ).toHaveLength(1);
});
test("task dependency overview opens prerequisites without completing tasks", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "tasks");
  const before = JSON.stringify(remote.tasks);
  await page.getByText("Task dependencies", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Open prerequisite: Prepare reading list", exact: true }),
  ).toBeVisible();
  await preview(page, info, "dependencies");
  await page
    .getByRole("button", { name: "Open prerequisite: Prepare reading list", exact: true })
    .click();
  await expect(page.locator("#task-row-prerequisite-demo")).toBeVisible();
  await expect(page.locator("#task-row-prerequisite-demo")).toHaveClass(/ring/);
  expect(JSON.stringify(remote.tasks)).toBe(before);
});
test("payment evidence gap review does not create payments", async ({ page }, info) => {
  const { getTrackerWrites } = await setup(page, "trackers&sub=subscriptions");
  await page.getByText(/^Payment evidence gaps ·/).click();
  await expect(page.getByText(/2026-10-05 → 2026-11-05/)).toBeVisible();
  await expect(page.getByText(/Missing recorded evidence does not mean unpaid/)).toBeVisible();
  await preview(page, info, "payment-gaps");
  expect(getTrackerWrites()).toBe(0);
});
test("document expiry saves only its reference date and joins reminders", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "tasks");
  const due = remote.tasks[0].dueDate;
  await page
    .getByText(/^Attachments & reference links ·/)
    .first()
    .click();
  await page
    .getByText(/^Document expiry ·/)
    .first()
    .click();
  await page
    .getByLabel("Expiry date for Example certificate.pdf", { exact: true })
    .fill("2026-12-10");
  await page.getByRole("button", { name: "Save document expiry", exact: true }).click();
  await expect.poll(() => remote.tasks[0].documents[0].expiryDate).toBe("2026-12-10");
  expect(remote.tasks[0].dueDate).toBe(due);
  expect(remote.tasks[0].documents[0].url).toBe("https://example.test/certificate");
  await preview(page, info, "document-expiry");
  const reminders = page.getByRole("button", { name: /^Reminders ·/ });
  if (!(await reminders.isVisible()))
    await page.getByRole("button", { name: "Workspace tools", exact: true }).click();
  await reminders.click();
  await page.getByLabel("Reminder type", { exact: true }).selectOption("expiry");
  await expect(
    page.getByRole("button", { name: /Example certificate.pdf · Expiry/ }),
  ).toBeVisible();
});
test("Quick Link groups sync independently from saved items", async ({ page }, info) => {
  const { remote } = await setup(page);
  const saved = JSON.stringify(remote.quickLinks);
  remote.quickLinks.push({
    id: "shortcut-demo",
    title: "Work shortcut",
    url: "https://example.test/work",
    subtitle: "Demo shortcut",
    readLater: false,
    available: true,
    iconName: "link",
    shortcutGroup: "Work",
  });
  await page.reload();
  await page.getByLabel("Quick Link group", { exact: true }).selectOption("named:work");
  await expect(page.getByRole("link", { name: /Work shortcut/ })).toBeVisible();
  await page.getByRole("button", { name: "Manage", exact: true }).last().click();
  const manager = page.getByRole("dialog", { name: "Manage quick links", exact: true });
  await manager.getByRole("button", { name: "Edit", exact: true }).click();
  await manager.getByLabel("Shortcut group", { exact: true }).fill("Personal Places");
  await manager.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect
    .poll(() => remote.quickLinks.find((l: any) => l.id === "shortcut-demo").shortcutGroup)
    .toBe("Personal Places");
  await manager.getByRole("button", { name: "Close Quick Link manager", exact: true }).click();
  await page.getByLabel("Quick Link group", { exact: true }).selectOption("named:personal places");
  await preview(page, info, "groups");
  expect(JSON.stringify(remote.quickLinks.filter((l: any) => l.id !== "shortcut-demo"))).toBe(
    saved,
  );
  await page.reload();
  await page.getByLabel("Quick Link group", { exact: true }).selectOption("named:personal places");
  await expect(page.getByRole("link", { name: /Work shortcut/ })).toBeVisible();
});

test("same-document share navigation opens a draft through popstate", async ({ page }) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote.quickLinks);
  await page.evaluate(() => {
    history.pushState(
      history.state,
      "",
      "/dashboard?tab=overview#share=1&url=https%3A%2F%2Fexample.test%2Fshared&title=Shared%20demo",
    );
    window.dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
  });
  const dialog = page.getByRole("dialog", { name: "Save for later", exact: true });
  await expect(dialog.getByLabel("Link", { exact: true })).toHaveValue(
    "https://example.test/shared",
  );
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
});
