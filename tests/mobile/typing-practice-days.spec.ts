import { test, expect } from "@playwright/test";
import { tmpdir } from "node:os";
import type { Habit } from "../../types/dashboard";
import { mergeHabitRecords } from "../../lib/habitMerge";
test.use({ timezoneId: "Asia/Kolkata" });
test("Typing shows practice days and check-in saves reversibly without touching other history", async ({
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
  const card = page
    .getByText("Typing", { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"group relative")][1]');
  await expect(card.getByText("2 practice days", { exact: true })).toBeVisible();
  await expect(card.getByText("This week: 0 days", { exact: false })).toBeVisible();
  expect(writes).toBe(0);
  await card.getByRole("button", { name: "Check in", exact: true }).click();
  await expect.poll(() => habits[0].completedDates).toContain("2026-12-07");
  await expect(card.getByText("3 practice days", { exact: true })).toBeVisible();
  await expect(card.getByText("This week: 1 day", { exact: false })).toBeVisible();
  expect(habits[1]).toEqual(reading);
  await card.getByRole("button", { name: "Practised today", exact: true }).click();
  await expect.poll(() => habits[0].completedDates.includes("2026-12-07")).toBe(false);
  expect(habits[0].completedDates).toEqual(typing.completedDates);
  expect(habits[1]).toEqual(reading);
  await expect(card.getByText("2 practice days", { exact: true })).toBeVisible();
  await page.reload();
  await expect(card.getByText("2 practice days", { exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: "Check in", exact: true })).toBeVisible();
  const haircutCard = page
    .getByText("Haircut", { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"group relative")][1]');
  await expect(page.getByText("0/2 Done Today", { exact: true })).toBeVisible();
  await expect(haircutCard.getByText("26 days since haircut", { exact: false })).toBeVisible();
  await expect(haircutCard.getByRole("button", { name: "Toggle habit Haircut" })).toHaveCount(0);
  const beforeCancel = writes;
  await haircutCard.getByRole("button", { name: "Correct date", exact: true }).click();
  await haircutCard.getByLabel("Last haircut date").fill("2026-11-20");
  await haircutCard.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(writes).toBe(beforeCancel);
  await haircutCard.getByRole("button", { name: "Correct date", exact: true }).click();
  await haircutCard.getByLabel("Last haircut date").fill("2026-11-20");
  await haircutCard.getByRole("button", { name: "Save date", exact: true }).click();
  await expect.poll(() => habits[2].counterStartDate).toBe("2026-11-20");
  expect(habits[2].completedDates).toEqual(haircut.completedDates);
  await expect(haircutCard.getByText("17 days since haircut", { exact: false })).toBeVisible();
  await haircutCard.getByRole("button", { name: "Got a haircut today", exact: true }).click();
  await expect.poll(() => habits[2].counterStartDate).toBe("2026-12-07");
  await expect(
    haircutCard.getByRole("button", { name: "Recorded today", exact: true }),
  ).toBeDisabled();
  expect(habits[2].completedDates).toEqual(haircut.completedDates);
  expect(habits[1]).toEqual(reading);
  await expect(page.getByText("0/2 Done Today", { exact: true })).toBeVisible();
  await page.reload();
  await expect(
    haircutCard.getByRole("button", { name: "Recorded today", exact: true }),
  ).toBeDisabled();
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await haircutCard.screenshot({ path: `${tmpdir()}/routino-haircut-${info.project.name}.png` });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await card.screenshot({ path: `${tmpdir()}/routino-typing-days-${info.project.name}.png` });
});
