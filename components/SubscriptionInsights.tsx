"use client";
import { SubscriptionPaymentGaps } from "@/components/SubscriptionPaymentGaps";
import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { SubscriptionPanelHeading } from "./SubscriptionPanelHeading";
import type { Subscription } from "@/types/subscriptions";
import type { AirtelData } from "@/types/airtel";
import { monthOffset, paymentCalendarEvents } from "@/lib/paymentCalendar";
import { subscriptionPaymentChange } from "@/lib/subscriptionPaymentChange";
import { SubscriptionPaymentChange } from "@/components/SubscriptionPaymentChange";

export function SubscriptionInsights({
  subscriptions,
  airtel,
  onChange,
  disabled,
}: {
  subscriptions: Subscription[];
  airtel: AirtelData;
  onChange: (items: Subscription[]) => void;
  disabled: boolean;
}) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const [showAll, setShowAll] = useState(false);
  const events = [0, 1, 2]
    .flatMap((offset) =>
      paymentCalendarEvents(subscriptions, airtel, monthOffset(today.slice(0, 7), offset)),
    )
    .filter((item) => item.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const active = subscriptions.filter((item) => item.status === "active");
  return (
    <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
      <SubscriptionPanelHeading
        icon={<CalendarDays size={19} />}
        title="Upcoming payments & usage review"
        subtitle="Next three months · Recorded dates & projections"
      />
      <p className="mt-3 text-[11px] leading-relaxed text-muted">
        Next three months · projections are not payments. Bundled access has no separate charge.
      </p>
      <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto overscroll-contain">
        {(showAll ? events : events.slice(0, 6)).map((item) => (
          <li
            key={`${item.id}:${item.kind}:${item.date}`}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line px-3 py-2.5 text-xs"
          >
            <span className="rounded-md bg-stone-100 px-2 py-1 text-[10px] font-medium tabular-nums">
              {item.date}
            </span>
            <strong className="min-w-0 flex-1 break-words">{item.name}</strong>
            <span className="text-[11px] text-muted">
              {item.kind === "expiry"
                ? "Access ends"
                : `${item.projected ? "Projected" : "Recorded"} renewal · ${new Intl.NumberFormat("en-IN", { style: "currency", currency: item.currency }).format(item.amount || 0)}`}
            </span>
          </li>
        ))}
      </ul>
      {events.length > 6 && (
        <button
          className="btn-theme mt-2 min-h-11 rounded-lg px-2 text-xs text-forest"
          onClick={() => setShowAll(!showAll)}
        >
          {showAll ? "Show fewer" : "Show all upcoming dates"}
        </button>
      )}
      {!events.length && <p className="mt-3 text-xs text-muted">No upcoming recorded dates.</p>}
      <div className="mt-4 space-y-3 border-t border-line pt-4">
        <h5 className="text-xs font-semibold">Usage &amp; payment evidence</h5>
        {active.map((subscription) => {
          const history = subscription.priceHistory || [];
          const latest = history[history.length - 1];
          const previous =
            latest?.amount === subscription.amount &&
            latest.currency === subscription.currency &&
            latest.cycle === subscription.cycle
              ? history[history.length - 2]
              : latest;
          const paymentChange = subscriptionPaymentChange(subscription);
          const increase =
            !paymentChange &&
            previous &&
            previous.currency === subscription.currency &&
            previous.cycle === subscription.cycle &&
            subscription.cycle !== "bundled" &&
            subscription.amount > previous.amount
              ? subscription.amount - previous.amount
              : 0;
          return (
            <div
              key={subscription.id}
              className="rounded-xl border border-line bg-stone-50/60 p-3 text-xs"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <strong className="min-w-0 break-words">{subscription.name}</strong>
                <button
                  disabled={disabled || subscription.lastUsedDate === today}
                  className="btn-theme min-h-11 rounded-lg border border-line bg-white px-3 py-2 disabled:opacity-50"
                  onClick={() =>
                    onChange(
                      subscriptions.map((item) =>
                        item.id === subscription.id ? { ...item, lastUsedDate: today } : item,
                      ),
                    )
                  }
                >
                  {subscription.lastUsedDate === today ? "Used today" : "Used recently"}
                </button>
              </div>
              <div className="min-w-0">
                <SubscriptionPaymentGaps subscription={subscription} />
                {paymentChange && <SubscriptionPaymentChange subscription={subscription} />}
                {increase > 0 && (
                  <p className="mt-1 text-amber-800">
                    Price increased by{" "}
                    {new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: subscription.currency,
                    }).format(increase)}{" "}
                    per billing cycle versus the previous recorded rate.
                  </p>
                )}
                <p className="mt-1 text-muted">
                  {subscription.lastUsedDate
                    ? `Last marked used · ${subscription.lastUsedDate}`
                    : "Usage not recorded"}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
