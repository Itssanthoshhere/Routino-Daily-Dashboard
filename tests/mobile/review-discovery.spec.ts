import { expect, test, type Page } from "@playwright/test";
import { mergeCollection } from "../../lib/collectionChanges";
import { USER_GUIDE_URL } from "../../components/UserGuideLink";
test.use({ timezoneId: "Asia/Kolkata" });
async function setup(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-08T12:00:00+05:30"));
  const email = "review-tools@example.test";
  let revision = 1,
    partial = false,
    outlook = false;
  const event = (id: string, summary: string, start: string, end: string) => ({
    id,
    summary,
    source: "google",
    calendarId: "demo",
    calendarSummary: "Demo calendar",
    start: { dateTime: start },
    end: { dateTime: end },
  });
  const events = [
    event("a", "Typing period A", "2026-11-15T10:00:00+05:30", "2026-11-15T11:00:00+05:30"),
    event("b", "Typing period B", "2026-12-07T10:00:00+05:30", "2026-12-07T12:00:00+05:30"),
    event(
      "cross",
      "Typing across midnight",
      "2026-11-30T23:30:00+05:30",
      "2026-12-01T00:30:00+05:30",
    ),
  ];
  const days = Array.from({ length: 100 }, (_, i) =>
    new Date(Date.UTC(2026, 6, 1 + i)).toISOString().slice(0, 10),
  );
  const remote: any = {
    tasks: [],
    notes: [],
    habits: [
      {
        id: "typing",
        name: "Typing",
        icon: "brain",
        streak: 0,
        completedDates: days,
        typingSessions: [
          { id: "k1", source: "keybr", date: "2026-11-15", wpm: 45, durationSeconds: 120 },
          { id: "k2", source: "keybr", date: "2026-12-07", wpm: 56, durationSeconds: 120 },
          { id: "m1", source: "monkeytype", date: "2026-12-07", wpm: 120, durationSeconds: 30 },
        ],
      },
    ],
    quickLinks: [
      {
        id: "learning",
        title: "A saved learning link",
        subtitle: "Notes about learning",
        iconName: "link",
        available: true,
        url: "https://example.test/learning",
        readLater: true,
        readingStatus: "read",
        readingReviewNote: "Spaced repetition helps me retain the important ideas.",
      },
      {
        id: "plain",
        title: "A link without a takeaway",
        subtitle: "Another source",
        iconName: "link",
        available: true,
        url: "https://example.test/plain",
        readLater: true,
        readingStatus: "unread",
      },
    ],
    customEvents: [],
    workspacePreferences: [],
    focusRecords: [],
    taskTemplates: [],
  };
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/user-data") {
      if (req.method() === "POST") {
        const body = req.postDataJSON();
        for (const key of [
          "tasks",
          "habits",
          "quickLinks",
          "workspacePreferences",
          "notes",
          "customEvents",
        ])
          if (body[key])
            remote[key] = body.collectionChanges?.[key]
              ? mergeCollection(remote[key], body[key], body.collectionChanges[key])
              : body[key];
        return route.fulfill({
          json: {
            success: true,
            revision: ++revision,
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
        json: {
          connected: true,
          user: { email, name: "Demo" },
          events,
          unread: [],
          calendarCoverage: {
            source: "Google Calendar",
            start: "2026-11-01T00:00:00Z",
            end: "2027-01-01T00:00:00Z",
            checkedAt: "2026-12-08T06:30:00Z",
            complete: !partial,
          },
        },
      });
    if (url.pathname === "/api/outlook/data")
      return route.fulfill({
        json: {
          connected: outlook,
          events: [],
          unread: [],
          unreadCount: 0,
          user: { email: "outlook-demo@example.test" },
        },
      });
    if (url.pathname === "/api/calendar/history") {
      if (req.method() === "POST") expect(req.postDataJSON().action).toBe("continue");
      return route.fulfill({
        json: {
          worked: false,
          enrolled: true,
          events,
          nextCursor: null,
          coverage: {
            complete: true,
            catalogComplete: true,
            count: 3,
            earliest: events[0].start.dateTime,
            latest: events[1].start.dateTime,
            sources: [],
          },
        },
      });
    }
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
      return route.fulfill({ status: 503, json: { error: "Synthetic unused service" } });
    return route.continue();
  });
  return {
    remote,
    partial: () => {
      partial = true;
    },
    missingOutlook: () => {
      partial = false;
      outlook = true;
    },
  };
}
async function nav(page: Page, label: string) {
  const button = page
    .getByRole("button", { name: label, exact: true })
    .filter({ visible: true })
    .first();
  if (await button.isVisible()) await button.click();
  else {
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Workspace navigation" })
      .getByRole("button", { name: label, exact: true })
      .click();
  }
}

