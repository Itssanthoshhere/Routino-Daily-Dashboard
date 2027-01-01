"use client";
import { useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Film,
  ReceiptText,
  Ticket,
  Wallet,
} from "lucide-react";
import {
  cinemaAmountMatches,
  cinemaExpenseDate,
  cinemaReviewMatches,
  isCinemaExpense,
  type CinemaVisit,
} from "@/lib/cinemaTracker";
import type { ManualTrackerRecords } from "@/lib/manualTrackers";
import type { TrackersData } from "@/types/trackers";

type Props = {
  data: TrackersData;
  records?: ManualTrackerRecords;
  onChange?: (records: ManualTrackerRecords) => boolean;
};
const money = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateLabel = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
};

export function cinemaVisitEntries(data: TrackersData, records?: ManualTrackerRecords) {
  const expenses = Object.values(data.journals).flatMap((journal) =>
    journal.expenses
      .filter((expense) => (data.isLive || expense.id.startsWith("manual-")) && expense.amount > 0)
      .map((expense) => ({
        key: journal.key + ":" + expense.id,
        journalKey: journal.key,
        expense,
        date: cinemaExpenseDate(expense),
      })),
  );
  const reviews = records?.cinemaReviews || [];
  const expenseByKey = new Map(expenses.map((entry) => [entry.key, entry]));
  const visits = (records?.cinemaVisits || [])
    .map((visit) => {
      const candidate = visit.expenseKey ? expenseByKey.get(visit.expenseKey) : undefined;
      const expense =
        candidate &&
        (candidate.date === visit.date ||
          (!!visit.order && candidate.date === visit.order.bookingDate))
          ? candidate
          : undefined;
      const review = reviews.find((r) => r.id === visit.expenseKey && r.eventId === visit.id);
      const linked = !!(
        expense &&
        review &&
        cinemaReviewMatches(review, expense.expense) &&
        (!visit.order || cinemaAmountMatches(expense.expense.amount, visit.order.paid))
      );
      const status = linked
        ? ("linked" as const)
        : visit.expenseKey
          ? ("stale" as const)
          : visit.order
            ? ("receipt" as const)
            : ("unpriced" as const);
      return { visit, expense: linked ? expense : undefined, status };
    })
    .sort(
      (a, b) =>
        b.visit.date.localeCompare(a.visit.date) || a.visit.title.localeCompare(b.visit.title),
    );
  return { visits, expenses };
}

const statusLabels = {
  linked: "Journal linked",
  receipt: "Receipt only",
  stale: "Review link",
  unpriced: "Needs expense",
};
const statusClasses = {
  linked: "bg-emerald-50 text-emerald-800 border-emerald-200",
  receipt: "bg-sky-50 text-sky-800 border-sky-200",
  stale: "bg-amber-50 text-amber-900 border-amber-200",
  unpriced: "bg-slate-100 text-slate-700 border-slate-200",
};

