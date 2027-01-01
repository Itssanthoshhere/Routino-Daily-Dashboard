"use client";
import { useContext, useMemo, useState, useSyncExternalStore } from "react";
import {
  Film,
  Check,
  AlertCircle,
  Ticket,
  ReceiptText,
  Wallet,
  Clapperboard,
  CalendarPlus,
} from "lucide-react";
import { CinemaVisits, cinemaVisitEntries } from "@/components/CinemaVisits";
import { AccountStorageContext } from "@/components/AccountStorage";
import { useCalendarHistory } from "@/hooks/useCalendarHistory";
import {
  cinemaEventDate,
  cinemaEventTitle,
  cinemaExpenseDate,
  cinemaReviewMatches,
  isCinemaEvent,
  isCinemaExpense,
  type CinemaReview,
} from "@/lib/cinemaTracker";
import type { ManualTrackerRecords } from "@/lib/manualTrackers";
import type { DashboardEvent } from "@/types/dashboard";
import type { TrackerExpense, TrackersData } from "@/types/trackers";

type Props = {
  data: TrackersData;
  records?: ManualTrackerRecords;
  events: DashboardEvent[];
  googleConnected: boolean;
  onChange?: (records: ManualTrackerRecords) => boolean;
};
type Row = { journalKey: string; expense: TrackerExpense; id: string; date: string | null };
const eventKey = (event: DashboardEvent) =>
  JSON.stringify([event.source || "", event.calendarId || "", event.id]);
const money = (amount: number) =>
  "₹" + amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const localDay = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
const subscribeLocalDay = (notify: () => void) => {
  let timer: ReturnType<typeof setTimeout>;
  const schedule = () => {
    clearTimeout(timer);
    const next = new Date();
    next.setHours(24, 0, 0, 0);
    timer = setTimeout(schedule, next.getTime() - Date.now() + 10);
    notify();
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") schedule();
  };
  schedule();
  window.addEventListener("focus", schedule);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    clearTimeout(timer);
    window.removeEventListener("focus", schedule);
    document.removeEventListener("visibilitychange", onVisible);
  };
};
const serverDay = () => "";

