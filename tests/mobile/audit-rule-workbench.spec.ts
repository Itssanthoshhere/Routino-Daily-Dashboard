import { test, expect } from "@playwright/test";
import { emptyAirtelData } from "../../types/airtel";
import { DEFAULT_TIME_AUDIT_CATEGORIES } from "../../lib/timeAudit";
import { mergeCollection } from "../../lib/collectionChanges";

test.use({ timezoneId: "Asia/Kolkata" });

test("Bulk drafts preview before one save; whole-word rule persists and can be undone", async ({
  page,
}) => {
  const runtimeErrors: string[] = [];
  page.on("pageerror", (e) => runtimeErrors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /hydration|same key|unique.*key|Maximum update depth/i.test(m.text())
    )
      runtimeErrors.push(m.text());
  });
  const email = "rules@example.test";
  let revision = 1,
    writes = 0,
    calendarWrites = 0;
  const categories = structuredClone(DEFAULT_TIME_AUDIT_CATEGORIES);
  const social =
    categories.find((c) => c.id === "social_media") ||
    categories.find((c) => c.name === "Social Media")!;
  social.keys = ["insta"];
  const remote: any = {
    tasks: [],
    notes: [],
    habits: [],
    customEvents: [],
    quickLinks: [],
    workspacePreferences: [{ id: "time-audit", categories, reviewSuggestionsV3Applied: true }],
    coreRevision: revision,
  };
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/user-data") {
      if (req.method() === "POST") {
        writes++;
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
        json: {
          connected: true,
          user: { email, name: "Fictional" },
          events: [
            {
              id: "e",
              summary: "New cupboard cleaning",
              source: "google",
              calendarId: "primary",
              start: { dateTime: "2026-12-08T10:00:00+05:30" },
              end: { dateTime: "2026-12-08T11:00:00+05:30" },
            },
          ],
          unread: [],
        },
      });
    if (url.pathname === "/api/tracker-workspace")
      return route.fulfill({
        json: {
          email,
          revision: 1,
          data: {
            subscriptions: [],
            airtel: emptyAirtelData(),
            subscriptionJournalImported: false,
          },
        },
      });
    if (url.pathname.startsWith("/api/")) {
      if (req.method() !== "GET" && /calendar|events/.test(url.pathname)) calendarWrites++;
      return route.fulfill({ status: 503, json: { error: "Mocked unused service" } });
    }
    return route.continue();
  });
  const saved = () => remote.workspacePreferences.find((p: any) => p.id === "time-audit");
  await page.goto("/dashboard?tab=time-audit");
  const panel = page.getByRole("region", { name: "Time Audit review tools", exact: true });
  await panel.getByText("Bulk rule preview · 0 staged phrases", { exact: true }).click();
  await panel.getByLabel("Batch category", { exact: true }).selectOption("routine");
  await panel
    .getByLabel("Batch rule phrases", { exact: true })
    .fill("New cupboard cleaning\nNew table assembly");
  await panel.getByRole("button", { name: "Add to batch preview", exact: true }).click();
  expect(writes).toBe(0);
  await expect(
    panel.getByRole("region", { name: "Rule impact preview", exact: true }),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Save batch rules", exact: true }).click();
  await expect.poll(() => writes).toBe(1);
  expect(saved().categories.find((c: any) => c.id === "routine").keys).toContain(
    "new cupboard cleaning",
  );
  await panel.getByText(/Rule conflict review ·/).click();
  await panel.getByLabel("Matching category", { exact: true }).selectOption(social.id);
  await panel.getByLabel("Keyword to inspect", { exact: true }).selectOption("insta");
  await panel.getByRole("button", { name: "Preview whole-word matching", exact: true }).click();
  expect(writes).toBe(1);
  await panel.getByRole("button", { name: "Save matching change", exact: true }).click();
  await expect.poll(() => writes).toBe(2);
  expect(saved().categories.find((c: any) => c.id === social.id).wholeWordKeys).toEqual(["insta"]);
  await page.reload();
  await panel.getByText(/Rule conflict review ·/).click();
  await panel.getByLabel("Matching category", { exact: true }).selectOption(social.id);
  await panel.getByLabel("Keyword to inspect", { exact: true }).selectOption("insta");
  await expect(panel.getByText("Current matching: whole word.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Undo last rule save", exact: true }).click();
  await expect.poll(() => writes).toBe(3);
  expect(saved().categories.find((c: any) => c.id === social.id).wholeWordKeys || []).toEqual([]);
  expect(calendarWrites).toBe(0);
  expect(runtimeErrors).toEqual([]);
});
