"use client";
import { monthlyReviewMarkdown } from "@/lib/reviewExport";
import { ReviewExportButton } from "@/components/ReviewExportButton";

import { useEffect, useState } from "react";
import { useLocalDay } from "@/hooks/useLocalDay";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Flame,
  Timer,
  Wallet,
} from "lucide-react";
import type { Task, Habit } from "@/types/dashboard";
import type { FocusRecord } from "@/lib/focusWorkspace";
import type { TrackerExpenseJournal } from "@/types/trackers";
import { localDay } from "@/lib/taskDates";
import { monthlyReview } from "@/lib/monthlyReview";

const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount);

export function MonthlyReview({
  tasks,
  focus,
  habits,
  journals,
}: {
  tasks: Task[];
  focus: FocusRecord[];
  habits: Habit[];
  journals: Record<string, TrackerExpenseJournal>;
}) {
  const calendarDate = useLocalDay();
  const current = localDay(calendarDate).slice(0, 7);
  const [month, setMonth] = useState(current);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setMonth(localDay(new Date()).slice(0, 7));
    setHydrated(true);
  }, []);
  const review = monthlyReview(
    tasks,
    focus,
    habits,
    journals,
    month,
    hydrated ? new Date() : calendarDate,
  );
  const monthLabel = review
    ? new Intl.DateTimeFormat("en", { month: "short", year: "numeric" }).format(
        new Date(`${month}-01T12:00:00`),
      )
    : "Choose month";
  const stats = review
    ? [
        {
          label: "Dated completed tasks",
          value: review.completed,
          icon: CheckCircle2,
          tone: "bg-emerald-50 text-emerald-700",
        },
        {
          label: "Recorded focus minutes",
          value: review.minutes,
          icon: Clock3,
          tone: "bg-sky-50 text-sky-700",
        },
        {
          label: "Completed timer sessions",
          value: review.sessions,
          icon: Timer,
          tone: "bg-violet-50 text-violet-700",
        },
        {
          label: "Recorded habit check-ins",
          value: review.checkins,
          icon: Flame,
          tone: "bg-amber-50 text-amber-800",
        },
      ]
    : [];

  return (
    <details className="group/monthly mb-5 min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl p-4 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/50 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest/10 text-forest">
          <CalendarDays size={19} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">Monthly review</span>
          <span className="mt-0.5 block text-[11px] text-muted">
            Progress, focus &amp; spending
          </span>
        </span>
        <span className="shrink-0 rounded-full border border-line bg-stone-50 px-2 py-1 text-[10px] font-medium text-muted">
          {monthLabel}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-muted transition-transform group-open/monthly:rotate-180 motion-reduce:transition-none"
        />
      </summary>

      <div className="border-t border-line p-3 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-semibold text-ink">A look back at your month</h3>
            <p className="mt-1 text-[10px] text-muted">Recorded activity · read-only</p>
          </div>
          <label className="flex max-w-full flex-wrap items-center gap-2 text-[11px] text-muted">
            Review month
            <input
              aria-label="Review month"
              type="month"
              max={current}
              value={month}
              onChange={(event) => setMonth(event.target.value)}
              className="min-h-11 min-w-0 max-w-full rounded-xl border border-line bg-white px-3 py-2 text-xs text-ink"
            />
          </label>
        </div>
        {review ? (
          <>
            <ReviewExportButton
              kind="monthly"
              filename={`routino-monthly-review-${month}.md`}
              content={() => monthlyReviewMarkdown(review, month)}
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
              {stats.map(({ label, value, icon: Icon, tone }) => (
                <div key={label} className="min-w-0 rounded-xl border border-line bg-[#fafbf8] p-3">
                  <span className={`mb-3 grid h-7 w-7 place-items-center rounded-lg ${tone}`}>
                    <Icon size={15} aria-hidden="true" />
                  </span>
                  <strong className="block text-xl font-bold tabular-nums text-ink">{value}</strong>
                  <p className="mt-1 text-[10px] leading-relaxed text-muted">{label}</p>
                </div>
              ))}
            </div>

            <section
              className="mt-4 rounded-xl border border-line p-3 sm:p-4"
              aria-label="Monthly journal spending"
            >
              <div className="mb-3 flex items-center gap-2">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-forest/5 text-forest">
                  <Wallet size={16} aria-hidden="true" />
                </span>
                <div>
                  <h4 className="text-xs font-semibold text-ink">Spending by journal</h4>
                  <p className="mt-0.5 text-[10px] text-muted">
                    Ledger debits · credits excluded · INR
                  </p>
                </div>
              </div>
              <ul className="space-y-2">
                {review.spending.map((row) => (
                  <li key={row.key} className="rounded-xl bg-[#f6f7f2] p-3">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                      <div className="min-w-0">
                        <strong className="block break-words text-xs font-semibold text-ink">
                          {row.title}
                        </strong>
                        <p className="mt-1 text-[10px] text-muted">
                          {row.status === "unavailable"
                            ? "Ledger unavailable"
                            : row.rows
                              ? `${row.rows} ${row.rows === 1 ? "row" : "rows"} · ${row.status}`
                              : "No dated ledger rows loaded"}
                        </p>
                      </div>
                      {row.status !== "unavailable" && row.rows > 0 && (
                        <span className="text-sm font-bold tabular-nums text-ink">
                          {money(row.amount)}
                        </span>
                      )}
                    </div>
                    {row.summary !== undefined && (
                      <p className="mt-2 border-t border-line pt-2 text-[10px] text-muted">
                        Summary sheet month: {money(row.summary)} · {row.summaryStatus}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              {!review.spending.length && (
                <p className="rounded-lg bg-stone-50 p-3 text-[11px] leading-relaxed text-muted">
                  No journals loaded for this year. Sync Expenses &amp; Budget to load them.
                </p>
              )}
              <details className="mt-2 text-[10px] text-muted">
                <summary className="min-h-9 cursor-pointer py-2">About journal totals</summary>
                <p className="leading-relaxed">
                  Loaded monthly ledger debits; credits excluded. Journals stay separate to avoid
                  double counting. Summary pivots can use different ranges or filters. Current-month
                  ledger totals include any future-dated rows already recorded in that month.
                </p>
              </details>
            </section>

            <details className="mt-3 text-[10px] text-muted">
              <summary className="min-h-9 cursor-pointer py-2">How this is counted</summary>
              <p className="leading-relaxed">
                Read-only loaded records, local month through now. Task counts require dated
                completion activity and tasks that remain checked; reopened, skipped, deleted and
                undated records are excluded. Focus counts valid unique completed timer records, not
                calendar blocks. Habit counts are recorded unique dates, including off-schedule
                check-ins, without reconstructing old targets; days-since counters are excluded.
                Deleted records and unloaded history cannot be reconstructed.
              </p>
            </details>
          </>
        ) : (
          <p role="status" className="rounded-xl bg-stone-50 p-3 text-xs text-muted">
            Choose a valid current or past month.
          </p>
        )}
      </div>
    </details>
  );
}
