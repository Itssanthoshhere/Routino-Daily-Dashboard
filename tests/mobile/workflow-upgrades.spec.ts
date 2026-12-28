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
    quickLinks: [],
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

test("task estimate saves and explicitly sizes calendar suggestions", async ({ page }, info) => {
  const { remote } = await setup(page, "tasks");
  await page.getByRole("button", { name: `Edit ${task.title}`, exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Task editor", exact: true });
  await editor.getByLabel("Estimated effort (minutes, optional)", { exact: true }).fill("35");
  await editor.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect.poll(() => remote.tasks[0].estimatedMinutes).toBe(35);
  expect(remote.tasks[0].checked).toBe(false);
  expect(remote.tasks[0].dueDate).toBeUndefined();
  await expect(
    page.getByText("25 min recorded total · 35 min estimated", { exact: true }),
  ).toBeVisible();
  const timer = await openFocus(page);
  await timer.getByRole("button", { name: "Find focus time in Calendar", exact: true }).click();
  await timer.getByRole("button", { name: "Use task estimate · 35 min", exact: true }).click();
  await expect(timer.getByRole("combobox", { name: "Duration", exact: true })).toHaveValue("35");
  await capture(page, info, "task-estimate");
});

test("weekly focus goal persists without altering recorded sessions", async ({ page }, info) => {
  const { remote } = await setup(page);
  const sessions = JSON.stringify(remote.focusRecords.filter((r: any) => r.kind === "session"));
  const timer = await openFocus(page);
  await timer.getByText("Weekly focus goal", { exact: true }).click();
  await timer.getByLabel("Weekly focus goal minutes", { exact: true }).fill("150");
  await timer.getByRole("button", { name: "Save weekly goal", exact: true }).click();
  await expect
    .poll(() => remote.focusRecords.find((r: any) => r.kind === "preferences").weeklyGoalMinutes)
    .toBe(150);
  await timer.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByText("Weekly review", { exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Weekly focus goal progress", exact: true }),
  ).toContainText("25 / 150");
  expect(JSON.stringify(remote.focusRecords.filter((r: any) => r.kind === "session"))).toBe(
    sessions,
  );
  await capture(page, info, "weekly-goal");
});

test("ordinary note versions preview cancel and restore preserve the previous draft", async ({
  page,
}, info) => {
  const { remote } = await setup(page, "notes");
  await page.getByRole("heading", { name: note.title, exact: true }).click();
  await page.getByRole("button", { name: "Edit Note", exact: true }).click();
  const body = page.getByPlaceholder(
    "Note text, commands, or secrets (use **bold**, <u>underline</u>, or toolbar above)...",
    { exact: true },
  );
  await body.fill("Updated project outline.");
  await expect
    .poll(() => remote.notes.find((n: any) => n.id === note.id).content)
    .toBe("Updated project outline.");
  await page.getByText(/^Version history ·/).click();
  await page
    .getByRole("button", { name: /^Preview / })
    .first()
    .click();
  await expect(
    page.getByRole("region", { name: "Note version preview", exact: true }),
  ).toContainText("Original project outline.");
  await expect(
    page.getByRole("region", { name: "Note version comparison", exact: true }),
  ).toContainText("Updated project outline.");
  await expect(
    page.getByRole("region", { name: "Note version comparison", exact: true }),
  ).toContainText("Original project outline.");
  await page.getByRole("button", { name: "Cancel version preview", exact: true }).click();
  expect(remote.notes.find((n: any) => n.id === note.id).content).toBe("Updated project outline.");
  await page
    .getByRole("button", { name: /^Preview / })
    .first()
    .click();
  await capture(page, info, "note-history");
  await page.getByRole("button", { name: "Use this version in editor", exact: true }).click();
  await expect
    .poll(() => remote.notes.find((n: any) => n.id === note.id).content)
    .toBe("Original project outline.");
  expect(
    remote.notes
      .find((n: any) => n.id === note.id)
      .versions.some((v: any) => v.content === "Updated project outline."),
  ).toBe(true);
  expect(remote.notes.find((n: any) => n.id === "vault-demo").versions).toBeUndefined();
});

test("specific habit weekdays save without replacing completion history", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  await page
    .getByRole("button", { name: `Edit habit ${habit.name}`, exact: true })
    .first()
    .click();
  const editor = page.getByRole("dialog", { name: "Habit editor", exact: true });
  await editor.getByLabel("Habit target frequency", { exact: true }).selectOption("weekdays");
  await expect(
    editor.getByRole("group", { name: "Scheduled habit weekdays", exact: true }),
  ).toBeVisible();
  await capture(page, info, "habit-weekdays");
  await editor.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect.poll(() => remote.habits[0].target?.days).toEqual([1, 3, 5]);
  expect(remote.habits[0].scheduleHistory?.[0].from).toBe("2026-12-03");
  expect(remote.habits[0].scheduleHistory?.[0].target.frequency).toBe("weekdays");
  expect(remote.habits[0].completedDates).toEqual(habit.completedDates);
  await expect(page.getByText("Not scheduled today", { exact: true })).toBeVisible();
  await page.getByTitle("Toggle weekly habit consistency insights", { exact: true }).click();
  await page.getByText("Long-term habit trends", { exact: true }).click();
  await page.getByText(/^Schedule changes ·/).click();
  await expect(page.getByText(/2026-12-03 · weekdays/)).toBeVisible();
  await page.getByText(/^Schedule changes ·/).scrollIntoViewIfNeeded();
  await capture(page, info, "habit-schedule-history");
});

test("forecast scenarios compare without changing payment or plan records", async ({
  page,
}, info) => {
  const { remote, getTrackerWrites } = await setup(page, "trackers&sub=subscriptions");
  const before = JSON.stringify(remote);
  await expect(page.locator("#subscription-demo-plan")).toBeVisible();
  await page.getByRole("button", { name: "Spending forecast", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Recurring bill forecast", exact: true });
  await dialog.getByText("What-if scenario · temporary", { exact: true }).click();
  await dialog.getByLabel("Scenario for Example Music", { exact: true }).selectOption("exclude");
  await dialog.getByRole("button", { name: "Preview scenario", exact: true }).click();
  await expect(
    dialog.getByRole("region", { name: "Forecast scenario comparison", exact: true }),
  ).toContainText("scenario ₹0.00");
  await capture(page, info, "forecast");
  await dialog.getByRole("button", { name: "Reset scenario", exact: true }).click();
  await expect(
    dialog.getByRole("region", { name: "Forecast scenario comparison", exact: true }),
  ).toHaveCount(0);
  expect(getTrackerWrites()).toBe(0);
  expect(JSON.stringify(remote)).toBe(before);
});

test("health findings open the exact loaded source and reject a missing source", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  const before = JSON.stringify(remote);
  const tools = page.getByRole("button", { name: "Workspace tools", exact: true });
  const trigger = page.getByRole("button", { name: "Sync Center", exact: true });
  if (!(await trigger.isVisible())) await tools.click();
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Sync Center", exact: true });
  await dialog.getByRole("button", { name: "Check saved data", exact: true }).click();
  await dialog.getByRole("button", { name: "Open affected task", exact: true }).last().click();
  await expect(
    dialog.getByRole("status").filter({ hasText: "Source is missing or ambiguous" }),
  ).toBeVisible();
  await capture(page, info, "data-health");
  await dialog.getByRole("button", { name: "Open affected task", exact: true }).first().click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator("#task-row-" + task.id)).toBeVisible();
  expect(JSON.stringify(remote)).toBe(before);
});

test("vault version previews require unlock and never persist plaintext", async ({ page }) => {
  const { remote } = await setup(page, "notes");
  const previous = await encryptPayload(
    JSON.stringify({ text: "Earlier private demo body" }),
    "demo-pin",
  );
  remote.notes.find((n: any) => n.id === "vault-demo").versions = [
    { id: "vault-version", at: note.updatedAt, isEncrypted: true, content: previous },
  ];
  await page.reload();
  await expect(page.getByRole("button", { name: "Notes Locked", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Note version preview", exact: true })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Notes Locked", exact: true }).click();
  const unlock = page.getByRole("dialog", { name: "Unlock Private Notes", exact: true });
  await unlock.getByLabel("Master PIN", { exact: true }).fill("demo-pin");
  await unlock.getByRole("button", { name: "Unlock Notes", exact: true }).click();
  await expect(unlock).toBeHidden();
  await page.getByRole("heading", { name: "Private demo", exact: true }).click();
  await page.getByText(/^Version history ·/).click();
  await page
    .getByRole("button", { name: /^Preview / })
    .first()
    .click();
  await expect(
    page.getByRole("region", { name: "Note version preview", exact: true }),
  ).toContainText("Earlier private demo body");
  expect(await page.evaluate(() => Object.values(localStorage).join("\n"))).not.toContain(
    "Earlier private demo body",
  );
  await page.getByRole("button", { name: "Cancel version preview", exact: true }).click();
  await page.keyboard.press("Escape");
  await page.getByTitle("Lock notes immediately", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Notes Locked", exact: true })).toBeVisible();
  await expect(page.getByText("Earlier private demo body", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Note version preview", exact: true })).toHaveCount(
    0,
  );
  expect(await page.evaluate(() => Object.values(localStorage).join("\n"))).not.toContain(
    "Earlier private demo body",
  );
});

test("overview saved links stay compact and open full management without record changes", async ({
  page,
}, info) => {
  const { remote } = await setup(page);
  remote.quickLinks = Array.from({ length: 50 }, (_, i) => ({
    id: `saved-${i}`,
    title: `Saved item ${i}`,
    url: `https://example.test/article/${i}`,
    subtitle: "Fictional saved article",
    iconName: "link",
    available: true,
    readLater: true,
    readingStatus: i < 40 ? "unread" : "read",
    pinned: i === 0 || i === 49,
  }));
  await page.reload();
  const card = page.getByRole("region", { name: "Saved for Later overview", exact: true });
  await expect(card).toContainText("40 to review · 10 reviewed");
  await expect(card.getByRole("textbox")).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Import links", exact: true })).toHaveCount(0);
  await expect(card.getByRole("button", { name: /^Review Saved item/ })).toHaveCount(1);
  expect((await card.boundingBox())!.height).toBe(440);
  await expect(card.locator(".overview-card-scroll")).toHaveCSS("overflow-y", "auto");
  const before = JSON.stringify(remote.quickLinks);
  await card.scrollIntoViewIfNeeded();
  if (
    process.env.ROUTINO_UPGRADE_PREVIEWS &&
    ["desktop", "iphone-15-safari"].includes(info.project.name)
  )
    await card.screenshot({
      path: `${tmpdir()}/routino-upgrade-compact-saved-${info.project.name}.png`,
    });
  await card.getByRole("button", { name: "Save a link from Overview", exact: true }).click();
  const save = page.getByRole("dialog", { name: "Save for later", exact: true });
  await expect(save).toBeVisible();
  await save.getByRole("button", { name: "Cancel", exact: true }).click();
  await card.getByRole("button", { name: "Open Saved for Later", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Search saved links", exact: true }),
  ).toBeVisible();
  await revealSavedTools(page, { expandItems: false });
  await expect(page.getByRole("button", { name: "Import links", exact: true })).toBeVisible();
  await page.keyboard.press("1");
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Review Saved item 0", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Search saved links", exact: true })).toHaveValue(
    "Saved item 0",
  );
  expect(JSON.stringify(remote.quickLinks)).toBe(before);
});
