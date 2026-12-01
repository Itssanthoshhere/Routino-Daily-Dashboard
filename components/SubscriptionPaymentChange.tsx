import type { Subscription } from "@/types/subscriptions";
import { subscriptionPaymentChange } from "@/lib/subscriptionPaymentChange";

export function SubscriptionPaymentChange({ subscription }: { subscription: Subscription }) {
  const change = subscriptionPaymentChange(subscription);
  if (!change) return null;
  const money = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: subscription.currency }).format(amount);
  return <div className="mt-2 rounded-lg border border-line bg-[#fafbf8] p-3 text-xs">
    <p className="font-semibold text-ink">Recorded monthly charge · {money(change.previous.amount)} → {money(change.current.amount)}</p>
    <p className="mt-1 text-muted">{change.difference > 0 ? "Up" : "Down"} {money(Math.abs(change.difference))} ({Math.abs(change.percent).toFixed(1)}%) versus the previous recorded rate.</p>
    <p className="mt-1 text-muted">New amount first recorded {change.firstRecordedDate} · latest payment {change.current.date}. Based on recorded payments, not a confirmed provider price-change date.</p>
    {Math.round(subscription.amount * 100) !== Math.round(change.current.amount * 100) && <p className="mt-1 text-amber-800">Saved plan rate is {money(subscription.amount)}. Edit the plan if future estimates should use the latest charge.</p>}
  </div>;
}
