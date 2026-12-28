import { expect, test } from "@playwright/test";
for (const path of ["/", "/dashboard"]) {
  test(`timeline details stay readable and searchable on ${path}`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.route("**/api/**", (route) =>
      route.fulfill({ status: 401, json: { authenticated: false, connected: false } }),
    );
    await page.goto(path);
    const whatsNew = page.getByRole("button", { name: /What’s new/ }).first();
    if (!(await whatsNew.isVisible()))
      await page.getByRole("button", { name: "Workspace tools", exact: true }).click();
    await whatsNew.click();
    const dialog = page.getByRole("dialog", { name: "A little better, every day." });
    const milestone = dialog.locator("ol > li").filter({
      has: page.getByRole("heading", { name: "More reliable background refreshes", exact: true }),
    });
    await milestone.getByText("Read more", { exact: true }).click();
    await expect(
      milestone.getByRole("heading", { name: "Sync and connections", exact: true }),
    ).toBeVisible();
    await expect(
      milestone.getByRole("heading", { name: "Calendar and documents", exact: true }),
    ).toBeVisible();
    const full = milestone.locator("details details");
    expect(await full.getAttribute("open")).toBeNull();
    await expect(
      milestone.getByText("Retry a calendar booking without creating another event.", {
        exact: true,
      }),
    ).toBeVisible();
    if (path === "/" && info.project.name === "desktop")
      await milestone
        .locator("details")
        .first()
        .screenshot({ path: "/private/tmp/routino-timeline-details.png" });
    await full.getByText("Technical notes & full history", { exact: true }).click();
    await expect(full).toContainText("Server-Timing");
    const search = dialog.getByRole("searchbox", { name: "Search the timeline", exact: true });
    await search.fill("Edclub");
    await expect(dialog.locator("ol mark").first()).toBeVisible();
    await search.fill("Server-Timing");
    await expect(dialog.locator("ol mark").first()).toBeVisible();
    await expect(dialog.locator("ol > li")).toHaveCount(1);
    await search.fill("2026-12-08");
    await expect(dialog.locator("ol > li")).toHaveCount(2);
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(
      errors.filter((error) => /hydration|did not match|same key|unique.*key/i.test(error)),
    ).toEqual([]);
  });
}