function ReviewForm({
  row,
  events,
  review,
  onSave,
  onRemove,
  onClose,
}: {
  row: Row;
  events: DashboardEvent[];
  review?: CinemaReview;
  onSave: (title: string, eventId?: string) => boolean;
  onRemove: () => boolean;
  onClose: () => void;
}) {
  const cinemaEvents = events.filter(isCinemaEvent);
  const suggestions = cinemaEvents.filter((event) => cinemaEventTitle(event));
  const initial =
    review?.eventId || (!review && suggestions.length === 1 ? eventKey(suggestions[0]) : "");
  const [selected, setSelected] = useState(initial);
  const [title, setTitle] = useState(
    review?.movieTitle ||
      (initial ? cinemaEventTitle(events.find((e) => eventKey(e) === initial) || { id: "" }) : ""),
  );
  const [error, setError] = useState("");
  return (
    <form
      className="mt-3 space-y-3 rounded-xl border border-line bg-[#f8f9f6] p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (onSave(title.trim(), selected || undefined)) onClose();
        else setError("Could not save this review. Check tracker sync status.");
      }}
    >
      <p className="text-xs text-muted">
        Confirm the recorded expense for {row.date || "the selected row"}. Calendar titles are
        suggestions; you can edit the movie name.
      </p>
      <label className="block text-xs font-semibold">
        Same-day calendar event
        <select
          className="mt-1 w-full rounded-lg border border-line bg-white p-2 text-sm"
          value={selected}
          onChange={(e) => {
            setSelected(e.target.value);
            const event = events.find((item) => eventKey(item) === e.target.value);
            if (event)
              setTitle(isCinemaEvent(event) ? cinemaEventTitle(event) : event.summary || "");
          }}
        >
          <option value="">No calendar link</option>
          {selected && !cinemaEvents.some((event) => eventKey(event) === selected) && (
            <option value={selected}>Previously linked event (unavailable)</option>
          )}
          {cinemaEvents.map((event) => (
            <option key={eventKey(event)} value={eventKey(event)}>
              {event.summary || "Untitled event"}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-xs font-semibold">
        Movie title (optional)
        <input
          className="mt-1 w-full rounded-lg border border-line bg-white p-2 text-sm"
          maxLength={300}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter the movie name"
        />
      </label>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          className="rounded-lg bg-forest px-3 py-2 text-xs font-semibold text-white"
        >
          Confirm review
        </button>
        <button
          type="button"
          className="rounded-lg border border-line px-3 py-2 text-xs"
          onClick={onClose}
        >
          Cancel
        </button>
        {review && (
          <button
            type="button"
            className="rounded-lg border border-line px-3 py-2 text-xs"
            onClick={() => {
              if (onRemove()) onClose();
              else setError("Could not remove this review. Check tracker sync status.");
            }}
          >
            Remove review
          </button>
        )}
      </div>
    </form>
  );
}

export function CinemaTracker({ data, records, events, googleConnected, onChange }: Props) {
  const account = useContext(AccountStorageContext);
  const archive = useCalendarHistory(account, googleConnected);
  const [journal, setJournal] = useState("regular");
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(50);
  const [editing, setEditing] = useState<string | null>(null);
  const [view, setView] = useState<"visits" | "expenses">("visits");
  const today = useSyncExternalStore(subscribeLocalDay, localDay, serverDay);
  const [candidateLimit, setCandidateLimit] = useState(10);
  const [candidateMessage, setCandidateMessage] = useState("");
  const visitEntries = useMemo(() => cinemaVisitEntries(data, records).visits, [data, records]);
  const receiptTotal = visitEntries.reduce((sum, { visit }) => sum + (visit.order?.paid || 0), 0);
  const receiptCount = visitEntries.filter(({ visit }) => !!visit.order).length;
  const linkedCount = visitEntries.filter(({ status }) => status === "linked").length;
  const reviews = useMemo(
    () => new Map((records?.cinemaReviews || []).map((r) => [r.id, r])),
    [records],
  );
  const byDate = useMemo(() => {
    const merged = new Map<string, DashboardEvent>();
    for (const event of [...archive.events, ...events])
      if (event.status !== "cancelled") merged.set(eventKey(event), event);
    const grouped = new Map<string, DashboardEvent[]>();
    for (const event of Array.from(merged.values())) {
      const date = cinemaEventDate(event);
      if (date) grouped.set(date, [...(grouped.get(date) || []), event]);
    }
    return grouped;
  }, [archive.events, events]);
  const candidates = useMemo(() => {
    const rawId = (id: string) => id.replace(/^history:[^:]+:/, "");
    const saved = new Set(
      (records?.cinemaVisits || []).map((visit) => {
        try {
          const parsed = JSON.parse(visit.id);
          return Array.isArray(parsed) && typeof parsed[2] === "string"
            ? rawId(parsed[2])
            : visit.id;
        } catch {
          return visit.id;
        }
      }),
    );
    const found = new Map<string, { date: string; event: DashboardEvent }>();
    for (const [date, list] of Array.from(byDate.entries())) {
      if (!today || date > today) continue;
      for (const event of list)
        if (isCinemaEvent(event) && !saved.has(rawId(event.id)))
          found.set(rawId(event.id), { date, event });
    }
    return Array.from(found.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [byDate, records, today]);
  const addVisit = (date: string, event: DashboardEvent) => {
    if (!onChange) {
      setCandidateMessage("Tracker storage is not ready. Try again after sync.");
      return;
    }
    const current = records || { expenses: [], readings: [] };
    const id = eventKey(event);
    const title = cinemaEventTitle(event) || "Cinema visit";
    const ok = onChange({
      ...current,
      cinemaVisits: [...(current.cinemaVisits || []), { id, date, title }],
    });
    setCandidateMessage(
      ok ? "Visit recorded. Link its expense in the screening card." : "Could not save this visit.",
    );
  };
  const journals = Object.values(data.journals).sort((a, b) => b.key.localeCompare(a.key));
  const rows = useMemo(() => {
    const result: Row[] = [];
    for (const source of Object.values(data.journals)) {
      if (journal === "regular" ? source.isPG || source.isFamPay : source.key !== journal) continue;
      for (const expense of source.expenses) {
        if (!data.isLive && !expense.id.startsWith("manual-")) continue;
        if (!Number.isFinite(expense.amount) || expense.amount <= 0) continue;
        const id = source.key + ":" + expense.id;
        if (!showAll && !isCinemaExpense(expense) && !reviews.has(id)) continue;
        if (
          query &&
          ![expense.item, expense.category, expense.notes, reviews.get(id)?.movieTitle]
            .join(" ")
            .toLowerCase()
            .includes(query.toLowerCase())
        )
          continue;
        result.push({ id, journalKey: source.key, expense, date: cinemaExpenseDate(expense) });
      }
    }
    return result.sort(
      (a, b) => (b.date || "").localeCompare(a.date || "") || a.id.localeCompare(b.id),
    );
  }, [data.journals, data.isLive, journal, showAll, query, reviews]);
  const cinemaRows = rows.filter((row) => isCinemaExpense(row.expense) || reviews.has(row.id));
  const verified = cinemaRows.filter((row) => {
    const review = reviews.get(row.id);
    return review && cinemaReviewMatches(review, row.expense);
  }).length;
  const saveReview = (row: Row, title: string, eventId?: string) => {
    if (
      !onChange ||
      row.id.length > 256 ||
      row.expense.id.length > 200 ||
      (eventId && eventId.length > 1000)
    )
      return false;
    const current = records || { expenses: [], readings: [] };
    const review: CinemaReview = {
      id: row.id,
      journalKey: row.journalKey,
      expenseId: row.expense.id,
      dateStr: row.expense.dateStr,
      item: row.expense.item,
      amount: row.expense.amount,
      movieTitle: title,
      ...(eventId ? { eventId } : {}),
    };
    return onChange({
      ...current,
      cinemaReviews: [...(current.cinemaReviews || []).filter((r) => r.id !== row.id), review],
    });
  };
  const removeReview = (id: string) =>
    !!(
      onChange &&
      records &&
      onChange({
        ...records,
        cinemaReviews: (records.cinemaReviews || []).filter((r) => r.id !== id),
      })
    );
  return (
    <section className="space-y-5">
      <header className="relative overflow-hidden rounded-[26px] border border-[#56303e] bg-gradient-to-br from-[#251d2a] via-[#482436] to-[#713146] p-5 text-white shadow-card sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-7 -top-12 h-48 w-48 rounded-full border-[24px] border-white/5 sm:h-64 sm:w-64"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-1 top-2 h-32 w-32 rounded-full border border-white/10 sm:h-44 sm:w-44"
        />
        <div className="relative">
          <div className="flex items-center gap-2 text-[#f2c47e]">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/15 bg-white/10">
              <Clapperboard size={19} />
            </span>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">
              Personal cinema ledger
            </span>
          </div>
          <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">Cinema tracker</h2>
          <p className="mt-1 max-w-xl text-sm text-[#eadce3]">
            Screenings, booking receipts and journal expenses in one place.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4">
            {[
              {
                label: "Screenings",
                value: String(visitEntries.length),
                icon: Film,
                caption: "Separate visits",
              },
              {
                label: "Receipt total",
                value: money(receiptTotal),
                icon: Ticket,
                caption: receiptCount + " receipts",
              },
              {
                label: "Journal linked",
                value: String(linkedCount),
                icon: ReceiptText,
                caption: "Matched expenses",
              },
              {
                label: "To reconcile",
                value: String(visitEntries.length - linkedCount),
                icon: Wallet,
                caption: "Unlinked or changed",
              },
            ].map(({ label, value, icon: Icon, caption }) => (
              <div
                key={label}
                className="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm sm:p-4"
              >
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#f2c47e]">
                  <Icon size={15} /> {label}
                </p>
                <p className="mt-2 break-words text-xl font-bold tabular-nums sm:text-2xl">
                  {value}
                </p>
                <p className="mt-1 text-[11px] text-[#eadce3]">{caption}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-[#eadce3]">
            Receipt totals include recorded booking receipts only.
          </p>
        </div>
      </header>
      <nav
        aria-label="Cinema tracker views"
        className="flex w-fit gap-1 rounded-2xl border border-line bg-white p-1 shadow-card"
      >
        {(
          [
            ["visits", "Screenings"],
            ["expenses", "Expense review"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={view === key}
            onClick={() => setView(key)}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${view === key ? "bg-forest text-white" : "text-muted hover:bg-[#f1f3ed] hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </nav>
      {view === "visits" && <CinemaVisits data={data} records={records} onChange={onChange} />}
      {view === "visits" && (
        <details className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-ink">
            <CalendarPlus size={18} /> Review calendar candidates
            <span className="ml-auto rounded-full bg-[#f1f3ed] px-2.5 py-1 text-xs text-muted">
              {candidates.length}
            </span>
          </summary>
          <p className="mt-2 text-xs text-muted">
            Past events with cinema, theatre or theater in the title. Record a visit only when you
            attended.
          </p>
          {!candidates.length && (
            <p className="mt-3 text-sm text-muted">
              No additional eligible calendar events are loaded.
            </p>
          )}
          <div className="mt-3 divide-y divide-line">
            {candidates.slice(0, candidateLimit).map(({ date, event }) => (
              <div key={eventKey(event)} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-ink">{event.summary}</p>
                  <p className="text-xs text-muted">{date}</p>
                </div>
                <button
                  type="button"
                  className="rounded-lg border border-line px-3 py-2 text-xs font-semibold hover:bg-[#f1f3ed]"
                  onClick={() => addVisit(date, event)}
                >
                  Record visit
                </button>
              </div>
            ))}
          </div>
          {candidates.length > candidateLimit && (
            <button
              type="button"
              className="mt-2 text-sm font-semibold text-forest underline"
              onClick={() => setCandidateLimit(candidateLimit + 10)}
            >
              Show more candidates
            </button>
          )}
          {candidateMessage && (
            <p role="status" className="mt-2 text-xs text-muted">
              {candidateMessage}
            </p>
          )}
          {googleConnected && (!archive.loaded || archive.error) && (
            <p className="mt-2 text-xs text-muted">
              {archive.error || "Calendar history is still loading."}
              {archive.error && (
                <button type="button" onClick={archive.retry} className="ml-2 underline">
                  Retry
                </button>
              )}
            </p>
          )}
        </details>
      )}
      {view === "expenses" && (
        <>
          <div className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
            <h3 className="text-xl font-bold text-ink">Expense review</h3>
            <p className="mt-1 text-sm text-muted">
              Compare recorded cinema charges with calendar events and booking evidence.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {[
                [
                  "Journal spend",
                  money(cinemaRows.reduce((sum, row) => sum + row.expense.amount, 0)),
                ],
                ["Expense rows", String(cinemaRows.length)],
                ["Reviewed", String(verified)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-[#f1f3ed] p-3">
                  <p className="text-xs text-muted">{label}</p>
                  <p className="font-bold text-ink">{value}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">
              Totals follow the filters below. FamPay and PG may overlap with yearly journals;
              select them individually.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <label className="text-xs font-semibold">
                Journal
                <select
                  className="mt-1 block rounded-xl border border-line bg-white px-3 py-2 text-sm"
                  value={journal}
                  onChange={(e) => {
                    setJournal(e.target.value);
                    setLimit(50);
                  }}
                >
                  <option value="regular">Yearly journals</option>
                  {journals.map((j) => (
                    <option key={j.key} value={j.key}>
                      {j.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="min-w-0 flex-1 text-xs font-semibold">
                Search expenses
                <input
                  className="mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setLimit(50);
                  }}
                  placeholder="Movie or expense"
                />
              </label>
            </div>
            <label className="mt-3 flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={showAll}
                onChange={(e) => {
                  setShowAll(e.target.checked);
                  setLimit(50);
                }}
              />
              Browse all expenses to identify untagged visits
            </label>
            {!googleConnected && (
              <p className="mt-3 text-xs text-muted">
                Connect Google Calendar to include saved calendar history.
              </p>
            )}
            {googleConnected && (!archive.loaded || archive.busy) && (
              <p role="status" className="mt-3 text-xs text-muted">
                Loading calendar history…
              </p>
            )}
            {archive.error && (
              <p className="mt-3 text-xs text-amber-800">
                {archive.error}{" "}
                <button type="button" className="underline" onClick={archive.retry}>
                  Retry
                </button>
              </p>
            )}
            {googleConnected &&
              archive.loaded &&
              (!archive.enrolled || !archive.coverage?.complete) && (
                <p className="mt-3 text-xs text-muted">Calendar history may be incomplete.</p>
              )}
            {!data.isLive && (
              <p className="mt-3 text-xs text-muted">
                Spreadsheet data is unavailable; only manual expenses are shown.
              </p>
            )}
          </div>
          {!rows.length && (
            <p className="rounded-xl border border-line bg-white p-4 text-sm text-muted">
              No matching expenses in this view. Browse all expenses to find an untagged visit.
            </p>
          )}
          {rows.slice(0, limit).map((row) => {
            const review = reviews.get(row.id);
            const valid = review && cinemaReviewMatches(review, row.expense);
            const sameDay = row.date ? byDate.get(row.date) || [] : [];
            const suggestions = sameDay.filter(isCinemaEvent);
            return (
              <article
                key={row.id}
                className="rounded-2xl border border-line bg-white p-4 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-ink">{row.expense.item}</h3>
                    <p className="text-xs text-muted">
                      {row.date || "Date unavailable"} · {row.journalKey} · {row.expense.category}
                    </p>
                  </div>
                  <span className="font-bold text-ink">{money(row.expense.amount)}</span>
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                  {valid ? (
                    <>
                      <Check size={14} /> Verified
                      {review.movieTitle ? " · " + review.movieTitle : ""}
                    </>
                  ) : (
                    <>
                      <AlertCircle size={14} />{" "}
                      {review ? "Expense changed · review again" : "Needs review"}
                    </>
                  )}
                </p>
                {!valid && suggestions.length > 0 && (
                  <p className="mt-1 text-xs text-muted">
                    Calendar candidates · {suggestions.map((e) => e.summary).join(" / ")}
                  </p>
                )}
                <button
                  type="button"
                  className="mt-3 rounded-lg border border-line px-3 py-2 text-xs font-semibold"
                  onClick={() => setEditing(editing === row.id ? null : row.id)}
                >
                  {editing === row.id ? "Close review" : valid ? "Edit review" : "Review expense"}
                </button>
                {editing === row.id && (
                  <ReviewForm
                    key={row.id}
                    row={row}
                    events={sameDay}
                    review={valid ? review : undefined}
                    onSave={(title, eventId) => saveReview(row, title, eventId)}
                    onRemove={() => removeReview(row.id)}
                    onClose={() => setEditing(null)}
                  />
                )}
              </article>
            );
          })}
          {rows.length > limit && (
            <button
              type="button"
              className="rounded-lg border border-line bg-white px-4 py-2 text-sm"
              onClick={() => setLimit(limit + 50)}
            >
              Show more
            </button>
          )}
        </>
      )}
    </section>
  );
}
