import { currentRelease, getReleaseHighlights } from "../../lib/releaseNotes";
import { expect, test } from "@playwright/test";
test("public landing reflects implemented features and keeps demos and searchable history", async ({
  page,
}) => {
  const apiCalls: string[] = [];
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname.startsWith("/api/")) {
      apiCalls.push(url.pathname);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Morning check-in & opportunities", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Follow an application through", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Daily & weekly reviews", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Return with confidence/ }).click();
  await expect(
    page.getByRole("heading", { name: "Sync, backup & recovery", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Start with clarity/ }).click();
  await expect(
    page.getByRole("heading", { name: "Interactive PG Electricity Estimator", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Live Ambient Sound Synthesizer", exact: true }),
  ).toBeVisible();
  // Exercise the public demo without connecting an account or writing records.
  for (const tab of ["Calendar", "Inbox", "Tasks", "Notes", "Trackers"]) {
    await page
      .getByRole("button", { name: tab, exact: true })
      .filter({ visible: true })
      .first()
      .click();
    await expect(page.getByRole("heading", { name: tab + " · Demo", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Make today count.", exact: true })).toHaveCount(
      0,
    );
  }
  await page
    .getByRole("button", { name: "Tasks", exact: true })
    .filter({ visible: true })
    .first()
    .click();
  const task = page.getByRole("checkbox", {
    name: "Demo task: Prepare a project outline",
    exact: true,
  });
  await task.check();
  await expect(task).toBeChecked();
  await page
    .getByRole("button", { name: "Notes", exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await page.getByRole("textbox", { name: "Demo note", exact: true }).fill("Fictional review note");
  await page
    .getByRole("button", { name: "Overview", exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Start demo timer", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause demo timer", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reset timer", exact: true }).click();
  await page.getByRole("button", { name: "Encrypted notes", exact: true }).click();
  await expect(page.locator("#faq-answer-2")).toBeVisible();
  await page
    .getByRole("button", { name: "Can anyone read my encrypted notes?", exact: true })
    .click();
  await expect(page.locator("#faq-answer-2")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Notes", exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Notes · Demo", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Demo note", exact: true })).toHaveValue(
    "Write your next small step here.",
  );
  await page.getByRole("button", { name: "Reset demo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Make today count.", exact: true })).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Demo task: Prepare a project outline", exact: true }),
  ).not.toBeChecked();
  expect(await page.evaluate(() => sessionStorage.getItem("routino_public_demo_tab"))).toBeNull();
  await page.locator("#faq").scrollIntoViewIfNeeded();
  await page.getByRole("link", { name: "routino — back to top", exact: true }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(5);
  await page.getByRole("button", { name: /What’s new/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog
    .getByRole("searchbox", { name: "Search the timeline", exact: true })
    .fill("portable document");
  await expect(dialog.locator("mark").first()).toBeVisible();
  await dialog.getByRole("button", { name: "Close What’s new", exact: true }).click();
  expect(apiCalls).toEqual([]);
  const footer = page.getByRole("navigation", { name: "Footer navigation", exact: true });
  for (const link of await footer.getByRole("link").all()) {
    const box = await link.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(-1);
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  }
  // Match the shared layout suite: allow one CSS pixel for WebKit rounding,
  // while still rejecting real horizontal overflow.
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
});

test("release dates hydrate consistently and hero preview stays interactive", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  const response = await page.reload();
  const serverHTML = await response!.text();
  const serverHeading = await page.evaluate(
    (html) =>
      new DOMParser().parseFromString(html, "text/html").querySelector("#release-highlights-title")
        ?.textContent,
    serverHTML,
  );
  const expectedHeading = `Highlights · ${getReleaseHighlights(currentRelease.updates).dateRange}`;
  expect(serverHeading).toBe(expectedHeading);
  const preview = page.getByRole("link", { name: "Try the live preview", exact: true });
  await preview.click();
  await expect(page).toHaveURL(/#live-preview$/);
  await expect(
    page.getByRole("heading", { name: "Try your next small step", exact: true }),
  ).toBeInViewport();
  const task = page.getByRole("checkbox", {
    name: "Demo task: Prepare a project outline",
    exact: true,
  });
  await task.check();
  await expect(task).toBeChecked();
  await page.getByRole("button", { name: "Reset demo", exact: true }).click();
  await expect(task).not.toBeChecked();
  await page.getByRole("button", { name: /What’s new/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("#release-highlights-title")).toHaveText(expectedHeading);
  expect(await dialog.locator("#release-highlights-title").textContent()).toBe(serverHeading);
  await dialog.getByRole("searchbox", { name: "Search the timeline", exact: true }).fill("Edclub");
  await expect(dialog.locator("ol")).toContainText("Edclub");
  await expect(dialog.locator("ol mark").first()).toBeVisible();
  expect(errors.filter((error) => /hydrat|didn.t match|server rendered/i.test(error))).toEqual([]);
});
