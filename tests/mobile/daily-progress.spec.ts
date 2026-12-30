import { test, expect, type Page } from "@playwright/test";
import { mergeCollection } from "../../lib/collectionChanges";
test.use({ timezoneId: "Asia/Kolkata" });
async function setup(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-08T12:00:00+05:30"));
  const email = "daily-tools@example.test";
  let version = "v1",
    pages = 0,
    posts = 0,
    revision = 1,
    fullReads = 0,
    knownChecks = 0;
  const event = (id: string, title: string, date: string) => ({
    id,
    summary: title,
    source: "google",
    calendarId: "demo",
    start: { dateTime: date + "T10:00:00+05:30" },
    end: { dateTime: date + "T11:00:00+05:30" },
  });
  let events = [
    event("nov", "Typing previous month", "2026-11-03"),
    event("dec", "Typing this month", "2026-12-03"),
  ];
  let remote: any = {
    tasks: [],
    notes: [],
    habits: [
      {
        id: "typing",
        name: "Typing",
        icon: "brain",
        streak: 1,
        completedDates: ["2026-12-07", "2026-12-08"],
        typingSessions: [
          { id: "one", source: "edclub", date: "2026-12-07", wpm: 60, durationSeconds: 120 },
          { id: "two", source: "edclub", date: "2026-11-30", wpm: 40, durationSeconds: 60 },
        ],
      },
    ],
    quickLinks: [
      {
        id: "older",
        title: "An older saved article",
        subtitle: "Example",
        url: "https://example.test/older",
        iconName: "link",
        available: true,
        readLater: true,
        readingStatus: "unread",
        savedAt: Date.parse("2026-11-01"),
      },
      {
        id: "later",
        title: "A snoozed article",
        subtitle: "Example",
        url: "https://example.test/later",
        iconName: "link",
        available: true,
        readLater: true,
        readingStatus: "unread",
        savedAt: 1,
        readingReminderDate: "2026-12-10",
      },
    ],
    customEvents: [],
    focusRecords: [],
    taskTemplates: [],
    workspacePreferences: [],
    coreRevision: revision,
  };
  const coverage = () => ({
    complete: true,
    catalogComplete: true,
    count: events.length,
    earliest: events[0].start.dateTime,
    latest: events.at(-1)!.start.dateTime,
    sources: [
      {
        name: "Demo activity",
        calendar_id: "demo",
        complete: true,
        pages: 1,
        last_checked_at: null,
        error: false,
      },
    ],
  });
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/calendar/history") {
      const known =
        req.method() === "POST"
          ? req.postDataJSON().knownVersion
          : url.searchParams.get("knownVersion");
      if (req.method() === "POST") {
        posts++;
        expect(req.postDataJSON().action).toBe("continue");
      } else pages++;
      // Resume checks are POST-based because they may advance the archive.
      // Count both supported request forms; a known-version check is valid
      // regardless of whether the calendar history runner needed to work.
      if (known === version) knownChecks++;
      if (known !== version) fullReads++;
      if (known === version)
        return route.fulfill({ json: { unchanged: true, version, worked: false } });
      return route.fulfill({
        json: {
          events,
          enrolled: true,
          coverage: coverage(),
          nextCursor: null,
          version,
          worked: false,
        },
      });
    }
    if (url.pathname === "/api/user-data") {
      if (req.method() === "POST") {
        const body = req.postDataJSON();
        for (const key of ["quickLinks", "habits", "workspacePreferences"])
          if (body[key])
            remote[key] = body.collectionChanges?.[key]
              ? mergeCollection(remote[key], body[key], body.collectionChanges[key])
              : body[key];
        revision++;
        return route.fulfill({
          json: {
            success: true,
            revision,
            savedAt: new Date().toISOString(),
            dbStatus: { configured: true },
          },
        });
      }
      return route.fulfill({
        json: {
          authenticated: true,
          email,
          exists: true,
          data: { ...remote, coreRevision: revision },
        },
      });
    }
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: { connected: true, user: { email, name: "Demo" }, events: [], unread: [] },
      });
    if (url.pathname === "/api/tracker-workspace")
      return route.fulfill({
        json: {
          email,
          revision: 1,
          dbStatus: { configured: true },
          data: {
            subscriptions: [],
            airtel: { records: [], plan: null, deletedIds: [] },
            subscriptionJournalImported: true,
          },
        },
      });
    if (url.pathname.startsWith("/api/"))
      return route.fulfill({ status: 503, json: { error: "Mock unused service" } });
    return route.continue();
  });
  return {
    remote: () => remote,
    pages: () => pages,
    posts: () => posts,
    fullReads: () => fullReads,
    knownChecks: () => knownChecks,
    change: () => {
      version = "v2";
      events = [event("replacement", "Typing updated record", "2026-12-04")];
    },
  };
}
async function nav(page: Page, name: string) {
  const button = page.getByRole("button", { name, exact: true }).filter({ visible: true }).first();
  if (!(await button.isVisible())) {
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Workspace navigation" })
      .getByRole("button", { name, exact: true })
      .click();
  } else await button.click();
}

