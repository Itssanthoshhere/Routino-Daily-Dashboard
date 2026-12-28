import type { Subscription } from "@/types/subscriptions";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
/** Missing evidence, never an assertion that a bill is unpaid. Limit assumptions to a known anchor. */
export function subscriptionPaymentGaps(plan: Subscription, today: string) {
  if (
    plan.status !== "active" ||
    !["monthly", "quarterly", "yearly"].includes(plan.cycle) ||
    !isSubscriptionDate(plan.renewalDate) ||
    !isSubscriptionDate(today)
  )
    return {
      periods: [],
      reason: "Only active plans with a known recurring cycle and renewal date are reviewed.",
    };
  const payments = (plan.payments || []).filter((p) => p.amount > 0 && isSubscriptionDate(p.date));
  const baseline = isSubscriptionDate(plan.startDate)
    ? plan.startDate
    : payments.map((p) => p.date).sort()[0];
  if (!baseline)
    return {
      periods: [],
      reason: "No start date or recorded payment establishes a review baseline.",
    };
  const changes = (plan.priceHistory || [])
    .filter((h) => h.cycle !== plan.cycle && isSubscriptionDate(h.date))
    .map((h) => h.date);
  if (changes.length)
    return {
      periods: [],
      reason:
        "Billing-cycle history changed; review payment history manually rather than infer old periods.",
    };
  const step = plan.cycle === "yearly" ? 12 : plan.cycle === "quarterly" ? 3 : 1;
  const [y, m, d] = plan.renewalDate.split("-").map(Number);
  const at = (offset: number) => {
    const date = new Date(Date.UTC(y, m - 1 + offset, 1, 12));
    date.setUTCDate(
      Math.min(
        d,
        new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate(),
      ),
    );
    return date.toISOString().slice(0, 10);
  };
  const periods: { start: string; end: string }[] = [];
  const monthIndex = (s: string) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7)) - 1;
  const maxOffset = Math.floor((monthIndex(today) - monthIndex(plan.renewalDate)) / step) * step;
  for (let n = 0; n < 12; n++) {
    const offset = maxOffset - n * step,
      start = at(offset),
      end = at(offset + step);
    if (start < baseline || start > today) continue;
    // Do not reconstruct billing across a recorded pause/cancellation/resumption.
    const lastStatus = (plan.statusHistory || [])
      .filter((s) => s.date <= start)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    if (lastStatus && lastStatus.status !== "active") continue;
    if (
      (plan.statusHistory || []).some(
        (s) => s.date >= start && s.date < end && s.status !== "active",
      )
    )
      continue;
    if (
      payments.some((p) => p.date >= start && p.date < end) ||
      (isSubscriptionDate(plan.lastPaidDate) &&
        plan.lastPaidDate >= start &&
        plan.lastPaidDate < end)
    )
      continue;
    periods.push({ start, end });
  }
  return {
    periods,
    reason:
      "Up to 12 recent cycles under the recorded current billing schedule; payments anywhere in a cycle count as evidence. Early payments and missing history may need manual review.",
  };
}
