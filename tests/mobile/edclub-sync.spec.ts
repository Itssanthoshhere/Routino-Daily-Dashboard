import { test, expect } from "@playwright/test";
import fs from "node:fs";
import type { Habit } from "../../types/dashboard";
import { workspaceValidationError } from "../../lib/workspaceValidation";
test.use({ timezoneId: "Asia/Kolkata" });
const packet = {
  version: 1,
  source: "edclub",
  scope: "Typing - Dvorak",
  observedAt: "2026-12-07T06:00:00Z",
  sourceUrl: "https://www.edclub.com/student/stats",
  summary: { wpm: 32, accuracy: 99, durationSeconds: 12180 },
  practiceDates: ["2026-12-05", "2026-12-07"],
};
test("Edclub receiver confirms the account, saves through existing sync, and preserves other records", async ({
  page,
}, info) => {
  await page.clock.install({ time: new Date("2026-12-07T12:00:00+05:30") });
  let habit: Habit = {
      id: "typing",
      name: "Typing",
      streak: 1,
      completedDates: ["2026-12-05"],
      typingSessions: [{ id: "keep", source: "keybr", date: "2026-12-05", wpm: 50 }],
    },
    revision = 5,
    writes = 0,
    conflict = true;
  const reading: Habit = {
    id: "reading",
    name: "Reading",
    streak: 3,
    completedDates: ["2026-12-05"],
  };
  await page.route("**/api/user-data**", async (route) => {
    const req = route.request();
    if (req.method() === "GET")
      return route.fulfill({
        json: {
          authenticated: true,
          email: "fictional@example.test",
          data: { habits: [habit, reading], coreRevision: revision },
        },
      });
    const body = req.postDataJSON();
    expect(body.expectedAccount).toBe("fictional@example.test");
    expect(body.expectedCoreRevision).toBe(revision);
    expect(workspaceValidationError(body)).toBeNull();
    expect(body.habits.length).toBe(1);
    expect(body.replaceHabitIds).toEqual(["typing"]);
    writes++;
    if (conflict) {
      conflict = false;
      revision++;
      return route.fulfill({
        status: 409,
        json: { error: "Another device changed this workspace. Refresh and review." },
      });
    }
    habit = body.habits[0];
    revision++;
    return route.fulfill({ json: { success: true, revision } });
  });
  await page.goto("/typing-sync#edclub=" + encodeURIComponent(JSON.stringify(packet)));
  await expect(page).toHaveURL(/\/typing-sync$/);
  await expect(page.getByText("fictional@example.test", { exact: true })).toBeVisible();
  await expect(page.getByText("1 new practice date", { exact: true })).toBeVisible();
  expect(writes).toBe(0);
  const colors = await page
    .getByRole("button", { name: "Confirm Edclub update", exact: true })
    .evaluate((el) => ({
      color: getComputedStyle(el).color,
      background: getComputedStyle(el).backgroundColor,
    }));
  expect(colors.color).not.toBe(colors.background);
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await page
      .getByRole("region", { name: "Edclub confirmation preview" })
      .screenshot({ path: info.outputPath(`edclub-preview-${info.project.name}.png`) });
  await page.getByRole("button", { name: "Confirm Edclub update", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Another device" })).toContainText(
    "Another device",
  );
  expect(habit.completedDates).toEqual(["2026-12-05"]);
  await expect(page.getByText("Edclub update saved", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Refresh preview", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Confirm Edclub update", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Confirm Edclub update", exact: true }).click();
  await expect(page.getByText("Edclub update saved", { exact: true })).toBeVisible();
  expect(habit.completedDates).toEqual(["2026-12-05", "2026-12-07"]);
  expect(habit.typingSessions).toEqual([
    { id: "keep", source: "keybr", date: "2026-12-05", wpm: 50 },
  ]);
  expect(habit.typingSourceSummaries?.[0].wpm).toBe(32);
  expect(reading.completedDates).toEqual(["2026-12-05"]);
  expect(writes).toBe(2);
  await page.goto("/typing-sync#edclub=" + encodeURIComponent(JSON.stringify(packet)));
  await expect(page.getByText("0 new practice dates", { exact: true })).toBeVisible();
  expect(writes).toBe(2);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
});
test("Extension reads a selected typing view and requires an explicit handoff", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-12-07T12:00:00+05:30") });
  const calls: { files: number; opened: string[] } = { files: 0, opened: [] };
  await page.exposeFunction("openedPreview", (url: string) => {
    calls.opened.push(url);
  });
  await page.addInitScript(
    ({ packet }) => {
      Object.assign(globalThis, {
        chrome: {
          tabs: {
            query: async () => [{ id: 1, url: "https://www.edclub.com/student/stats?subjectId=4" }],
            create: async ({ url }: { url: string }) =>
              (
                globalThis as unknown as { openedPreview: (u: string) => Promise<void> }
              ).openedPreview(url),
          },
          scripting: {
            executeScript: async (options: { files?: string[] }) =>
              options.files ? [] : [{ result: { packet } }],
          },
        },
      });
    },
    { packet },
  );
  await page.route("**/extension-preview/**", (route) => {
    const name = new URL(route.request().url()).pathname.split("/").pop() || "popup.html";
    if (!["popup.html", "popup.css", "popup.js"].includes(name)) return route.abort();
    return route.fulfill({
      body: fs.readFileSync("extensions/edclub-sync/" + name),
      contentType: name.endsWith(".js")
        ? "text/javascript"
        : name.endsWith(".css")
          ? "text/css"
          : "text/html",
    });
  });
  await page.goto("/extension-preview/popup.html");
  await expect(
    page.getByRole("button", { name: "Open Routino preview", exact: true }),
  ).toBeHidden();
  expect(calls.opened).toEqual([]);
  await page.getByRole("button", { name: "Read this Edclub page", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Typing - Dvorak", exact: true })).toBeVisible();
  expect(calls.opened).toEqual([]);
  await page.getByRole("button", { name: "Open Routino preview", exact: true }).click();
  await expect.poll(() => calls.opened.length).toBe(1);
  const url = new URL(calls.opened[0]);
  expect(url.origin).toBe("http://localhost:3000");
  expect(url.search).toBe("");
  expect(JSON.parse(new URLSearchParams(url.hash.slice(1)).get("edclub")!)).toEqual(packet);
  // Exercise the actual collector against a local rendered fixture, separately from the API mock above.
  await page.setContent(
    '<button aria-label="Subject: Typing - Dvorak">Typing - Dvorak</button><p>3h 23m Total time spent</p><p>99% Avg accuracy</p><p>32 wpm Avg speed</p><h2>Recent attempts</h2><h3>December 7, 2026</h3><p>6:35 AM Review 100% - 26 WPM</p>',
  );
  await page.addScriptTag({
    content: fs.readFileSync("extensions/edclub-sync/collector.js", "utf8"),
  });
  const captured = await page.evaluate(() =>
    (
      globalThis as unknown as { RoutinoEdclub: { read: (d: Document, u: string) => unknown } }
    ).RoutinoEdclub.read(document, "https://www.edclub.com/student/stats?subjectId=4"),
  );
  expect(captured).toMatchObject({
    scope: "Typing - Dvorak",
    summary: { wpm: 32, accuracy: 99, durationSeconds: 12180 },
    practiceDates: ["2026-12-07"],
  });
});
