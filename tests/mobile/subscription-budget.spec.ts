import { expect, test } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  SubscriptionBudgetProvider,
  SubscriptionBudgets,
} from "../../components/SubscriptionBudgets";
import type { Subscription } from "../../types/subscriptions";
import type { SubscriptionBudget } from "../../lib/subscriptionPlanning";

test("subscription budget cards show separate remaining, over and zero-limit states without overflow", async ({
  page,
}) => {
  // Render the real component with synthetic data and production CSS. No account/API access.
  await page.route("**/*", (route) => route.abort());
  const subscriptions: Subscription[] = (
    [
      ["INR", 80],
      ["USD", 11],
      ["EUR", 90],
    ] as const
  ).map(([currency, amount]) => ({
    id: currency,
    name: "Synthetic plan",
    amount,
    currency,
    cycle: "monthly",
    status: "active",
    renewalDate: "",
    category: "Example",
    notes: "",
  }));
  const budgets: SubscriptionBudget[] = [
    { id: "INR", monthlyLimit: 100 },
    { id: "USD", monthlyLimit: 10 },
    { id: "EUR", monthlyLimit: 100 },
    { id: "GBP", monthlyLimit: 0 },
  ];
  const before = JSON.stringify({ subscriptions, budgets });
  let writes = 0;
  const content = renderToStaticMarkup(
    createElement(SubscriptionBudgetProvider, {
      budgets,
      onChange: () => {
        writes++;
      },
      children: createElement(SubscriptionBudgets, { subscriptions, disabled: true }),
    }),
  );
  const cssDirectory = join(process.cwd(), ".next/static/css");
  const css = readdirSync(cssDirectory)
    .filter((file) => file.endsWith(".css"))
    .map((file) => readFileSync(join(cssDirectory, file), "utf8"))
    .join("\n");
  await page.setContent(
    `<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><main class="p-4">${content}</main></body></html>`,
  );
  await expect(page.getByText(/20\.00 remaining/)).toBeVisible();
  await expect(page.getByText(/1\.00 over budget/)).toBeVisible();
  await expect(page.getByText("Near limit", { exact: true })).toBeVisible();
  await expect(page.getByText("At limit", { exact: true })).toBeVisible();
  await expect(page.getByText("Zero monthly limit", { exact: true })).toBeVisible();
  await expect(page.getByText(/not recorded payments/)).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
  expect(writes).toBe(0);
  expect(JSON.stringify({ subscriptions, budgets })).toBe(before);
});
