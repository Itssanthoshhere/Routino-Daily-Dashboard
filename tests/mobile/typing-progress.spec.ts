import { test, expect } from "@playwright/test";
import { tmpdir } from "node:os";
import type { Habit } from "../../types/dashboard";
import { mergeHabitRecords } from "../../lib/habitMerge";
test.use({ timezoneId: "Asia/Kolkata" });
test("Typing stats keep source averages, daily charts and website snapshots separate", async ({
  page,
}, info) => {
  await page.clock.install({ time: new Date("2026-12-07T12:00:00+05:30") });
  const email = "typing-demo@example.test";
  let revision = 1;
  const typing: Habit = {
    id: "typing-demo",
    name: "Typing",
    icon: "brain",
    streak: 1,
    completedDates: ["2026-12-05", "2026-12-06"],
    typingSessions: [
      { id: "k1", source: "keybr", date: "2026-12-05", wpm: 40, durationSeconds: 120 },
      { id: "k2", source: "keybr", date: "2026-12-05", wpm: 60, durationSeconds: 60 },
      {
        id: "m1",
        source: "monkeytype",
        date: "2026-12-06",
        wpm: 70,
        accuracy: 95,
        durationSeconds: 30,
      },
    ],
    typingSourceSummaries: [
      {
        id: "e1",
        source: "edclub",
        scope: "Typing",
        observedAt: "2026-12-07T06:00:00Z",
        periodLabel: "Website Daily view",
        durationSeconds: 7200,
        wpm: 49,
      },
      {
        id: "e2",
        source: "edclub",
        scope: "Dvorak",
        observedAt: "2026-12-07T06:00:00Z",
        periodLabel: "Website Daily view",
        durationSeconds: 3600,
        wpm: 29,
      },
    ],
  };
  const reading: Habit = { id: "reading-demo", name: "Reading", streak: 1, completedDates: [] };
  const haircut: Habit = {
    id: "haircut-demo",
    name: "Haircut",
    trackingMode: "days-since",
    counterStartDate: "2026-11-11",
    streak: 0,
    completedDates: [],
  };
  let habits: Habit[] = [typing, reading, haircut],
    writes = 0;
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/user-data") {
      if (req.method() === "POST") {
        const b = req.postDataJSON();
        if (b.habits) {
          writes++;
          habits = mergeHabitRecords(habits, b.habits, {
            change: b.collectionChanges?.habits,
            replaceHabitIds: b.replaceHabitIds,
            deletedHabitIds: b.deletedHabitIds,
            replaceAllHabits: b.replaceAllHabits,
          });
        }
        revision++;
        return route.fulfill({
          json: { success: true, revision, savedAt: new Date().toISOString() },
        });
      }
      return route.fulfill({
        json: {
          authenticated: true,
          email,
          exists: true,
          data: {
            habits,
            tasks: [],
            notes: [],
            quickLinks: [],
            customEvents: [],
            focusRecords: [],
            workspacePreferences: [],
            taskTemplates: [],
            coreRevision: revision,
          },
        },
      });
    }
    if (url.pathname === "/api/dashboard")
      return route.fulfill({
        json: { connected: true, user: { name: "Demo", email }, events: [], unread: [] },
      });
    if (url.pathname.startsWith("/api/"))
      return route.fulfill({ status: 503, json: { error: "Unavailable in fictional preview" } });
    return ["GET", "HEAD"].includes(req.method()) ? route.continue() : route.abort();
  });
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Practice tools", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Typing practice tools" });
  await dialog.getByRole("button", { name: "Progress", exact: true }).click();
  await expect(dialog.getByText("50.0", { exact: true })).toBeVisible();
  await expect(
    dialog.getByRole("img", { name: "Keybr daily WPM chart; 1 recorded days" }),
  ).toBeVisible();
  await expect(dialog.getByText("Not provided", { exact: true })).toBeVisible();
  await expect(dialog.getByText("3m", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Monkeytype 1", exact: true }).click();
  await expect(dialog.getByText("70.0", { exact: true })).toBeVisible();
  await expect(dialog.getByText("95.0%", { exact: true })).toBeVisible();
  await expect(
    dialog.getByRole("img", { name: "Monkeytype daily WPM chart; 1 recorded days" }),
  ).toBeVisible();
  await dialog.getByLabel("Progress period").selectOption("month");
  await dialog.getByLabel("Progress month").fill("2026-11");
  await expect(
    dialog.getByText(
      "No sessions in the selected month. Choose All imported records to see saved history.",
      { exact: true },
    ),
  ).toBeVisible();
  await dialog.getByLabel("Progress period").selectOption("all");
  await dialog.getByRole("button", { name: "Edclub snapshot", exact: true }).click();
  const websiteSnapshots = dialog.getByRole("region", { name: "Edclub website snapshots" });
  await expect(websiteSnapshots).toBeVisible();
  await expect(dialog.getByText("49 WPM", { exact: true })).toBeVisible();
  await expect(dialog.getByText("29 WPM", { exact: true })).toBeVisible();
  await expect(websiteSnapshots.getByText("2h 0m", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("img", { name: /daily WPM chart/ })).toHaveCount(0);
  expect(writes).toBe(0);
  if (["desktop", "iphone-15-safari"].includes(info.project.name)) {
    await dialog.evaluate((el) => {
      el.scrollTop = 0;
    });
    await dialog.screenshot({
      path: `${tmpdir()}/routino-typing-stats-edclub-${info.project.name}.png`,
    });
  }
  await dialog.getByRole("button", { name: "Monkeytype 1", exact: true }).click();
  if (["desktop", "iphone-15-safari"].includes(info.project.name)) {
    await dialog.evaluate((el) => {
      el.scrollTop = 0;
    });
    await dialog.screenshot({ path: `${tmpdir()}/routino-typing-stats-${info.project.name}.png` });
  }
  await expect
    .poll(() => dialog.evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBeLessThanOrEqual(1);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
  await dialog.getByRole("button", { name: "Import records", exact: false }).click();
  await expect(dialog.getByLabel("Typing import file")).toBeVisible();
  expect(writes).toBe(0);
});