test("archive cache skips unchanged transfers and monthly insights open matching events", async ({
  page,
}, info) => {
  const mock = await setup(page);
  await page.goto("/dashboard?tab=time-audit");
  const panel = page.getByRole("region", { name: "Google Calendar history" });
  await expect(panel).toContainText("History backfill complete");
  await expect.poll(mock.posts).toBeGreaterThan(0);
  const firstFullReads = mock.fullReads();
  await page.getByText("Monthly activity insights", { exact: true }).click();
  await page.getByLabel("Activity insight month", { exact: true }).selectOption("2026-12");
  await page.getByRole("button", { name: /View Typing.*events for 2026-12/ }).click();
  const log = page.getByRole("region", { name: "Activity event log" });
  await expect(log).toContainText("Typing this month");
  await expect(log).not.toContainText("Typing previous month");
  if (info.project.name === "desktop")
    await page
      .locator("details")
      .filter({ has: page.getByText("Monthly activity insights", { exact: true }) })
      .screenshot({ path: "/private/tmp/routino-monthly-insights.png" });
  await nav(page, "Overview");
  await nav(page, "Time Audit");
  await expect(panel).toContainText("History backfill complete");
  await expect.poll(mock.knownChecks).toBeGreaterThan(0);
  await expect.poll(mock.posts).toBeGreaterThanOrEqual(2);
  expect(mock.fullReads()).toBe(firstFullReads);
  mock.change();
  await panel.getByRole("button", { name: "Resume / check changes", exact: true }).click();
  await page.getByRole("button", { name: "All Loaded", exact: true }).click();
  await expect(log).toContainText("Typing updated record");
  await expect(log).not.toContainText("Typing this month");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
});

test("weekly typing, daily saved actions and existing Overview order remain usable", async ({
  page,
}, info) => {
  const mock = await setup(page);
  await page.goto("/dashboard");
  const saved = page.getByRole("region", { name: "Saved for Later overview", exact: true });
  await expect(saved).toContainText("Rediscover today");
  await expect(saved).toContainText("An older saved article");
  if (info.project.name === "desktop")
    await saved.screenshot({ path: "/private/tmp/routino-saved-rediscovery.png" });
  await saved.getByRole("button", { name: "Open suggestion", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Saved for Later", level: 1, exact: true }),
  ).toBeVisible();
  await nav(page, "Overview");
  await saved.getByRole("button", { name: "Snooze until tomorrow", exact: true }).click();
  await expect
    .poll(() => mock.remote().quickLinks.find((row: any) => row.id === "older").readingReminderDate)
    .toBe("2026-12-09");
  await expect(
    saved.getByRole("button", { name: "Snooze until tomorrow", exact: true }),
  ).toHaveCount(0);
  await page.reload();
  await expect(
    saved.getByRole("button", { name: "Snooze until tomorrow", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Practice tools", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Typing practice tools" });
  await dialog.getByRole("button", { name: "Progress", exact: true }).click();
  await dialog.getByRole("button", { name: "Edclub 2", exact: true }).click();
  const week = dialog.getByRole("region", { name: "Typing weekly progress" });
  await expect(week).toContainText("2 habit check-in days");
  await expect(week).toContainText("+20.0");
  await expect(week).toContainText("2m");
  if (info.project.name === "desktop")
    await week.screenshot({ path: "/private/tmp/routino-typing-week.png" });
  await dialog.getByRole("button", { name: /Close/ }).click();
  await page.getByRole("button", { name: "Customise Overview", exact: true }).click();
  const settings = page
    .getByRole("heading", { name: "Overview widgets", exact: true })
    .locator("..");
  await settings.getByRole("checkbox", { name: "Quick links", exact: true }).uncheck();
  await expect(page.locator('[data-overview-widget="links"]')).toBeHidden();
  await settings.getByRole("button", { name: "Move Saved for Later up", exact: true }).click();
  await expect
    .poll(() =>
      mock
        .remote()
        .workspacePreferences.find((row: any) => row.id === "overview")
        ?.order.indexOf("reading"),
    )
    .toBeLessThan(12);
  await settings.getByRole("button", { name: "Reset Overview layout", exact: true }).click();
  await expect(page.locator('[data-overview-widget="links"]')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
});

test("reviewed daily suggestions use existing history and stay dismissed after reload", async ({
  page,
}) => {
  const mock = await setup(page);
  await page.goto("/dashboard");
  const card = page.getByRole("region", { name: "Saved for Later overview", exact: true });
  await card.getByRole("button", { name: "Mark suggestion reviewed", exact: true }).click();
  await expect
    .poll(() => mock.remote().quickLinks.find((row: any) => row.id === "older").readingStatus)
    .toBe("read");
  expect(
    mock
      .remote()
      .quickLinks.find((row: any) => row.id === "older")
      .readingHistory.at(-1).status,
  ).toBe("read");
  await page.reload();
  await expect(
    card.getByRole("button", { name: "Mark suggestion reviewed", exact: true }),
  ).toHaveCount(0);
  await expect(card).toContainText("future reminders");
});
