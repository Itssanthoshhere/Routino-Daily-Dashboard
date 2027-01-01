import type { DashboardEvent } from "@/types/dashboard";
import type { TrackerExpense } from "@/types/trackers";
import type { CinemaOrderEvidence, ManualTrackerRecords } from "@/lib/manualTrackers";

export type CinemaReview = NonNullable<ManualTrackerRecords["cinemaReviews"]>[number];
export type CinemaVisit = NonNullable<ManualTrackerRecords["cinemaVisits"]>[number];

const cinemaWords = /\b(cinema|cinemas|theatre|theater|theatres|theaters)\b/i;

export function isCinemaExpense(expense: TrackerExpense): boolean {
  return cinemaWords.test(
    [expense.item, expense.category, expense.notes].filter(Boolean).join(" "),
  );
}

function validDate(year: number, month: number, day: number): string | null {
  if (year < 2000 || year > 2099 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

export function cinemaExpenseDate(expense: TrackerExpense): string | null {
  const raw = expense.dateStr.trim();
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return validDate(+iso[1], +iso[2], +iso[3]);
  const named = raw.match(/^(\d{1,2})[- ]([a-z]{3,9})[- ](\d{4})$/i);
  if (named) {
    const month =
      ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(
        named[2].slice(0, 3).toLowerCase(),
      ) + 1;
    return validDate(+named[3], month, +named[1]);
  }
  if (Number.isInteger(expense.month) && Number.isInteger(expense.day))
    return validDate(expense.year, expense.month!, expense.day!);
  return null;
}

export function cinemaEventDate(event: DashboardEvent): string | null {
  if (event.start?.date) {
    const match = event.start.date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return match ? validDate(+match[1], +match[2], +match[3]) : null;
  }
  if (!event.start?.dateTime) return null;
  const date = new Date(event.start.dateTime);
  return Number.isFinite(date.getTime())
    ? validDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
    : null;
}

export function isCinemaEvent(event: DashboardEvent): boolean {
  return event.status !== "cancelled" && cinemaWords.test(event.summary || "");
}

/** Only suggest a title if the calendar supplies more than a generic cinema label. */
export function cinemaEventTitle(event: DashboardEvent): string {
  const title = (event.summary || "").trim();
  const stripped = title
    .replace(/\b(cinema|cinemas|theatre|theater|theatres|theaters)\b/gi, "")
    .replace(/^[\s:|,·–—-]+|[\s:|,·–—-]+$/g, "")
    .trim();
  return stripped
    ? title
        .replace(/^(cinemas?|theatres?|theaters?)\s*[:|,·–—-]\s*/i, "")
        .replace(/\s+[:|,·–—-]?\s*(cinemas?|theatres?|theaters?)$/i, "")
        .trim()
    : "";
}

export function cinemaReviewMatches(review: CinemaReview, expense: TrackerExpense): boolean {
  return (
    review.dateStr === expense.dateStr &&
    review.item === expense.item &&
    review.amount === expense.amount
  );
}

/** Compare titles without language/format annotations from booking receipts. */
export function cinemaTitleKey(title: string): string {
  return title
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(new RegExp("[^\\p{L}\\p{N}]+", "gu"), " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function matchingCinemaVisit(
  order: CinemaOrderEvidence,
  visits: CinemaVisit[],
): CinemaVisit | null {
  const title = cinemaTitleKey(order.title);
  if (!title) return null;
  const matches = visits.filter(
    (visit) => visit.date === order.showDate && cinemaTitleKey(visit.title) === title,
  );
  return matches.length === 1 ? matches[0] : null;
}

export function matchingCinemaExpense(
  order: CinemaOrderEvidence,
  expenses: { key: string; expense: TrackerExpense }[],
): { key: string; expense: TrackerExpense } | null {
  const matches = expenses.filter(
    ({ expense }) =>
      isCinemaExpense(expense) &&
      [order.bookingDate, order.showDate].includes(cinemaExpenseDate(expense) || "") &&
      cinemaAmountMatches(expense.amount, order.paid),
  );
  return matches.length === 1 ? matches[0] : null;
}

/** Journals may record a receipt total rounded to the nearest rupee. */
export function cinemaAmountMatches(journalAmount: number, paid: number): boolean {
  return journalAmount === paid || journalAmount === Math.round(paid);
}
