import type { Subscription } from "@/types/subscriptions";
import { latestMonthlySubscriptionPayment } from "@/lib/subscriptionPaymentChange";
import { saveSubscriptionPrice } from "@/lib/subscriptionPriceHistory";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";

export function subscriptionRateReview(subscription: Subscription, today: string) {
  if (!isSubscriptionDate(today) || subscription.status !== "active") return null;
  const payment = latestMonthlySubscriptionPayment(subscription, today);
  if (!payment || Math.round(subscription.amount * 100) === Math.round(payment.amount * 100))
    return null;
  return {
    id: subscription.id,
    name: subscription.name,
    currency: subscription.currency,
    snapshot: JSON.stringify(subscription),
    paymentDate: payment.date,
    before: subscription.amount,
    after: payment.amount,
    annualBefore: (Math.round(subscription.amount * 100) * 12) / 100,
    annualAfter: (Math.round(payment.amount * 100) * 12) / 100,
  };
}
export type SubscriptionRateReview = NonNullable<ReturnType<typeof subscriptionRateReview>>;

/** Apply only after confirmation, using the latest complete collection and rate history path. */
export function applySubscriptionRateReview(
  subscriptions: Subscription[],
  review: SubscriptionRateReview,
  today: string,
): Subscription[] {
  const source = subscriptions.find((item) => item.id === review.id);
  if (!source || JSON.stringify(source) !== review.snapshot)
    throw new Error("This plan changed. Close this preview and review the latest details.");
  const current = subscriptionRateReview(source, today);
  if (!current || JSON.stringify(current) !== JSON.stringify(review))
    throw new Error("The latest eligible payment changed. Close this preview and review again.");
  const updated = saveSubscriptionPrice(source, { ...source, amount: current.after }, today);
  return subscriptions.map((item) => (item.id === source.id ? updated : item));
}
