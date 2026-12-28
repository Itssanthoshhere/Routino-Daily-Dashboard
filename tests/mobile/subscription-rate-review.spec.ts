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

test("review and cancel keep the original plan and payments", async ({ page }) => {
  const before = await page.evaluate((key) => localStorage.getItem(key), cacheKey);
  await page
    .locator("#subscription-rate-example")
    .getByRole("button", { name: "Use latest payment as plan price" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Review Synthetic Music price", exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("₹59.00 → ₹69.00", { exact: true })).toBeVisible();
  await expect(dialog.getByText("₹708.00 → ₹828.00", { exact: true })).toBeVisible();
  const box = await dialog.boundingBox();
  const viewport = page.viewportSize()!;
  expect(box!.x).toBeGreaterThanOrEqual(-1);
  expect(box!.y).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
  const cancel = dialog.getByRole("button", { name: "Cancel", exact: true });
  await cancel.scrollIntoViewIfNeeded();
  await expect(cancel).toBeInViewport({ ratio: 1 });
  await cancel.click();
  await expect(dialog).toBeHidden();
  expect(await page.evaluate((key) => localStorage.getItem(key), cacheKey)).toBe(before);
});

test("explicit confirmation changes only the synthetic plan rate and history", async ({ page }) => {
  const mutations: string[] = [];
  page.on("request", (request) => {
    if (!["GET", "HEAD"].includes(request.method())) mutations.push(request.method());
  });
  await page
    .locator("#subscription-rate-example")
    .getByRole("button", { name: "Use latest payment as plan price" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Review Synthetic Music price", exact: true });
  const confirm = dialog.getByRole("button", { name: "Confirm plan price", exact: true });
  await confirm.scrollIntoViewIfNeeded();
  await expect(confirm).toBeInViewport({ ratio: 1 });
  await confirm.click();
  await expect(dialog).toBeHidden();
  const read = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).data.subscriptions, cacheKey);
  await expect.poll(async () => (await read())[0].amount).toBe(69);
  const saved = await read();
  expect(saved[1]).toEqual(other);
  const { amount, priceHistory, ...unchanged } = saved[0];
  const { amount: oldAmount, priceHistory: oldHistory, ...original } = plan;
  expect(unchanged).toEqual(original);
  expect(priceHistory.slice(0, -1)).toEqual(oldHistory);
  expect(priceHistory.at(-1)).toMatchObject({ amount: 69, currency: "INR", cycle: "monthly" });
  expect(mutations).toEqual([]);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Subscription Manager", exact: true }),
  ).toBeVisible();
  expect((await read())[0].amount).toBe(69);
  await expect(
    page
      .locator("#subscription-rate-example")
      .getByRole("button", { name: "Use latest payment as plan price" }),
  ).toHaveCount(0);
});

test("a failed local save keeps the preview open and the original records", async ({ page }) => {
  const before = await page.evaluate((key) => localStorage.getItem(key), cacheKey);
  await page
    .locator("#subscription-rate-example")
    .getByRole("button", { name: "Use latest payment as plan price" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Review Synthetic Music price", exact: true });
  // Inject failure only inside this disposable guest test browser.
  await page.evaluate((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException("Synthetic quota failure", "QuotaExceededError");
      return original.call(this, name, value);
    };
  }, cacheKey);
  await dialog.getByRole("button", { name: "Confirm plan price", exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("alert")).toContainText("Plan price was not saved");
  expect(await page.evaluate((key) => localStorage.getItem(key), cacheKey)).toBe(before);
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toBeHidden();
});