test("custom ranges compare clipped activity and keep the original records unchanged", async ({
  page,
}, info) => {
  const mock = await setup(page),
    before = JSON.stringify(mock.remote.customEvents);
  await page.goto("/dashboard?tab=time-audit");
  await expect(page.getByText("History backfill complete", { exact: false })).toBeVisible();
  await page.getByText("Custom ranges & comparisons", { exact: true }).click();
  const tools = page
    .locator("details")
    .filter({ has: page.getByText("Custom ranges & comparisons", { exact: true }) });
  await tools.getByLabel("Period A from", { exact: true }).fill("2026-12-07");
  await tools.getByLabel("Period A to", { exact: true }).fill("2026-12-07");
  await tools.getByRole("button", { name: "Apply custom range", exact: true }).click();
  const log = page.getByRole("region", { name: "Activity event log" });
  await expect(log).toContainText("Typing period B");
  await expect(log).not.toContainText("Typing period A");
  await tools.getByLabel("Period A to", { exact: true }).fill("2026-12-01");
  await tools.getByRole("button", { name: "Apply custom range", exact: true }).click();
  await expect(tools.getByRole("alert")).toContainText("From no later than To");
  await expect(log).toContainText("Typing period B");
  await tools.getByRole("button", { name: "Compare periods", exact: true }).click();
  await tools.getByLabel("Period A from", { exact: true }).fill("2026-11-01");
  await tools.getByLabel("Period A to", { exact: true }).fill("2026-11-30");
  await tools.getByLabel("Period B from", { exact: true }).fill("2026-12-01");
  await tools.getByLabel("Period B to", { exact: true }).fill("2026-12-08");
  await tools.getByRole("button", { name: "Compare selected periods", exact: true }).click();
  const compare = page.getByRole("region", { name: "Time Audit period comparison" });
  await expect(compare).toContainText("1h 30m");
  await expect(compare).toContainText("2h 30m");
  await expect(compare).toContainText("different lengths");
  await compare.getByRole("button", { name: "View period A events", exact: true }).click();
  await expect(log).toContainText("Typing across midnight");
  await expect(log).not.toContainText("Typing period B");
  expect(JSON.stringify(mock.remote.customEvents)).toBe(before);
  if (info.project.name === "desktop")
    await tools.screenshot({ path: "/private/tmp/routino-period-comparison.png" });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
});

