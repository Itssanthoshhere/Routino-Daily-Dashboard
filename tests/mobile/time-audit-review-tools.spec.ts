import { expect, test, type Page } from "@playwright/test";
import { auditEventKey } from "../../lib/timeAuditTools";
import type { DashboardEvent } from "../../types/dashboard";
import { DEFAULT_TIME_AUDIT_CATEGORIES } from "../../lib/timeAudit";
import { mergeCollection } from "../../lib/collectionChanges";
test.use({ timezoneId: "Asia/Kolkata" });
async function setupAudit(page: Page, restored = false) {
  await page.clock.setFixedTime(new Date("2026-12-09T12:00:00+05:30"));
  const email = "audit-tools@example.test";
  const events: DashboardEvent[] = [
    {
      id: "unknown",
      summary: "Deep planning",
      source: "google",
      calendarId: "primary",
      start: { dateTime: "2026-12-08T10:00:00+05:30" },
      end: { dateTime: "2026-12-08T11:00:00+05:30" },
    },
    {
      id: "meal",
      summary: "Chicken discussion",
      source: "google",
      calendarId: "primary",
      start: { dateTime: "2026-12-08T12:00:00+05:30" },
      end: { dateTime: "2026-12-08T13:00:00+05:30" },
    },
  ];
  events.push({
    id: "prior",
    summary: "Project review",
    source: "google",
    calendarId: "primary",
    start: { dateTime: "2026-12-01T10:00:00+05:30" },
    end: { dateTime: "2026-12-01T11:00:00+05:30" },
  });
  const original = JSON.stringify(events);
  let calendarWrites = 0,
    revision = 1;
  const remote: any = {
    tasks: [],
    notes: [],
    habits: [],
    customEvents: [],
    quickLinks: [],
    workspacePreferences: [
      {
        id: "time-audit",
        categories: structuredClone(
          DEFAULT_TIME_AUDIT_CATEGORIES.filter(
            (c) => !["josh_talks", "projects", "instaa"].includes(c.id),
          ),
        ),
      },
    ],
    coreRevision: revision,
  };
  // The reusable-rule/view scenario starts from an independently restored account.
  // Correction/goal creation and rule-impact persistence are exercised in the first test.
  if (restored) {
    remote.workspacePreferences[0].categories = structuredClone(DEFAULT_TIME_AUDIT_CATEGORIES).map(
      (category) =>
        category.id === "study_work"
          ? { ...category, keys: [...category.keys, "discussion"] }
          : category,
    );
    remote.workspacePreferences.push({
      id: "time-audit-tools",
      corrections: [{ eventKey: auditEventKey(events[0]), categoryId: "study_work" }],
      goals: [{ categoryId: "study_work", minutes: 120, kind: "minimum" }],
    });
  }
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/user-data") {
      if (req.method() === "POST") {
        const body = req.postDataJSON();
        if (body.workspacePreferences)
          remote.workspacePreferences = body.collectionChanges?.workspacePreferences
            ? mergeCollection(
                remote.workspacePreferences,
                body.workspacePreferences,
                body.collectionChanges.workspacePreferences,
              )
            : body.workspacePreferences;
        remote.coreRevision = ++revision;
        return route.fulfill({
          json: {
            success: true,
            revision,
            dbStatus: { configured: true },
            savedAt: new Date().toISOString(),
          },
        });
      }
      return route.fulfill({
        json: {
          authenticated: true,
          email,
          exists: true,
          dbStatus: { configured: true },
          data: remote,
        },
      });
    }
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: { connected: true, user: { email, name: "Demo" }, events, unread: [] },
      });
    if (url.pathname === "/api/tracker-workspace")
      return route.fulfill({
        json: {
          email,
          revision: 1,
          data: {
            subscriptions: [],
            airtel: { records: [], plan: null, deletedIds: [] },
            subscriptionJournalImported: true,
          },
        },
      });
    if (url.pathname === "/api/calendar/history") {
      if (req.method() !== "GET") calendarWrites++;
      return route.fulfill({ json: { enrolled: false, events: [], coverage: null } });
    }
    if (url.pathname.startsWith("/api/")) {
      if (!["GET", "HEAD"].includes(req.method()) && /calendar|events|schedule/.test(url.pathname))
        calendarWrites++;
      return route.fulfill({ status: 503, json: { error: "Synthetic unused service" } });
    }
    return route.continue();
  });
  const tools = () => remote.workspacePreferences.find((p: any) => p.id === "time-audit-tools");
  await page.goto("/dashboard?tab=time-audit");
  const panel = page.getByRole("region", { name: "Time Audit review tools", exact: true });
  return { events, original, remote, tools, panel, getCalendarWrites: () => calendarWrites };
}

