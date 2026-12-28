"use client";
import { CalendarRange, ChevronDown, Clock3, Info } from "lucide-react";
import type { CalendarCoverageInfo } from "@/lib/calendarCoverage";
export type { CalendarCoverageInfo } from "@/lib/calendarCoverage";
export function CalendarCoverage({ sources = [] }: { sources?: CalendarCoverageInfo[] }) {
  const date = (s: string) =>
    Number.isFinite(Date.parse(s))
      ? new Date(s).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "Unknown";
  const complete = sources.length > 0 && sources.every((source) => source.complete);
  return (
    <details
      role="region"
      aria-label="Calendar coverage"
      className="calendar-coverage group mb-4 rounded-2xl border border-line bg-white text-xs shadow-sm"
    >
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-2xl p-4 transition-colors hover:bg-stone-50 sm:px-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest/5 text-forest">
          <CalendarRange size={19} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">Calendar coverage</span>
          <span className="mt-0.5 block text-[11px] text-muted">
            Loaded ranges &amp; source checks
          </span>
        </span>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1.5 text-[10px] font-semibold ${complete ? "bg-emerald-50 text-emerald-800" : sources.length ? "bg-amber-50 text-amber-900" : "bg-stone-100 text-muted"}`}
        >
          {sources.length ? (complete ? "Loaded ranges" : "Partial sources") : "Not reported"}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="space-y-3 border-t border-line p-4 sm:px-5">
        {sources.length ? (
          <ul className="grid max-h-80 gap-3 overflow-y-auto overscroll-contain p-1 -m-1 sm:grid-cols-2">
            {sources.map((source, i) => (
              <li
                key={`${source.source}:${i}`}
                className="min-w-0 rounded-xl border border-line p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="break-words text-xs text-ink">{source.source}</strong>
                  <span
                    className={`rounded-md px-2 py-1 text-[9px] font-semibold ${source.complete ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}
                  >
                    {source.complete ? "Range fetched" : "Incomplete or failed"}
                  </span>
                </div>
                <p className="mb-1 mt-3 text-[9px] font-semibold uppercase tracking-wider text-muted">
                  Loaded window
                </p>
                <p className="break-words text-xs font-medium leading-relaxed text-ink">
                  {date(source.start)} <span className="text-muted">–</span> {date(source.end)}
                </p>
                <p className="mt-3 flex items-start gap-1.5 border-t border-line pt-2 text-[10px] leading-relaxed text-muted">
                  <Clock3 size={12} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>
                    Checked{" "}
                    {Number.isFinite(Date.parse(source.checkedAt))
                      ? new Date(source.checkedAt).toLocaleString()
                      : "Unknown"}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-xl bg-stone-50 p-4">
            <p className="font-semibold text-ink">No calendar ranges reported yet</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              No provider range metadata is loaded. Saved custom events do not establish calendar
              coverage.
            </p>
          </div>
        )}
        <div className="flex items-start gap-2 rounded-xl bg-stone-50 px-3 py-2.5 text-[10px] leading-relaxed text-muted">
          <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          <p>
            Empty dates outside these ranges are not verified availability. Loaded events can become
            stale; booking rechecks connected calendars.
          </p>
        </div>
      </div>
    </details>
  );
}
