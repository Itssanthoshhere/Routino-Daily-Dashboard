import { test, expect } from "@playwright/test";
import { tmpdir } from "node:os";
import type { Habit } from "../../types/dashboard";
import { mergeHabitRecords } from "../../lib/habitMerge";
test.use({ timezoneId: "Asia/Kolkata" });
test("Practice tools preserve history, preview imports, set goals and persist explicit haircut dates", async ({
  page,
}, info) => {
  await page.clock.install({ time: new Date("2026-12-07T12:00:00+05:30") });
  const email = "typing-demo@example.test";
  let revision = 1;
  const typing = {
    id: "typing-demo",
    name: "Typing",
    icon: "brain",
    streak: 1,
    completedDates: ["2025-09-01", "2026-12-06"],
  };
  const reading = {
    id: "reading-demo",
    name: "Reading",
    icon: "book",
    streak: 4,
    completedDates: ["2026-12-06"],
  };
  const haircut: Habit = {
    id: "haircut-demo",
    name: "Haircut",
    trackingMode: "days-since",
    counterStartDate: "2026-11-11",
    streak: 27,
    completedDates: ["2026-11-11", "2026-12-06", "2026-12-07"],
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
  const typingCard = page
    .getByText("Typing", { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"group relative")][1]');
  await typingCard.getByRole("button", { name: "Practice tools", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Typing practice tools" });
  await expect(dialog).toBeVisible();
  expect(writes).toBe(0);
  await dialog.getByRole("button", { name: "2026-12-05: No check-in", exact: true }).click();
  await dialog.getByRole("button", { name: "Add selected check-in", exact: true }).click();
  await expect.poll(() => habits[0].completedDates).toContain("2026-12-05");
  await dialog.getByRole("button", { name: "Remove selected check-in", exact: true }).click();
  await expect.poll(() => habits[0].completedDates.includes("2026-12-05")).toBe(false);
  await dialog.getByRole("button", { name: "Weekly goal", exact: true }).click();
  await dialog.getByLabel("Typing days per week").fill("4");
  await dialog.getByRole("button", { name: "Save weekly goal", exact: true }).click();
  await expect.poll(() => habits[0].target).toEqual({ frequency: "weekly", count: 4 });
  expect(habits[0].completedDates).toEqual(typing.completedDates);
  await dialog.getByRole("button", { name: "Import", exact: true }).click();
  const file = {
    name: "fictional-keybr.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify([
        { timeStamp: "2026-12-04T20:00:00Z", speed: 300, time: 60000 },
        { timeStamp: "2026-12-04T20:00:00Z", speed: 300, time: 60000 },
        { date: "2026-12-08" },
        { date: "2026-12-06" },
      ]),
    ),
  };
  const beforeImport = writes;
  await dialog.getByLabel("Typing import file").setInputFiles(file);
  await expect(
    dialog.getByText("4 input rows · 2 new records · 1 new practice days", { exact: true }),
  ).toBeVisible();
  expect(writes).toBe(beforeImport);
  await dialog.getByRole("button", { name: "Discard preview", exact: true }).click();
  expect(writes).toBe(beforeImport);
  await dialog.getByLabel("Typing import file").setInputFiles(file);
  await dialog.getByRole("button", { name: "Confirm import", exact: true }).click();
  await expect.poll(() => habits[0].typingSessions?.length).toBe(2);
  await expect.poll(() => habits[0].completedDates).toContain("2026-12-05");
  expect(habits[1]).toEqual(reading);
  expect(habits[2]).toEqual(haircut);
  await dialog.getByLabel("Typing import file").setInputFiles(file);
  await expect(
    dialog.getByText("4 input rows · 0 new records · 0 new practice days", { exact: true }),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Confirm import", exact: true })).toBeDisabled();
  await dialog.getByRole("button", { name: "Progress", exact: true }).click();
  await expect(dialog.getByText("60.0", { exact: true })).toBeVisible();
  await expect(dialog.getByText("1.0 min · 1 record", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Not provided", { exact: true })).toBeVisible();
  await dialog.evaluate((el) => {
    el.scrollTop = 0;
  });
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await dialog.screenshot({
      path: `${tmpdir()}/routino-practice-progress-${info.project.name}.png`,
    });
  await dialog.getByRole("button", { name: "Calendar", exact: true }).click();
  await dialog.getByRole("button", { name: "2026-12-05: Practised", exact: true }).click();
  await dialog.evaluate((el) => {
    el.scrollTop = 0;
  });
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await dialog.screenshot({
      path: `${tmpdir()}/routino-practice-calendar-${info.project.name}.png`,
    });
  await expect
    .poll(() => dialog.evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBeLessThanOrEqual(1);
  await dialog.getByRole("button", { name: "Close practice tools", exact: true }).click();
  await expect(
    typingCard.getByRole("button", { name: "Practice tools", exact: true }),
  ).toBeFocused();
  const haircutCard = page
    .getByText("Haircut", { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"group relative")][1]');
  await haircutCard.getByText("Recorded history · 1", { exact: true }).click();
  await expect(
    haircutCard.getByText("Record two dates to see an average interval.", { exact: true }),
  ).toBeVisible();
  await haircutCard.getByRole("button", { name: "Got a haircut today", exact: true }).click();
  await expect.poll(() => habits[2].occurrenceDates).toEqual(["2026-11-11", "2026-12-07"]);
  await expect(
    haircutCard.getByText("Average interval: 26 days · 1 interval", { exact: true }),
  ).toBeVisible();
  expect(habits[2].completedDates).toEqual(haircut.completedDates);
  await page.reload();
  await typingCard.getByRole("button", { name: "Practice tools", exact: true }).click();
  await expect(dialog.getByText("Sources: keybr", { exact: true })).toHaveCount(0);
  await dialog.getByRole("button", { name: "2026-12-05: Practised", exact: true }).click();
  await expect(dialog.getByText("Sources: keybr", { exact: true })).toBeVisible();
  expect(habits[0].typingSessions?.length).toBe(2);
  expect(habits[0].target?.count).toBe(4);
  await dialog.getByRole("button", { name: "Remove selected check-in", exact: true }).click();
  await expect.poll(() => habits[0].completedDates.includes("2026-12-05")).toBe(false);
  expect(habits[0].typingSessions?.length).toBe(2);
  await expect(dialog.getByText("Sources: keybr", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Add selected check-in", exact: true }).click();
  await expect.poll(() => habits[0].completedDates).toContain("2026-12-05");
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
});