test("audit review corrections targets and rule impact persist without editing calendars", async ({
  page,
}, info) => {
  const { events, original, remote, tools, panel, getCalendarWrites } = await setupAudit(page);
  await panel.getByText("Uncategorised review · 1 event", { exact: true }).click();
  await panel.getByText("Explain match", { exact: true }).first().click();
  await expect(panel.getByText(/No keyword matched.*fallback category/)).toBeVisible();
  await panel
    .getByRole("button", { name: "Correct category for Deep planning", exact: true })
    .click();
  await panel.getByLabel("Category for this event", { exact: true }).selectOption("study_work");
  await panel.getByRole("button", { name: "Save one-event correction", exact: true }).click();
  await expect.poll(() => tools()?.corrections.length).toBe(1);
  await panel.getByRole("button", { name: "Review all events", exact: true }).click();
  await panel
    .getByRole("button", { name: "Correct category for Chicken discussion", exact: true })
    .click();
  await panel.getByLabel("Category for this event", { exact: true }).selectOption("study_work");
  await panel.getByRole("button", { name: "Save one-event correction", exact: true }).click();
  await expect.poll(() => tools()?.corrections.length).toBe(2);
  await panel
    .getByRole("button", { name: "Correct category for Chicken discussion", exact: true })
    .click();
  await panel.getByRole("button", { name: "Use rules again", exact: true }).click();
  await expect.poll(() => tools()?.corrections.length).toBe(1);
  await expect.poll(() => tools()?.history?.length).toBe(3);
  await panel.getByText("Correction history · 3", { exact: true }).click();
  const history = panel.getByText("Correction history · 3", { exact: true }).locator("..");
  await history.locator("button:enabled").first().click();
  await expect.poll(() => tools()?.corrections.length).toBe(2);
  await expect.poll(() => tools()?.history?.length).toBe(4);
  await panel
    .getByRole("button", { name: "Correct category for Chicken discussion", exact: true })
    .click();
  await panel.getByRole("button", { name: "Use rules again", exact: true }).click();
  await expect.poll(() => tools()?.corrections.length).toBe(1);

  await panel.getByText("Weekly category targets · 0 goals", { exact: true }).click();
  await panel.getByLabel("Target category", { exact: true }).selectOption("study_work");
  await panel.getByLabel("Weekly hours", { exact: true }).fill("2");
  await panel.getByRole("button", { name: "Save weekly target", exact: true }).click();
  await expect.poll(() => tools()?.goals[0]?.minutes).toBe(120);
  await page.reload();
  await panel.getByText("Weekly category targets · 1 goal", { exact: true }).click();
  await expect(panel.getByText("1h / 2h · At least", { exact: true })).toBeVisible();
  await expect(panel.getByText(/per day needed over 5 remaining calendar days/)).toBeVisible();
  if (info.project.name === "desktop")
    await panel
      .getByText("Weekly category targets · 1 goal", { exact: true })
      .locator("..")
      .screenshot({ path: "/private/tmp/routino-audit-target-pacing.png" });
  await panel.getByText("Uncategorised review · 0 events", { exact: true }).click();
  await panel.getByRole("button", { name: "Review all events", exact: true }).click();
  await expect(panel.getByText(/Study \/ Work · Corrected/)).toBeVisible();

  await panel.getByText("Correction history · 5", { exact: true }).click();
  await panel.getByText("Weekly activity recap", { exact: true }).click();
  const recap = panel.getByRole("region", { name: "Weekly activity recap", exact: true });
  await expect(recap.getByText(/Partial or unverified coverage/)).toBeVisible();
  await expect(recap.getByText("1h", { exact: true }).first()).toBeVisible();
  await expect(
    panel
      .getByRole("region", { name: "Time Audit coverage confidence", exact: true })
      .getByText("Recent or loaded events only", { exact: true }),
  ).toBeVisible();
  await panel
    .getByRole("button", { name: "Correct category for Chicken discussion", exact: true })
    .locator("..")
    .getByText("Explain match", { exact: true })
    .click();
  await expect(panel.getByText(/Keyword “chicken”/)).toBeVisible();
  if (info.project.name === "desktop") {
    await panel.getByRole("region", { name: "Activity confidence tools", exact: true }).screenshot({
      style: ".workspace-header,.workspace-header *{visibility:hidden!important}",
      path: "/private/tmp/routino-audit-trust-desktop.png",
    });
    await panel
      .getByRole("button", { name: "Correct category for Chicken discussion", exact: true })
      .locator("..")
      .screenshot({ path: "/private/tmp/routino-audit-explain-desktop.png" });
  }
  if (info.project.name === "desktop")
    await panel.screenshot({
      style: ".workspace-header,.workspace-header *{visibility:hidden!important}",
      path: "/private/tmp/routino-time-audit-review-desktop.png",
    });
  await page.getByRole("button", { name: "Customize Rules", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Customize Categories & Keywords", exact: true });
  await expect(dialog.getByLabel("New keyword for Josh Talks", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("New keyword for Projects", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("New keyword for INSTAA", { exact: true })).toBeVisible();
  await dialog.getByText(/^Shared keywords ·/).click();
  await expect(dialog.getByText(/^instaa: INSTAA/)).toHaveCount(0);
  const titlePreview = dialog.getByRole("region", { name: "Test an event title", exact: true });
  await dialog.getByPlaceholder("e.g. Building Routino", { exact: true }).fill("INSTAA");
  await expect(titlePreview.getByText("INSTAA", { exact: true }).first()).toBeVisible();
  for (const title of ["Instaa", "instaa", "INSTAA scrolling"]) {
    await dialog.getByPlaceholder("e.g. Building Routino", { exact: true }).fill(title);
    await expect(titlePreview.getByText("Social Media", { exact: true })).toBeVisible();
  }

  if (info.project.name === "desktop")
    await dialog
      .getByLabel("New keyword for Projects", { exact: true })
      .locator('xpath=ancestor::div[contains(@class, "space-y-2.5")]')
      .screenshot({ path: "/private/tmp/routino-projects-category.png" });
  await dialog.getByLabel("New keyword for Study / Work", { exact: true }).fill("discussion");
  const impact = dialog.getByRole("region", { name: "Rule impact preview", exact: true });
  await expect(
    impact.getByText("1 event · 1h would change category", { exact: true }),
  ).toBeVisible();
  await expect(impact.getByText("Chicken discussion", { exact: true }).last()).toBeVisible();
  await impact.getByText(/Titles matching multiple categories/).click();
  await expect(impact.getByText(/First match wins unless/).first()).toBeVisible();
  if (info.project.name === "desktop")
    await impact.screenshot({ path: "/private/tmp/routino-time-audit-impact-desktop.png" });
  await dialog.getByRole("button", { name: "Save Rules", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect
    .poll(() =>
      remote.workspacePreferences
        .find((p: any) => p.id === "time-audit")
        ?.categories.some((c: any) => c.id === "josh_talks"),
    )
    .toBe(true);
  await expect
    .poll(() =>
      remote.workspacePreferences
        .find((p: any) => p.id === "time-audit")
        ?.categories.some((c: any) => c.id === "projects"),
    )
    .toBe(true);
  await expect
    .poll(
      () =>
        remote.workspacePreferences
          .find((p: any) => p.id === "time-audit")
          ?.categories.find((c: any) => c.id === "instaa")?.matchMode,
    )
    .toBe("exact-case");
  await expect
    .poll(() =>
      remote.workspacePreferences
        .find((p: any) => p.id === "time-audit")
        ?.categories.find((c: any) => c.id === "study_work")
        ?.keys.includes("discussion"),
    )
    .toBe(true);
  expect(tools().corrections.length).toBe(1);
  expect(tools().goals[0].minutes).toBe(120);
  expect(JSON.stringify(events)).toBe(original);
  expect(getCalendarWrites()).toBe(0);
});

test("reusable audit rules grouped events saved views and Undo preserve restored records", async ({
  page,
}, info) => {
  const { events, remote, tools, panel, getCalendarWrites } = await setupAudit(page, true);
  const addNovel = (id: string): DashboardEvent => ({
    id,
    summary: "Novel session",
    source: "google",
    calendarId: "primary",
    start: { dateTime: "2026-12-08T15:00:00+05:30" },
    end: { dateTime: "2026-12-08T16:00:00+05:30" },
  });
  events.push(addNovel("novel-one"), addNovel("novel-two"));
  await page.reload();
  await panel.getByText("Uncategorised review · 2 events", { exact: true }).click();
  await panel
    .getByRole("button", { name: "Correct category for Novel session", exact: true })
    .first()
    .click();
  await expect(panel.getByLabel("Rule keyword for matching events", { exact: true })).toHaveValue(
    "novel session",
  );
  await panel.getByLabel("Category for this event", { exact: true }).selectOption("entertainment");
  await expect(
    panel
      .getByRole("region", { name: "Rule impact preview", exact: true })
      .getByText("2 events · 2h would change category", { exact: true }),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Save rule for matching events", exact: true }).click();
  await expect
    .poll(() =>
      remote.workspacePreferences
        .find((p: any) => p.id === "time-audit")
        ?.categories.find((c: any) => c.id === "entertainment")
        ?.keys.includes("novel session"),
    )
    .toBe(true);
  expect(tools().corrections.length).toBe(1);
  events.push(addNovel("novel-future-load"));
  const sourceAfter = JSON.stringify(events);
  await page.reload();
  await panel.getByText("Uncategorised review · 0 events", { exact: true }).click();
  await panel.getByRole("button", { name: "Review all events", exact: true }).click();
  await panel.getByLabel("Search audit review events", { exact: true }).fill("Novel session");
  await expect(
    panel.getByRole("button", { name: "Correct category for Novel session", exact: true }),
  ).toHaveCount(3);
  await expect(panel.getByText(/Google Calendar · Entertainment/)).toHaveCount(3);
  expect(JSON.stringify(events)).toBe(sourceAfter);
  expect(getCalendarWrites()).toBe(0);

  await panel.getByRole("button", { name: "Group repeated titles", exact: true }).click();
  await expect(panel.getByText("3 occurrences", { exact: true })).toBeVisible();
  if (info.project.name === "desktop")
    await panel
      .getByText("Uncategorised review · 0 events", { exact: true })
      .locator("..")
      .screenshot({ path: "/private/tmp/routino-audit-grouped-review.png" });
  await expect(
    panel.getByRole("button", { name: "Correct category for Novel session", exact: true }),
  ).toHaveCount(1);
  await panel.getByRole("button", { name: "Show individual events", exact: true }).click();
  await expect(
    panel.getByRole("button", { name: "Correct category for Novel session", exact: true }),
  ).toHaveCount(3);
  await page.getByPlaceholder("Search events...", { exact: true }).fill("Novel session");
  await page.getByLabel("Sort events", { exact: true }).selectOption("oldest");
  await page.getByText("Saved Time Audit views · 0", { exact: true }).click();
  await page.getByLabel("Saved audit view name", { exact: true }).fill("My activity");
  await page.getByRole("button", { name: "Save current audit view", exact: true }).click();
  await expect.poll(() => tools()?.views?.length).toBe(1);
  await page.reload();
  await page.getByText("Saved Time Audit views · 1", { exact: true }).click();
  await page.getByRole("button", { name: "My activity", exact: true }).click();
  await expect(page.getByPlaceholder("Search events...", { exact: true })).toHaveValue(
    "Novel session",
  );
  await expect(page.getByLabel("Sort events", { exact: true })).toHaveValue("oldest");
  await expect(
    page.getByText("Opened My activity. Event log filters restored.", { exact: true }),
  ).toBeVisible();
  await panel.getByText("Weekly category targets · 1 goal", { exact: true }).click();
  await expect(panel.getByText(/Weekly goal reached/)).toBeVisible();
  if (info.project.name === "desktop")
    await page.getByText("Saved Time Audit views · 1", { exact: true }).locator("..").screenshot({
      style: ".workspace-header,.workspace-header *{visibility:hidden!important}",
      path: "/private/tmp/routino-audit-saved-views.png",
    });
  await page.getByRole("button", { name: "Undo last rule save", exact: true }).click();
  await expect
    .poll(() =>
      remote.workspacePreferences
        .find((p: any) => p.id === "time-audit")
        ?.categories.find((c: any) => c.id === "entertainment")
        ?.keys.includes("novel session"),
    )
    .toBe(false);
  await page.getByRole("button", { name: "Remove saved view My activity", exact: true }).click();
  await expect.poll(() => tools()?.views?.length).toBe(0);
  expect(tools().corrections).toEqual([
    { eventKey: auditEventKey(events[0]), categoryId: "study_work" },
  ]);
  expect(tools().goals).toEqual([{ categoryId: "study_work", minutes: 120, kind: "minimum" }]);
  expect(
    remote.workspacePreferences
      .find((p: any) => p.id === "time-audit")
      ?.categories.find((c: any) => c.id === "study_work")?.keys,
  ).toContain("discussion");
  expect(JSON.stringify(events)).toBe(sourceAfter);
  expect(getCalendarWrites()).toBe(0);
});
