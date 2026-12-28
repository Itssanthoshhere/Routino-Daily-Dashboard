import type { Subscription } from "@/types/subscriptions";
import type { TrackerExpenseJournal } from "@/types/dashboard";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";

type Journals = Record<string, TrackerExpenseJournal>;
type Payment = NonNullable<Subscription["payments"]>[number];
export type JournalEvidenceCandidate = {
  journal: string;
  rowId: string;
  date: string;
  amount: number;
  item: string;
  notes: string;
};
export type JournalEvidenceReview = {
  subscriptionId: string;
  paymentId: string;
  snapshot: string;
  candidate: JournalEvidenceCandidate;
};
const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
const cents = (amount: number) => Math.round(amount * 100);
const validAmount = (amount: number) =>
  Number.isFinite(amount) &&
  amount > 0 &&
  Number.isSafeInteger(cents(amount)) &&
  Math.abs(amount * 100 - cents(amount)) < 1e-6;
export const hasReceiptEvidence = (payment: Payment) =>
  /https:\/\/mail\.google\.com\/mail\/u\/\d+\/#all\/[a-zA-Z0-9_-]+(?:\s|$)/.test(payment.notes);

function journalCandidates(
  s: Subscription,
  p: Payment,
  journals: Journals,
): JournalEvidenceCandidate[] {
  if (s.currency !== "INR") return [];
  return Object.entries(journals)
    .filter(
      ([key, journal]) =>
        /^20\d{2}(?:-fampay)?$/.test(key) &&
        journal.journalSync !== "stale" &&
        journal.journalSync !== "unavailable",
    )
    .flatMap(([journal, data]) =>
      data.expenses.flatMap((row) => {
        const date =
          row.year && row.month && row.day
            ? `${row.year}-${String(row.month).padStart(2, "0")}-${String(row.day).padStart(2, "0")}`
            : /^\d{4}-\d{2}-\d{2}$/.test(row.dateStr)
              ? row.dateStr
              : "";
        return isSubscriptionDate(date) &&
          date === p.date &&
          validAmount(row.amount) &&
          cents(row.amount) === cents(p.amount) &&
          normalize(row.item) === normalize(s.name) &&
          row.id
          ? [
              {
                journal,
                rowId: row.id,
                date,
                amount: row.amount,
                item: row.item,
                notes: row.notes || "",
              },
            ]
          : [];
      }),
    );
}
function sourceUsed(subscriptions: Subscription[], candidate: JournalEvidenceCandidate) {
  return subscriptions.some((s) =>
    s.payments?.some(
      (p) =>
        (p.journalEvidence?.journal === candidate.journal &&
          p.journalEvidence.rowId === candidate.rowId) ||
        (p.journal === candidate.journal && p.rowId === candidate.rowId),
    ),
  );
}

/** An unmatched manual record is not proof that a bill is unpaid. */
export function renewalEvidenceRows(
  s: Subscription,
  subscriptions: Subscription[],
  journals: Journals,
  today: string,
) {
  if (s.cycle === "bundled") return [];
  return (s.payments || [])
    .filter(
      (p) =>
        p.journal === "Recorded payment" &&
        isSubscriptionDate(p.date) &&
        p.date <= today &&
        validAmount(p.amount),
    )
    .map((payment) => {
      const receipt = hasReceiptEvidence(payment);
      const evidence = payment.journalEvidence;
      const matches = journalCandidates(s, payment, journals);
      const linked =
        !!evidence &&
        matches.some((c) => c.journal === evidence.journal && c.rowId === evidence.rowId);
      const candidates =
        receipt || evidence ? [] : matches.filter((c) => !sourceUsed(subscriptions, c));
      return { payment, receipt, linked, needsReview: !receipt && !linked, candidates };
    });
}

export function reviewJournalEvidence(
  s: Subscription,
  paymentId: string,
  candidate: JournalEvidenceCandidate,
): JournalEvidenceReview {
  return { subscriptionId: s.id, paymentId, snapshot: JSON.stringify(s), candidate };
}
export function linkRenewalJournalEvidence(
  subscriptions: Subscription[],
  journals: Journals,
  review: JournalEvidenceReview,
  today: string,
): Subscription[] {
  const source = subscriptions.find((s) => s.id === review.subscriptionId);
  if (!source || JSON.stringify(source) !== review.snapshot)
    throw new Error("This subscription changed. Close the preview and review again.");
  const rows = renewalEvidenceRows(source, subscriptions, journals, today).filter(
    (row) => row.payment.rowId === review.paymentId,
  );
  if (
    rows.length !== 1 ||
    !rows[0].candidates.some(
      (candidate) => JSON.stringify(candidate) === JSON.stringify(review.candidate),
    )
  )
    throw new Error(
      "This payment or journal entry changed, is already linked, or is unavailable. Review again after syncing.",
    );
  const candidate = review.candidate;
  if (
    journalCandidates(source, rows[0].payment, journals).filter(
      (c) => c.journal === candidate.journal && c.rowId === candidate.rowId,
    ).length !== 1
  )
    throw new Error("The journal reference is ambiguous. Review the source records first.");
  return subscriptions.map((s) =>
    s.id !== source.id
      ? s
      : {
          ...s,
          payments: s.payments!.map((p) =>
            p === rows[0].payment
              ? { ...p, journalEvidence: { journal: candidate.journal, rowId: candidate.rowId } }
              : p,
          ),
        },
  );
}
