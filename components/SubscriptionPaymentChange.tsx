"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Subscription } from "@/types/subscriptions";
import { subscriptionPaymentChange } from "@/lib/subscriptionPaymentChange";
import { subscriptionRateReview, type SubscriptionRateReview } from "@/lib/subscriptionRateUpdate";
import { localDay } from "@/lib/taskDates";

export function SubscriptionPaymentChange({
  subscription,
  disabled = false,
  onApplyPrice,
}: {
  subscription: Subscription;
  disabled?: boolean;
  onApplyPrice?: (review: SubscriptionRateReview) => void;
}) {
  const [review, setReview] = useState<SubscriptionRateReview | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const proposal = onApplyPrice ? subscriptionRateReview(subscription, localDay(new Date())) : null;
  const stale = !!review && (!proposal || JSON.stringify(proposal) !== JSON.stringify(review));
  useEffect(() => {
    if (review && !dialog.current?.open) dialog.current?.showModal();
  }, [review]);
  const change = subscriptionPaymentChange(subscription);
  if (!change && !proposal && !review && !message) return null;
  const money = (amount: number, currency = subscription.currency) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(amount);
  return (
    <>
      <div className="mt-2 rounded-lg border border-line bg-[#fafbf8] p-3 text-xs">
        {change && (
          <>
            <p className="font-semibold text-ink">
              Recorded monthly charge · {money(change.previous.amount)} →{" "}
              {money(change.current.amount)}
            </p>
            <p className="mt-1 text-muted">
              {change.difference > 0 ? "Up" : "Down"} {money(Math.abs(change.difference))} (
              {Math.abs(change.percent).toFixed(1)}%) versus the previous recorded rate.
            </p>
            <p className="mt-1 text-muted">
              New amount first recorded {change.firstRecordedDate} · latest payment{" "}
              {change.current.date}. Based on recorded payments, not a confirmed provider
              price-change date.
            </p>
          </>
        )}
        {!change && proposal && (
          <p className="font-semibold text-ink">
            Latest recorded monthly charge · {money(proposal.after)} on {proposal.paymentDate}
          </p>
        )}
        {(proposal ||
          (change &&
            Math.round(subscription.amount * 100) !== Math.round(change.current.amount * 100))) && (
          <p className="mt-1 text-amber-800">
            Saved plan rate is {money(subscription.amount)}. Review before using the latest charge
            for future estimates.
          </p>
        )}
        {proposal && (
          <button
            type="button"
            disabled={disabled}
            className="btn-theme mt-3 rounded-lg border border-line bg-white px-3 py-2 font-semibold disabled:opacity-50"
            onClick={() => {
              setError("");
              setReview(proposal);
            }}
          >
            Use latest payment as plan price
          </button>
        )}
        {message && (
          <p role="status" className="mt-2 text-muted">
            {message}
          </p>
        )}
      </div>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClose={() => {
          setReview(null);
          setError("");
        }}
        className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-black/45 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 id={titleId} className="text-base font-semibold">
            Review {review?.name || subscription.name} price
          </h3>
          <button
            type="button"
            aria-label="Close price review"
            className="btn-theme-quiet shrink-0 rounded-lg px-3 py-2 text-xs"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
        <p id={descriptionId} className="mt-2 text-xs text-muted">
          Use the recorded payment from {review?.paymentDate} as this active monthly plan’s future
          price. This does not change provider billing.
        </p>
        {review && (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="min-w-0 rounded-xl border border-line p-3 text-xs">
                <p className="text-muted">Monthly estimate</p>
                <p className="mt-1 break-words font-semibold">
                  {money(review.before, review.currency)} → {money(review.after, review.currency)}
                </p>
              </div>
              <div className="min-w-0 rounded-xl border border-line p-3 text-xs">
                <p className="text-muted">Yearly equivalent</p>
                <p className="mt-1 break-words font-semibold">
                  {money(review.annualBefore, review.currency)} →{" "}
                  {money(review.annualAfter, review.currency)}
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted">
              Records today’s confirmed plan rate. Existing payments, renewal dates, documents and
              other plans stay unchanged. Budget and spending forecasts will use the updated rate
              after confirmation.
            </p>
          </>
        )}
        {(stale || error) && (
          <p role="alert" className="mt-3 text-xs text-amber-900">
            {stale
              ? "This plan or eligible payment changed. Close this preview and review again."
              : error}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="btn-theme rounded-lg border border-line px-4 py-2 text-xs"
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={disabled || stale || !review || !onApplyPrice}
            className="btn-theme-primary rounded-lg bg-forest px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            onClick={() => {
              if (!review || !onApplyPrice || disabled || stale) return;
              try {
                onApplyPrice(review);
                setMessage("Plan price updated. Check sync status to confirm it is saved.");
                dialog.current?.close();
              } catch (failure) {
                setError(
                  failure instanceof Error
                    ? failure.message
                    : "Could not update the plan price. Check sync status and try again.",
                );
              }
            }}
          >
            Confirm plan price
          </button>
        </div>
      </dialog>
    </>
  );
}
