"use client";

import { useState, type ReactNode } from "react";
import { CalendarClock } from "lucide-react";
import type { Subscription } from "@/types/subscriptions";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";

export function SubscriptionRenewalDecision({
  subscription: s,
  today,
  disabled,
  onDecision,
  children,
}: {
  subscription: Subscription;
  today: string;
  disabled?: boolean;
  onDecision: (
    decision: NonNullable<Subscription["renewalDecision"]>,
    reason: string,
  ) => boolean | void;
  children: ReactNode;
}) {
  const [reason, setReason] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const money = (amount: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: s.currency }).format(amount);
  // Journal payments and invoices can describe the same charges; never combine them.
  const payments = [...(s.payments?.length ? s.payments : s.billingHistory || [])]
    .filter(
      (payment) =>
        isSubscriptionDate(payment.date) &&
        payment.date <= today &&
        Number.isFinite(payment.amount) &&
        payment.amount > 0,
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);
  const decision = s.renewalDecision || "later";
  const previousRenewal = !!s.renewalDecisionDate && s.renewalDecisionDate !== s.renewalDate;
  return (
    <section
      aria-label={`Renewal decision for ${s.name}`}
      className="mt-3 min-w-0 overflow-hidden rounded-2xl border border-line bg-stone-50/50"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-3 py-3 sm:px-4">
        <h5 className="inline-flex items-center gap-2 text-xs font-semibold text-ink">
          <CalendarClock size={16} aria-hidden="true" className="text-forest" />
          Before your next renewal
        </h5>
        <p className="rounded-full bg-stone-100 px-2.5 py-1.5 text-[10px] font-medium text-muted">
          {s.renewalDate
            ? `${s.renewalDate < today ? "Overdue" : "Renewal"} · ${s.renewalDate}`
            : "Renewal date unconfirmed"}
        </p>
      </div>
      <div className="grid gap-3 p-3 sm:p-4 lg:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-line bg-white p-3">
          <p className="text-xs text-ink">
            Saved price ·{" "}
            <strong>
              {money(s.amount)} /{" "}
              {s.cycle === "yearly" ? "year" : s.cycle === "quarterly" ? "3 months" : "month"}
            </strong>
          </p>
          <div className="mt-3 text-xs">
            <p className="font-medium text-ink">Recent recorded payments</p>
            {payments.length ? (
              <ul className="mt-2 space-y-1.5 text-muted">
                {payments.map((payment, index) => (
                  <li
                    key={`${payment.date}-${index}`}
                    className="flex flex-wrap justify-between gap-x-3 rounded-lg bg-stone-50 px-2 py-1.5 tabular-nums"
                  >
                    <span>{payment.date}</span>
                    <span>{money(payment.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-muted">No dated payments recorded yet.</p>
            )}
          </div>
        </div>
        <div className="min-w-0 space-y-2">{children}</div>
      </div>
      <div className="border-t border-line p-3 sm:p-4">
        <p className="text-xs font-medium text-ink">Your renewal choice</p>
        {previousRenewal && (
          <p className="mt-1 text-xs text-amber-800">
            This choice was recorded for {s.renewalDecisionDate}. Review it for the current renewal.
          </p>
        )}
        <label className="mt-2 block text-xs">
          Decision reason (optional)
          <textarea
            aria-label={`Decision reason for ${s.name}`}
            rows={2}
            placeholder="Optional note for this renewal…"
            maxLength={1000}
            value={reason ?? s.renewalDecisionReason ?? ""}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1 min-h-14 w-full rounded-xl border border-line bg-white p-2 text-base sm:text-xs"
          />
        </label>
        <div role="group" aria-label="Renewal choice" className="mt-2 flex flex-wrap gap-2">
          {(
            [
              ["keep", "Keep"],
              ["cancel", "Cancel before renewal"],
              ["later", "Decide later"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              disabled={
                disabled ||
                (decision === value &&
                  !previousRenewal &&
                  (reason ?? s.renewalDecisionReason ?? "") === (s.renewalDecisionReason ?? ""))
              }
              aria-pressed={decision === value}
              className={`btn-theme min-h-11 rounded-lg border px-3 py-2 text-xs disabled:opacity-60 ${decision === value ? "border-forest bg-forest/5 font-semibold text-forest" : "border-line bg-white text-ink"}`}
              onClick={() => {
                setError("");
                setFeedback("");
                try {
                  if (onDecision(value, (reason ?? s.renewalDecisionReason ?? "").trim()) === false)
                    throw new Error(
                      "Choice was not saved. Check tracker sync status and try again.",
                    );
                  setFeedback("Choice updated. Check sync status to confirm it is saved.");
                } catch (failure) {
                  setError(
                    failure instanceof Error ? failure.message : "Could not save this choice.",
                  );
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          {decision === "cancel"
            ? `Cancel directly with the provider${s.cancellationDeadline ? ` by ${s.cancellationDeadline}` : " before renewal"}. This choice does not stop billing or change plan status.`
            : "Planning only. Your choice does not renew the plan, record a payment or change provider billing."}
        </p>
        <details className="mt-3 rounded-xl border border-line bg-white px-3 text-xs">
          <summary className="min-h-11 cursor-pointer py-3">
            Decision history ({s.decisionHistory?.length || 0})
          </summary>
          <p className="my-2 text-muted">
            Recorded choices only. Earlier reasons are unknown; decisions do not change billing.
          </p>
          <ol className="max-h-48 space-y-2 overflow-auto">
            {[...(s.decisionHistory || [])].reverse().map((entry) => (
              <li key={entry.id} className="rounded-lg border border-line p-2">
                <strong>{entry.decision}</strong> · {entry.renewalDate || "Renewal date unknown"}
                <p>{new Date(entry.at).toLocaleString()}</p>
                <p className="mt-1 whitespace-pre-wrap break-words">
                  {entry.reason || "No reason recorded"}
                </p>
              </li>
            ))}
          </ol>
        </details>
        {error && (
          <p role="alert" className="mt-2 text-xs text-red-700">
            {error}
          </p>
        )}
        {feedback && (
          <p role="status" className="mt-2 text-xs text-muted">
            {feedback}
          </p>
        )}
      </div>
    </section>
  );
}
