import { tmpdir } from "node:os";
import { revealSavedTools } from "./helpers/saved-tools";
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
  if (
    process.env.ROUTINO_UPGRADE_PREVIEWS &&
    ["desktop", "iphone-15-safari"].includes(info.project.name)
  )
    await page.screenshot({ path: `${tmpdir()}/routino-upgrade-${name}-${info.project.name}.png` });
}
async function openFocus(page: Page) {
  await page.keyboard.press("f");
  return page.getByRole("dialog", { name: "Focus timer", exact: true });
}

test("workload project effort and opportunity stages are read-only", async ({ page }, info) => {
  const { remote } = await setup(page, "tasks");
  const before = JSON.stringify(remote);
  await page.getByText("Today’s workload", { exact: true }).click();
  const workload = page
    .getByText("Today’s workload", { exact: true })
    .locator("xpath=ancestor::details[1]");
  await expect(workload.locator("summary")).toContainText("60 min estimated");
  await expect(workload.getByText("Unfinished today", { exact: true }).locator("..")).toContainText(
    "1",
  );
  await expect(
    workload.getByText("Without estimates", { exact: true }).locator(".."),
  ).toContainText("0");
  await page.getByText("Project groups", { exact: true }).click();
  await expect(
    page.getByText(
      "60 min estimated unfinished · 25 min recorded focus · 0 open tasks without estimates",
      { exact: true },
    ),
  ).toBeVisible();
  await page.getByText("Opportunity stages", { exact: true }).click();
  await page.getByLabel("Follow-ups due today or overdue only", { exact: true }).check();
  await expect(
    page.getByRole("button", { name: /Prepare project outline.*Follow up/ }),
  ).toBeVisible();
  await capture(page, info, "daily-tools");
  await page.getByText("Project groups", { exact: true }).scrollIntoViewIfNeeded();
  await capture(page, info, "project-effort");
  expect(JSON.stringify(remote)).toBe(before);
  await page.getByRole("button", { name: /Prepare project outline.*Follow up/ }).click();
  await expect(page.locator("#task-row-demo-task")).toBeVisible();
});
test("focus history search date filters and CSV leave sessions unchanged", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote.focusRecords);
  const timer = await openFocus(page);
  await timer.getByText(/^Completed focus sessions ·/).click();
  await timer.getByLabel("Search focus history", { exact: true }).fill("project");
  await timer.getByLabel("Focus history from", { exact: true }).fill("2026-12-02");
  await timer.getByLabel("Focus history through", { exact: true }).fill("2026-12-02");
  await expect(timer.getByText("1 sessions · 25 recorded minutes", { exact: true })).toBeVisible();
  const download = page.waitForEvent("download");
  await timer.getByRole("button", { name: "Export filtered focus CSV", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("routino-focus-history.csv");
  await capture(page, info, "focus-search");
  expect(JSON.stringify(remote.focusRecords)).toBe(before);
});
test("archive notes keeps content and allows global open and unarchive", async ({ page }, info) => {
  const { remote } = await setup(page, "notes");
  await page.getByRole("heading", { name: note.title, exact: true }).click();
  await page.getByRole("button", { name: "Archive note", exact: true }).click();
  await expect.poll(() => remote.notes.find((n: any) => n.id === note.id).archived).toBe(true);
  expect(remote.notes.find((n: any) => n.id === note.id).content).toBe(note.content);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: note.title, exact: true })).toHaveCount(0);
  await page.getByLabel("Note archive filter", { exact: true }).selectOption("archived");
  await expect(page.getByRole("heading", { name: note.title, exact: true })).toBeVisible();
  await capture(page, info, "archive");
  await page.getByLabel("Note archive filter", { exact: true }).selectOption("active");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByLabel("Search workspace", { exact: true }).fill("Original project outline");
  await page
    .getByRole("button")
    .filter({ hasText: "Project notes" })
    .filter({ hasText: "note" })
    .click();
  await page.getByRole("button", { name: "Unarchive note", exact: true }).click();
  await expect.poll(() => remote.notes.find((n: any) => n.id === note.id).archived).toBe(false);
});
test("bulk saved reminder preview cancel confirm clear and Undo preserve hidden links", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "saved");
  await revealSavedTools(page);
  const before = JSON.stringify(remote.quickLinks);
  await page.getByLabel("Search saved links", { exact: true }).fill("Demo article");
  await page.getByLabel("Select Demo article", { exact: true }).check();
  await page.getByRole("button", { name: "Set selected reminders", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Bulk saved-link reminders", exact: true });
  await dialog.getByLabel("Bulk saved-link reminder date", { exact: true }).fill("2026-12-10");
  await dialog.getByRole("button", { name: "Review reminder changes", exact: true }).click();
  await capture(page, info, "bulk-reminders");
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await dialog.getByRole("button", { name: "Cancel reminders", exact: true }).click();
  await page.getByRole("button", { name: "Set selected reminders", exact: true }).click();
  await dialog.getByLabel("Bulk saved-link reminder date", { exact: true }).fill("2026-12-10");
  await dialog.getByRole("button", { name: "Review reminder changes", exact: true }).click();
  await dialog.getByRole("button", { name: "Confirm reminder changes", exact: true }).click();
  await expect.poll(() => remote.quickLinks[0].readingReminderDate).toBe("2026-12-10");
  expect(remote.quickLinks[1].readingReminderDate).toBeUndefined();
  expect(remote.quickLinks[0].readingStatus).toBe("unread");
  await page
    .getByRole("button", { name: "Undo", exact: true })
    .filter({ visible: true })
    .last()
    .click();
  await expect.poll(() => remote.quickLinks[0].readingReminderDate).toBeUndefined();
  await page.getByRole("button", { name: "Set selected reminders", exact: true }).click();
  await dialog.getByRole("button", { name: "Review reminder changes", exact: true }).click();
  await dialog.getByRole("button", { name: "Confirm reminder changes", exact: true }).click();
  await expect.poll(() => remote.quickLinks[0].readingReminderDate).toBeUndefined();
});
test("quiet hours defer delivery and private text hides names without changing tasks", async ({
  page,
}, info) => {
  await page.addInitScript((account) => {
    (window as any).demoNotifications = [];
    class DemoNotification {
      static permission = "granted";
      static requestPermission = async () => "granted";
      onclose: any;
      onclick: any;
      constructor(title: string, options: any) {
        (window as any).demoNotifications.push({ title, body: options.body });
      }
      close() {
        this.onclose?.();
      }
    }
    Object.defineProperty(window, "Notification", { value: DemoNotification, configurable: true });
    localStorage.setItem(`routino_browser_reminders:${account}`, "true");
    localStorage.setItem(
      `routino_reminder_privacy:${account}`,
      JSON.stringify({ quiet: true, start: "00:00", end: "00:00", privateText: true }),
    );
  }, account);
  const { remote } = await setup(page);
  // Reminders require both workspaces. Advancing the fake clock before the tracker
  // response arrives can fire its 20-second abort while that response is in flight.
  await expect
    .poll(() =>
      page.evaluate(
        (account) =>
          JSON.parse(localStorage.getItem(`routino_trackers_v2:${account}`) || "{}").revision,
        account,
      ),
    )
    .toBe(1);
  const before = JSON.stringify(remote.tasks);
  await page.clock.fastForward(20000);
  expect(await page.evaluate(() => (window as any).demoNotifications.length)).toBe(0);
  expect(
    await page.evaluate(
      (account) =>
        Object.keys(localStorage).filter((key) =>
          key.startsWith(`routino_browser_reminders:${account}:sent:`),
        ).length,
      account,
    ),
  ).toBe(0);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByLabel("Search workspace", { exact: true }).fill("preferences");
  await page.getByRole("button", { name: "Open Preferences & Settings", exact: true }).click();
  const preferences = page.getByRole("dialog", { name: "Preferences", exact: true });
  await preferences.getByText("Quiet hours & private notification text", { exact: true }).click();
  await preferences.getByLabel("Use quiet hours", { exact: true }).uncheck();
  await capture(page, info, "notification-privacy");
  await preferences.getByRole("button", { name: "Save notification privacy", exact: true }).click();
  await page.clock.fastForward(61000);
  await expect
    .poll(() => page.evaluate(() => (window as any).demoNotifications.length))
    .toBeGreaterThan(0);
  expect(await page.evaluate(() => (window as any).demoNotifications[0].body)).toBe(
    "Open Routino to review a reminder.",
  );
  expect(JSON.stringify(remote.tasks)).toBe(before);
});
test("reviewed saved links stay out of Quick Links and reopen without losing records", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  remote.quickLinks.push(
    {
      id: "done-link",
      title: "Completed demo article",
      url: "https://example.test/done",
      subtitle: "Preserved saved link",
      available: true,
      readLater: true,
      readingStatus: "read",
      pinned: true,
    },
    {
      id: "legacy-done",
      title: "Legacy completed article",
      url: "https://example.test/legacy",
      subtitle: "Preserved legacy",
      available: true,
      readLater: true,
    },
  );
  await page.evaluate(
    (account) =>
      localStorage.setItem(
        `routino_read_later:account:${account}`,
        JSON.stringify(["legacy-done"]),
      ),
    account,
  );
  await page.reload();
  const quick = page.locator('[data-overview-widget="links"]');
  await expect(quick).toBeVisible();
  await expect(
    quick.getByRole("textbox", { name: "Search Quick Links", exact: true }),
  ).toBeEnabled();
  await expect(quick.getByRole("link", { name: /Completed demo article/ })).toHaveCount(0);
  await expect(quick.getByRole("link", { name: /Legacy completed article/ })).toHaveCount(0);
  await expect(quick.getByRole("link", { name: /Demo article/ })).toHaveCount(0);
  const before = JSON.stringify(remote.quickLinks);
  await quick.scrollIntoViewIfNeeded();
  await capture(page, info, "quick-links-clean");
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
  await page.keyboard.press("7");
  await page.getByLabel("Search saved links", { exact: true }).fill("Completed demo article");
  await page
    .getByRole("button", { name: "Mark Completed demo article to review", exact: true })
    .click();
  await expect
    .poll(() => remote.quickLinks.find((l: any) => l.id === "done-link").readingStatus)
    .toBe("unread");
  await page.keyboard.press("1");
  await expect(quick.getByRole("link", { name: /Completed demo article/ })).toHaveCount(0);
  expect(remote.quickLinks.find((l: any) => l.id === "done-link").subtitle).toBe(
    "Preserved saved link",
  );
});
