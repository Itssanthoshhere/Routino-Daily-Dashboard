"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, CalendarDays, ChevronDown, Clock3 } from "lucide-react";
import type { DashboardEvent, TimeAuditCategory } from "@/types/dashboard";
import { processEventForAudit, formatMinutes } from "@/lib/timeAudit";
import { auditMonth, monthlyAudit } from "@/lib/monthlyAudit";

const monthNames = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const monthLabel = (key: string) => {
  const [year, month] = key.split("-").map(Number);
  return `${monthNames[month - 1]} ${year}`;
};
const duration = (value: number) => formatMinutes(Math.round(value));
const difference = (value: number) =>
  Math.round(value) === 0 ? "No change" : `${value > 0 ? "+" : "−"}${duration(Math.abs(value))}`;

export function MonthlyAuditInsights({
  events,
  categories,
  partial,
  onView,
}: {
  events: DashboardEvent[];
  categories: TimeAuditCategory[];
  partial: boolean;
  onView: (month: string, category: string) => void;
}) {
  const [chosen, setChosen] = useState(""),
    [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!open) return;
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, [open]);
  const months = useMemo(
    () =>
      monthlyAudit(
        (open ? events : []).flatMap((event) => {
          const row = processEventForAudit(event, categories);
          return row ? [row] : [];
        }),
        now,
      ),
    [events, categories, now, open],
  );
  const keys = Array.from(months.keys()).sort().reverse(),
    month = keys.includes(chosen) ? chosen : keys[0] || auditMonth(now);
  const [year, n] = month.split("-").map(Number),
    previous = auditMonth(new Date(year, n - 2, 1)),
    rows = months.get(month),
    prior = months.get(previous);
  const visible = categories
    .filter((cat) => rows?.has(cat.id) || prior?.has(cat.id))
    .sort((a, b) => (rows?.get(b.id)?.minutes || 0) - (rows?.get(a.id)?.minutes || 0));
  const total = Array.from(rows?.values() || []).reduce((sum, row) => sum + row.minutes, 0);
  const previousTotal = Array.from(prior?.values() || []).reduce(
    (sum, row) => sum + row.minutes,
    0,
  );
  return (
    <details
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="overflow-hidden rounded-2xl border border-line bg-white text-sm shadow-sm"
    >
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 p-4 marker:hidden focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-forest sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest/5 text-forest">
          <CalendarDays size={19} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">Monthly activity insights</span>
          <span className="mt-0.5 block text-xs font-normal text-muted">
            Your time, month by month
          </span>
        </span>
        <ChevronDown
          size={17}
          aria-hidden="true"
          className={`shrink-0 text-muted transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        />
      </summary>
      <div className="space-y-4 border-t border-line p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <label
              htmlFor="activity-insight-month"
              className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted"
            >
              Activity month
            </label>
            <select
              id="activity-insight-month"
              aria-label="Activity insight month"
              className="min-h-11 max-w-full rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink"
              value={month}
              onChange={(e) => setChosen(e.target.value)}
            >
              {(keys.length ? keys : [month]).map((key) => (
                <option key={key} value={key}>
                  {monthLabel(key)}
                </option>
              ))}
            </select>
          </div>
          <span className="rounded-full bg-stone-50 px-3 py-1.5 text-[11px] text-muted">
            vs {monthLabel(previous)}
          </span>
        </div>
        {partial && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Partial history · totals can change as more events load.
          </p>
        )}
        <dl className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="min-w-0 rounded-xl border border-forest/10 bg-forest/5 p-3">
            <dt className="flex items-center gap-1 text-[10px] text-muted">
              <Clock3 size={12} aria-hidden="true" />
              Recorded
            </dt>
            <dd className="mt-2 break-words text-lg font-semibold tabular-nums text-forest sm:text-2xl">
              {duration(total)}
            </dd>
            <dd className="mt-1 text-[10px] text-muted">
              {month === auditMonth(now) ? "Month in progress" : "Selected month"}
            </dd>
          </div>
          <div className="min-w-0 rounded-xl border border-line bg-stone-50/60 p-3">
            <dt className="text-[10px] text-muted">Previous month</dt>
            <dd className="mt-2 break-words text-lg font-semibold tabular-nums text-ink sm:text-2xl">
              {duration(previousTotal)}
            </dd>
            <dd className="mt-1 text-[10px] text-muted">Loaded activity</dd>
          </div>
          <div className="min-w-0 rounded-xl border border-line p-3">
            <dt className="text-[10px] text-muted">Difference</dt>
            <dd className="mt-2 break-words text-lg font-semibold tabular-nums text-ink sm:text-2xl">
              {difference(total - previousTotal)}
            </dd>
            <dd className="mt-1 text-[10px] text-muted">Recorded time</dd>
          </div>
        </dl>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-ink">By category</h3>
            <span className="text-[10px] text-muted">
              {visible.length} {visible.length === 1 ? "category" : "categories"}
            </span>
          </div>
          <div
            className="max-h-96 space-y-2 overflow-y-auto rounded-xl focus-visible:outline-2 focus-visible:outline-forest"
            role="region"
            aria-label="Monthly activity categories"
            tabIndex={0}
          >
            {visible.map((cat) => {
              const current = rows?.get(cat.id)?.minutes || 0,
                before = prior?.get(cat.id)?.minutes || 0;
              return (
                <article key={cat.id} className="rounded-xl border border-line p-3">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="flex min-w-0 items-center gap-2 text-xs font-semibold text-ink">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      <span className="break-words">{cat.name}</span>
                    </h4>
                    <button
                      type="button"
                      className="btn-theme inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 text-[11px] font-semibold text-forest"
                      onClick={() => onView(month, cat.id)}
                      aria-label={`View ${cat.name} events for ${month}`}
                    >
                      View events
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                  <div
                    className="mt-1 h-1 overflow-hidden rounded-full bg-stone-100"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${total ? Math.min(100, (current / total) * 100) : 0}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <dt className="text-[10px] text-muted">Recorded</dt>
                      <dd className="mt-1 font-semibold tabular-nums text-ink">
                        {duration(current)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-muted">Previous</dt>
                      <dd className="mt-1 tabular-nums text-muted">{duration(before)}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-muted">Change</dt>
                      <dd className="mt-1 tabular-nums text-ink">{difference(current - before)}</dd>
                    </div>
                  </dl>
                </article>
              );
            })}
            {!visible.length && (
              <p className="rounded-xl border border-dashed border-line p-5 text-center text-xs text-muted">
                No recorded activity in these months.
              </p>
            )}
          </div>
        </div>
        <details className="border-t border-line pt-1 text-[11px] text-muted">
          <summary className="min-h-11 cursor-pointer py-3 font-medium">
            How totals are counted
          </summary>
          <p className="pb-2 leading-relaxed">
            Recorded calendar time through now, split at local month boundaries. Overlapping events
            count separately. Missing loaded activity is shown as 0; it does not prove a calendar is
            complete. The current month is compared with the full previous month.
          </p>
        </details>
      </div>
    </details>
  );
}
