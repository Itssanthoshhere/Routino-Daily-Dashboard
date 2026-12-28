import type { Subscription } from "@/types/subscriptions";

type Payment = { date: string; amount: number };
const validDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;

function monthlyPaymentMonths(subscription: Subscription, today?: string) {
  if (subscription.cycle !== "monthly") return null;
  if (
    subscription.priceHistory?.some(
      (rate) => rate.currency !== subscription.currency || rate.cycle !== "monthly",
    )
  )
    return null;
  const now = new Date();
  const through =
    today ||
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const rows: Payment[] = subscription.payments?.length
    ? subscription.payments
    : subscription.billingHistory || [];
  const months = new Map<string, Payment[]>();
  for (const payment of rows) {
    if (
      !validDate(payment.date) ||
      payment.date > through ||
      !Number.isFinite(payment.amount) ||
      payment.amount <= 0
    )
      continue;
    const cents = Math.round(payment.amount * 100);
    if (
      !Number.isSafeInteger(cents) ||
      cents <= 0 ||
      Math.abs(payment.amount * 100 - cents) > 0.000001
    )
      continue;
    const key = payment.date.slice(0, 7);
    months.set(key, [...(months.get(key) || []), { date: payment.date, amount: cents / 100 }]);
  }
  return Array.from(months.entries()).sort(([a], [b]) => b.localeCompare(a));
}

/** Only a single unambiguous amount in the latest recorded month qualifies. */
export function latestMonthlySubscriptionPayment(
  subscription: Subscription,
  today?: string,
): Payment | null {
  const payments = monthlyPaymentMonths(subscription, today)?.[0]?.[1];
  if (!payments?.length || new Set(payments.map((payment) => payment.amount)).size !== 1)
    return null;
  return [...payments].sort((a, b) => b.date.localeCompare(a.date))[0];
}

/** Read-only observations, not a provider price announcement or a plan rewrite. */
export function subscriptionPaymentChange(subscription: Subscription, today?: string) {
  const ordered = monthlyPaymentMonths(subscription, today);
  if (!ordered) return null;
  let current: Payment | null = null;
  let firstRecordedDate = "";
  for (const [, payments] of ordered) {
    // Conflicting charges in one month do not establish a single monthly rate.
    if (new Set(payments.map((payment) => payment.amount)).size !== 1) return null;
    const sorted = [...payments].sort((a, b) => a.date.localeCompare(b.date));
    const last = sorted[sorted.length - 1];
    if (!current) current = last;
    if (last.amount === current.amount) {
      firstRecordedDate = sorted[0].date;
      continue;
    }
    const difference = (Math.round(current.amount * 100) - Math.round(last.amount * 100)) / 100;
    return {
      current,
      previous: last,
      firstRecordedDate,
      difference,
      percent: (difference / last.amount) * 100,
    };
  }
  return null;
}