export function CinemaVisits({ data, records, onChange }: Props) {
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("all");
  const [year, setYear] = useState("all");
  const [query, setQuery] = useState("");
  const { visits, expenses } = useMemo(() => cinemaVisitEntries(data, records), [data, records]);
  const years = Array.from(new Set(visits.map(({ visit }) => visit.date.slice(0, 4))))
    .sort()
    .reverse();
  const visible = visits.filter(
    ({ visit, status }) =>
      (filter === "all" || status === filter) &&
      (year === "all" || visit.date.startsWith(year)) &&
      (!query.trim() || visit.title.toLowerCase().includes(query.trim().toLowerCase())),
  );
  const savedVisits = records?.cinemaVisits || [];
  const reviews = records?.cinemaReviews || [];
  const link = (visit: CinemaVisit, key: string) => {
    if (!records || !onChange) return;
    const row = expenses.find(
      (e) =>
        e.key === key &&
        (e.date === visit.date || (!!visit.order && e.date === visit.order.bookingDate)) &&
        (!visit.order || cinemaAmountMatches(e.expense.amount, visit.order.paid)) &&
        isCinemaExpense(e.expense),
    );
    if (key && (!row || savedVisits.some((v) => v.id !== visit.id && v.expenseKey === key))) {
      setMessage("This expense is unavailable or already linked to another visit.");
      return;
    }
    const nextVisits = savedVisits.map((v) => {
      if (v.id !== visit.id) return v;
      const next = { ...v };
      if (key) next.expenseKey = key;
      else delete next.expenseKey;
      return next;
    });
    const nextReviews = reviews.filter(
      (r) => !(r.eventId === visit.id && r.id === visit.expenseKey) && r.id !== key,
    );
    if (row)
      nextReviews.push({
        id: row.key,
        journalKey: row.journalKey,
        expenseId: row.expense.id,
        dateStr: row.expense.dateStr,
        item: row.expense.item,
        amount: row.expense.amount,
        movieTitle: visit.title,
        eventId: visit.id,
      });
    setMessage(
      onChange({ ...records, cinemaVisits: nextVisits, cinemaReviews: nextReviews })
        ? "Visit link saved locally for sync."
        : "Could not save the link. Check tracker sync status.",
    );
  };
  return (
    <section className="space-y-4" aria-label="Cinema visits">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">
            Screening history
          </p>
          <h3 className="mt-1 text-xl font-bold text-ink">Your visits</h3>
          <p className="mt-1 text-sm text-muted">
            Each screening stays separate, even on the same day.
          </p>
        </div>
        <label className="text-xs font-semibold text-muted">
          Year
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="mt-1 block rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink"
          >
            <option value="all">All years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-white p-3">
        <label className="min-w-0 basis-full sm:flex-1 sm:basis-auto">
          <span className="sr-only">Search visits</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movie titles"
            className="w-full rounded-xl border border-line bg-[#fafaf8] px-3 py-2.5 text-sm text-ink"
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          <span className="sr-only">Filter by status</span>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink"
          >
            <option value="all">All statuses</option>
            {Object.entries(statusLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <span className="px-1 text-xs text-muted">{visible.length} visits</span>
      </div>
      {!visible.length && (
        <div className="rounded-2xl border border-dashed border-line bg-white p-6 text-sm text-muted">
          {visits.length
            ? "No visits match these filters."
            : "No cinema visits have been recorded yet. Review an expense to link a calendar screening."}
        </div>
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        {visible.map(({ visit, expense, status }) => {
          const options = expenses.filter(
            (e) =>
              isCinemaExpense(e.expense) &&
              (!visit.order || cinemaAmountMatches(e.expense.amount, visit.order.paid)) &&
              (e.date === visit.date || (!!visit.order && e.date === visit.order.bookingDate)) &&
              !savedVisits.some((v) => v.id !== visit.id && v.expenseKey === e.key),
          );
          return (
            <article
              key={visit.id}
              className="overflow-hidden rounded-2xl border border-line bg-white shadow-card"
            >
              <div className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#f1e6e8] text-[#942b43]">
                      <Film size={21} />
                    </span>
                    <div className="min-w-0">
                      <h4 className="break-words text-base font-bold text-ink">{visit.title}</h4>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                        <CalendarDays size={13} /> {dateLabel(visit.date)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusClasses[status]}`}
                  >
                    {statusLabels[status]}
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-[#f6f5f1] p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                      <Ticket size={14} /> Receipt paid
                    </p>
                    <p className="mt-1 font-bold text-ink">
                      {visit.order ? money(visit.order.paid) : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#f6f5f1] p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                      <Wallet size={14} /> Journal
                    </p>
                    <p className="mt-1 font-bold text-ink">
                      {expense ? money(expense.expense.amount) : "—"}
                    </p>
                  </div>
                </div>
                {visit.order && expense && visit.order.paid !== expense.expense.amount && (
                  <p className="mt-2 text-xs text-amber-800">
                    Receipt and journal differ by{" "}
                    {money(Math.abs(visit.order.paid - expense.expense.amount))}. Both values are
                    preserved.
                  </p>
                )}
              </div>
              <details className="border-t border-line bg-[#fbfbf8] px-4 py-3 sm:px-5">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-semibold text-ink">
                  <ReceiptText size={15} /> Receipt &amp; reconciliation{" "}
                  <ChevronDown size={14} className="ml-auto" />
                </summary>
                <div className="mt-3 space-y-3 text-xs text-muted">
                  {visit.order ? (
                    <dl className="grid grid-cols-2 gap-2">
                      <div>
                        <dt>Tickets</dt>
                        <dd className="font-semibold text-ink">{visit.order.quantity}</dd>
                      </div>
                      <div>
                        <dt>Booked</dt>
                        <dd className="font-semibold text-ink">
                          {dateLabel(visit.order.bookingDate)}
                        </dd>
                      </div>
                      <div>
                        <dt>Ticket price</dt>
                        <dd className="font-semibold text-ink">{money(visit.order.ticketPrice)}</dd>
                      </div>
                      <div>
                        <dt>Convenience fees</dt>
                        <dd className="font-semibold text-ink">{money(visit.order.fees)}</dd>
                      </div>
                    </dl>
                  ) : (
                    <p>No booking receipt recorded for this visit.</p>
                  )}
                  {status === "linked" && (
                    <p className="flex items-center gap-1.5 text-emerald-800">
                      <CheckCircle2 size={14} /> Linked to {expense?.journalKey} journal
                    </p>
                  )}
                  <label className="block font-semibold text-ink">
                    Journal expense
                    <select
                      value={status === "linked" ? visit.expenseKey || "" : ""}
                      onChange={(e) => link(visit, e.target.value)}
                      disabled={!onChange || !records}
                      className="mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-normal"
                    >
                      <option value="">No linked expense</option>
                      {options.map((e) => (
                        <option key={e.key} value={e.key}>
                          {e.date} · {e.expense.item} · {money(e.expense.amount)} · {e.journalKey}
                        </option>
                      ))}
                    </select>
                  </label>
                  {!options.length && (
                    <p>No eligible journal expense on the show or recorded booking date.</p>
                  )}
                </div>
              </details>
            </article>
          );
        })}
      </div>
      {message && (
        <p role="status" className="text-xs text-muted">
          {message}
        </p>
      )}
    </section>
  );
}
