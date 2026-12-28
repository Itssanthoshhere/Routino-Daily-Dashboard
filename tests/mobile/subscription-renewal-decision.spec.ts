import { expect, test } from "@playwright/test";

const cacheKey = "routino_trackers_v2:guest";
const plan = {
  id: "rate-example",
  name: "Synthetic Music",
  amount: 59,
  currency: "INR",
  cycle: "monthly",
  status: "active",
  category: "Example",
  notes: "Keep original notes",
  renewalDate: "2026-12-23",
  lastPaidDate: "2026-11-23",
  payments: [
    {
      date: "2026-11-23",
      amount: 69,
      journal: "Synthetic",
      rowId: "receipt",
      notes: "Preserve receipt",
    },
  ],
  renewalDecision: "keep",
  renewalDecisionDate: "2026-11-23",
  priceHistory: [{ date: "2026-01-01", amount: 59, currency: "INR", cycle: "monthly" }],
};
const other = {
  ...plan,
  id: "unrelated-example",
  name: "Unrelated synthetic plan",
  amount: 9,
  payments: [],
};
const fixture = {
  data: {
    subscriptions: [plan, other],
    airtel: { records: [], plan: null, deletedIds: [] },
    subscriptionJournalImported: true,
  },
  revision: 0,
  pending: false,
};

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const request = route.request();
    if (
      new URL(request.url()).origin !== "http://127.0.0.1:3198" ||
      !["GET", "HEAD"].includes(request.method())
    )
      return route.abort();
    return route.continue();
  });
  // Fresh anonymous browser storage only; no signed-in account or server writes.
  await page.addInitScript(
    ({ key, value }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
    },
    { key: cacheKey, value: fixture },
  );
  await page.goto("/dashboard?tab=trackers&sub=subscriptions");
  await expect(
    page.getByRole("heading", { name: "Subscription Manager", exact: true }),
  ).toBeVisible();
});

test("renewal choices preserve payments and unrelated plans across reload", async ({
  page,
}, info) => {
  const card = page.getByRole("region", {
    name: "Renewal decision for Synthetic Music",
    exact: true,
  });
  await expect(card.getByText("Recent recorded payments", { exact: true })).toBeVisible();
  const article = page.locator("#subscription-rate-example");
  const edit = article.getByRole("button", { name: "Edit Synthetic Music", exact: true });
  const editBox = await edit.boundingBox(),
    reviewBox = await card.boundingBox();
  expect(editBox!.y + editBox!.height).toBeLessThanOrEqual(reviewBox!.y + 1);
  if (["desktop", "iphone-15-safari"].includes(info.project.name))
    await article.screenshot({
      style: "header,header *{visibility:hidden!important}",
      path: `/private/tmp/routino-subscription-card-${info.project.name}.png`,
    });
  await expect(
    card.getByText("This choice was recorded for 2026-11-23.", { exact: false }),
  ).toBeVisible();
  const support = article.locator(".subscription-support");
  const documents = support
    .locator(":scope > details")
    .filter({ hasText: "Bills, invoices & documents" });
  await documents.locator(":scope > summary").focus();
  await page.keyboard.press("Enter");
  await expect(documents.getByText("Upload bill or document", { exact: true })).toBeVisible();
  await page.keyboard.press("Enter");
  if (info.project.name === "desktop")
    await support.screenshot({
      style: "header,header *{visibility:hidden!important}",
      path: "/private/tmp/routino-subscription-support.png",
    });
  const before = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!).data.subscriptions,
    cacheKey,
  );
  await card.getByRole("button", { name: "Cancel before renewal", exact: true }).click();
  await expect(
    card.getByRole("button", { name: "Cancel before renewal", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const after = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!).data.subscriptions,
    cacheKey,
  );
  expect(after).toEqual(
    before.map((item: typeof plan) =>
      item.id === plan.id
        ? {
            ...item,
            renewalDecision: "cancel",
            renewalDecisionDate: item.renewalDate,
            renewalDecisionReason: "",
            decisionHistory: [
              {
                id: expect.any(String),
                at: expect.any(String),
                decision: "cancel",
                reason: "",
                renewalDate: item.renewalDate,
              },
            ],
          }
        : item,
    ),
  );
  await expect(card.getByText("This choice does not stop billing", { exact: false })).toBeVisible();
  await page.reload();
  await expect(
    card.getByRole("button", { name: "Cancel before renewal", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await card.scrollIntoViewIfNeeded();
  const box = await card.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await expect(
    card.getByRole("button", { name: "Add Google Calendar alert", exact: true }),
  ).toBeVisible();
  await card.getByRole("button", { name: "Decide later", exact: true }).click();
  await expect(card.getByRole("button", { name: "Decide later", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("renewal choice reports storage failure without changing records", async ({ page }) => {
  const card = page.getByRole("region", {
    name: "Renewal decision for Synthetic Music",
    exact: true,
  });
  const before = await page.evaluate((key) => localStorage.getItem(key), cacheKey);
  await page.evaluate((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException("Synthetic quota failure", "QuotaExceededError");
      return original.call(this, name, value);
    };
  }, cacheKey);
  await card.getByRole("button", { name: "Cancel before renewal", exact: true }).click();
  await expect(card.getByRole("alert")).toContainText("Choice was not saved");
  expect(await page.evaluate((key) => localStorage.getItem(key), cacheKey)).toBe(before);
});
