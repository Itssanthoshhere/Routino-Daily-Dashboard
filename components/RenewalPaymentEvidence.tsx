"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Subscription } from "@/types/subscriptions";
import type { TrackerExpenseJournal } from "@/types/dashboard";
import {
  renewalEvidenceRows,
  reviewJournalEvidence,
  type JournalEvidenceReview,
} from "@/lib/renewalPaymentEvidence";

export function RenewalPaymentEvidence({
  subscription,
  subscriptions,
  journals,
  today,
  disabled,
  onLink,
  onFindReceipt,
}: {
  subscription: Subscription;
  subscriptions: Subscription[];
  journals: Record<string, TrackerExpenseJournal>;
  today: string;
  disabled?: boolean;
  onLink: (review: JournalEvidenceReview) => boolean | void;
  onFindReceipt: () => void;
}) {
  const [review, setReview] = useState<JournalEvidenceReview | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const rows = renewalEvidenceRows(subscription, subscriptions, journals, today);
  const pending = rows.filter((row) => row.needsReview).length;
  const current = review && rows.find((row) => row.payment.rowId === review.paymentId);
  const stale =
    !!review &&
    (JSON.stringify(subscription) !== review.snapshot ||
      !current?.candidates.some((c) => JSON.stringify(c) === JSON.stringify(review.candidate)));
  useEffect(() => {
    if (review && !dialog.current?.open) dialog.current?.showModal();
  }, [review]);
  if (!rows.length && !review) return null;
  const money = (amount: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: subscription.currency }).format(
      amount,
    );
  return (
    <details className="mt-3 min-w-0 rounded-xl border border-line p-3">
      <summary className="cursor-pointer text-xs font-semibold">
        Renewal payment evidence · {pending} to review
      </summary>
      <p className="mt-2 text-xs text-muted">
        Manually marked renewals need a receipt or a reviewed journal link. Missing evidence does
        not mean unpaid. Linking adds a reference only; payments and totals stay unchanged.
      </p>
      <ul className="mt-2 max-h-80 divide-y divide-line overflow-y-auto">
        {rows.map(({ payment, receipt, linked, candidates }, index) => (
          <li key={`${payment.rowId}-${index}`} className="py-3 text-xs">
            <p className="font-semibold">
              {payment.date} · {money(payment.amount)}
            </p>
            <p className="mt-1 text-muted">
              {receipt
                ? "Gmail receipt linked"
                : linked
                  ? `Journal linked · ${payment.journalEvidence!.journal}`
                  : payment.journalEvidence
                    ? "Saved journal link needs rechecking. Sync the source journal before reviewing."
                    : "No linked receipt or confirmed journal reference."}
            </p>
            {!receipt && !linked && (
              <>
                <p className="mt-1 text-muted">
                  {candidates.length
                    ? `${candidates.length} possible journal match${candidates.length === 1 ? "" : "es"}. Review the source before linking.`
                    : "No available exact match in loaded journals. Sync journals or use Gmail receipt review."}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {candidates.map((candidate) => (
                    <button
                      key={JSON.stringify([candidate.journal, candidate.rowId])}
                      type="button"
                      disabled={disabled}
                      className="btn-theme max-w-full break-words rounded-lg border border-line bg-white px-3 py-2 text-left text-xs"
                      onClick={() => {
                        setError("");
                        setReview(reviewJournalEvidence(subscription, payment.rowId, candidate));
                      }}
                    >
                      Review journal match · {candidate.journal} · {candidate.rowId}
                    </button>
                  ))}
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      {pending > 0 && (
        <button
          type="button"
          disabled={disabled}
          className="btn-theme mt-2 rounded-lg border border-line px-3 py-2 text-xs"
          onClick={onFindReceipt}
        >
          Find receipt in Gmail
        </button>
      )}
      {message && (
        <p role="status" className="mt-2 text-xs text-muted">
          {message}
        </p>
      )}
      <dialog
        ref={dialog}
        aria-labelledby={headingId}
        onClose={() => {
          setReview(null);
          setError("");
        }}
        className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-black/45"
      >
        <h4 id={headingId} className="text-sm font-semibold">
          Review journal evidence
        </h4>
        {review && (
          <>
            <p className="mt-3 break-words text-xs">
              {subscription.name} · {review.candidate.date} · {money(review.candidate.amount)}
            </p>
            <p className="mt-2 break-words text-xs text-muted">
              Journal {review.candidate.journal} · Row {review.candidate.rowId} ·{" "}
              {review.candidate.item}
            </p>
            {review.candidate.notes && (
              <p className="mt-2 whitespace-pre-wrap break-words text-xs text-muted">
                {review.candidate.notes}
              </p>
            )}
          </>
        )}
        <p className="mt-3 text-xs text-muted">
          Confirm only after checking that this journal entry is the same successful payment. This
          will not add, merge or delete payments, change totals, or edit the spreadsheet. If both
          entries are already counted separately, review the duplicate history separately.
        </p>
        {(stale || error) && (
          <p role="alert" className="mt-3 text-xs text-red-700">
            {stale ? "Records changed. Close this preview and review again." : error}
          </p>
        )}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="btn-theme rounded-lg border border-line px-3 py-2 text-xs"
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={disabled || stale || !review}
            className="btn-theme-primary rounded-lg bg-forest px-3 py-2 text-xs text-white disabled:opacity-50"
            onClick={() => {
              if (!review || disabled || stale) return;
              try {
                if (onLink(review) === false)
                  throw new Error("Link was not saved. Check tracker sync status and retry.");
                setMessage("Journal reference linked. Check sync status to confirm it is saved.");
                dialog.current?.close();
              } catch (failure) {
                setError(failure instanceof Error ? failure.message : "Could not save the link.");
              }
            }}
          >
            Confirm journal link
          </button>
        </div>
      </dialog>
    </details>
  );
}