test("milestones and searchable takeaways stay read-only and the sidebar opens the guide", async ({
  page,
}, info) => {
  const mock = await setup(page),
    before = JSON.stringify({ habits: mock.remote.habits, links: mock.remote.quickLinks });
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Practice tools", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Typing practice tools" });
  await dialog.getByRole("button", { name: "Progress", exact: true }).click();
  await dialog.getByText("Recorded milestones", { exact: true }).click();
  const milestones = dialog.getByRole("region", { name: "Typing milestones" });
  await expect(milestones).toContainText("100 unique days");
  await expect(milestones).toContainText("56.0 WPM");
  await expect(milestones.getByRole("list", { name: "Earned practice milestones" })).toContainText(
    "100 days",
  );
  await dialog.getByRole("button", { name: "Monkeytype 1", exact: true }).click();
  await expect(milestones).toContainText("120.0 WPM");
  await expect(milestones).toContainText("Personal best · Monkeytype");
  if (info.project.name === "desktop")
    await milestones.screenshot({ path: "/private/tmp/routino-milestones.png" });
  await dialog.getByRole("button", { name: "Close practice tools", exact: true }).click();
  await nav(page, "Saved for Later");
  await page.getByRole("button", { name: /^Takeaways ·/ }).click();
  await page.getByLabel("Search saved links", { exact: true }).fill("Spaced repetition");
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.locator("article")).toContainText("Your takeaway");
  await expect(page.locator("article")).toContainText("Spaced repetition");
  if (info.project.name === "desktop")
    await page.locator("article").screenshot({ path: "/private/tmp/routino-takeaways.png" });
  const guide = page
    .getByRole("link", { name: /Help & User Guide/ })
    .filter({ visible: true })
    .first();
  if (!(await guide.isVisible()))
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
  const link = page
    .getByRole("link", { name: /Help & User Guide/ })
    .filter({ visible: true })
    .first();
  await expect(link).toHaveAttribute("href", USER_GUIDE_URL);
  await expect(link).toHaveAttribute("target", "_blank");
  await page
    .context()
    .route(USER_GUIDE_URL, (route) =>
      route.fulfill({ contentType: "text/html", body: "<h1>Fictional User Guide receiver</h1>" }),
    );
  const pending = page.waitForEvent("popup");
  await link.click();
  const popup = await pending;
  await popup.waitForLoadState();
  expect(popup.url()).toBe(USER_GUIDE_URL);
  await popup.close();
  expect(JSON.stringify({ habits: mock.remote.habits, links: mock.remote.quickLinks })).toBe(
    before,
  );
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
});

test("calendar coverage distinguishes checked, partial and missing-provider dates", async ({
  page,
}, info) => {
  const mock = await setup(page);
  await page.goto("/dashboard?tab=calendar");
  let hint = page.getByRole("status", { name: "Visible calendar coverage" });
  await expect(hint).toContainText("Loaded calendar range");
  await expect(
    page.getByText("No loaded events in this checked day", { exact: true }),
  ).toBeVisible();
  const coverage = page.getByRole("region", { name: "Calendar coverage", exact: true });
  await coverage.locator("summary").click();
  await expect(coverage.getByText("Range fetched", { exact: true })).toBeVisible();
  await expect(coverage.getByText("Loaded window", { exact: true })).toBeVisible();
  if (info.project.name === "desktop")
    await coverage.screenshot({ path: "/private/tmp/routino-coverage-redesign.png" });
  await coverage.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(coverage.getByText("Loaded window", { exact: true })).toBeHidden();
  mock.partial();
  await page.reload();
  await expect(hint).toContainText("Partial calendar coverage");
  await expect(page.getByText("No events loaded for this day", { exact: true })).toBeVisible();
  mock.missingOutlook();
  await page.reload();
  await expect(hint).toContainText("Outlook Calendar: not loaded");
  await expect(hint).toContainText("Partial calendar coverage");
  if (info.project.name === "desktop")
    await hint.screenshot({ path: "/private/tmp/routino-calendar-coverage.png" });
  await page.getByRole("button", { name: "Month", exact: true }).click();
  const month = page.getByRole("region", { name: "Monthly calendar", exact: true });
  await month.getByLabel("Calendar month", { exact: true }).fill("2027-02");
  const cell = month.getByRole("button", {
    name: "2027-02-08: 0 events, 0 tasks due",
    exact: true,
  });
  await expect(cell).toHaveAttribute("aria-description", /unknown coverage/);
  await expect(cell).toContainText("?");
  await cell.click();
  await expect(month.getByRole("status", { name: "Visible calendar coverage" })).toContainText(
    "Calendar coverage not loaded",
  );
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
});
