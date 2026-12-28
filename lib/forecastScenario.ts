import type { Subscription } from "@/types/subscriptions";
export type ForecastChange = {
  mode: "exclude" | "change";
  amount?: string;
  cycle?: "monthly" | "quarterly" | "yearly";
};
/** Scenario copies are never returned to the account save path. */
export function scenarioSubscriptions(
  subscriptions: Subscription[],
  changes: Record<string, ForecastChange>,
): Subscription[] {
  return subscriptions.map((plan) => {
    const change = changes[plan.id];
    if (!change) return plan;
    if (change.mode === "exclude") return { ...plan, status: "cancelled" };
    const amount = Number(change.amount);
    if (
      change.mode !== "change" ||
      !change.amount?.trim() ||
      !Number.isFinite(amount) ||
      amount < 0 ||
      amount > 1e9 ||
      !["monthly", "quarterly", "yearly"].includes(change.cycle || "")
    )
      throw new Error("Choose a valid scenario amount and billing cycle.");
    return { ...plan, amount, cycle: change.cycle! };
  });
}
