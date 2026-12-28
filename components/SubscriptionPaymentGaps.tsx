"use client";
import { subscriptionPaymentGaps } from "@/lib/paymentGaps";
import type { Subscription } from "@/types/subscriptions";
import { localDay } from "@/lib/taskDates";
export function SubscriptionPaymentGaps({ subscription }: { subscription: Subscription }) {
  const result = subscriptionPaymentGaps(subscription, localDay(new Date()));
  return (
    <details className="my-2 rounded-xl border border-line bg-white px-3 py-1 text-xs">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">
        Payment evidence gaps · {result.periods.length}
      </summary>
      <p className="my-2 text-muted">
        Missing recorded evidence does not mean unpaid. This review never adds payments or changes
        provider billing.
      </p>
      <p className="text-muted">{result.reason}</p>
      <ul className="mt-2 space-y-2">
        {result.periods.map((p) => (
          <li key={p.start} className="rounded-lg bg-amber-50 p-2">
            {p.start} → {p.end} (next cycle) · No payment recorded
          </li>
        ))}
      </ul>
      {!result.periods.length && (
        <p className="mt-2">No candidate gaps, or insufficient history to assess.</p>
      )}
    </details>
  );
}
