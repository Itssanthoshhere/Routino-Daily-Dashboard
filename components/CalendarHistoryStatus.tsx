"use client";
import { CalendarDays, CheckCircle2, Database, RefreshCw } from "lucide-react";
import type { HistoryCoverage } from "@/hooks/useCalendarHistory";
export function CalendarHistoryStatus({
  coverage,
  enrolled,
  busy,
  error,
  loaded,
  connected,
  onStart,
  onResume,
  onRetry,
}: {
  coverage: HistoryCoverage | null;
  enrolled: boolean;
  busy: boolean;
  error: string;
  loaded: boolean;
  connected: boolean;
  onStart: () => void;
  onResume: () => void;
  onRetry: () => void;
}) {
  const date = (value: string | null) =>
    value
      ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(value))
      : "Not loaded yet";
  const sources = coverage?.sources || [],
    ready = sources.filter((s) => s.complete).length;
  return (
    <section
      aria-label="Google Calendar history"
      className="rounded-2xl border border-line bg-white p-4 text-sm shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest/5 text-forest">
            <CalendarDays size={19} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold text-ink">Google Calendar history</h2>
            <p
              role="status"
              className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] ${error ? "bg-amber-50 text-amber-900" : coverage?.complete && !busy ? "bg-emerald-50 text-emerald-800" : "bg-stone-50 text-muted"}`}
            >
              {coverage?.complete && !error && !busy && (
                <CheckCircle2 size={12} className="shrink-0" aria-hidden="true" />
              )}
              {!loaded
                ? "Reading saved history…"
                : error
                  ? "Saved history needs attention"
                  : !enrolled
                    ? "Recent dashboard events only · full history has not been loaded."
                    : coverage?.complete
                      ? "History backfill complete"
                      : `Partial history · ${ready} of ${sources.length} calendars complete`}
              {busy ? " · Syncing a batch…" : ""}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={!connected || busy || !loaded}
          onClick={error ? onRetry : enrolled ? onResume : onStart}
          className="btn-theme inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-semibold disabled:opacity-50"
        >
          <RefreshCw
            size={14}
            aria-hidden="true"
            className={busy ? "animate-spin motion-reduce:animate-none" : ""}
          />
          {busy
            ? "Syncing…"
            : error
              ? "Retry loading history"
              : enrolled
                ? "Resume / check changes"
                : "Load full Google history"}
        </button>
      </div>
      {enrolled && (
        <>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-stone-50/60 p-3">
              <dt className="flex items-center gap-1.5 text-[11px] text-muted">
                <Database size={13} aria-hidden="true" />
                Saved activity events
              </dt>
              <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
                {coverage?.count.toLocaleString() || 0}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-stone-50/60 p-3">
              <dt className="text-[11px] text-muted">Earliest loaded</dt>
              <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
                {date(coverage?.earliest || null)}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            {coverage?.complete
              ? "Your saved archive is ready. New and old changes sync in the background."
              : "Totals cover loaded records only. Keep this view open to continue; interrupted batches resume from the saved checkpoint."}
          </p>
          <details className="mt-3 border-t border-line pt-1 text-xs">
            <summary className="min-h-11 cursor-pointer rounded-lg py-3 font-medium text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2">
              Calendar progress
            </summary>
            <div className="space-y-3 pb-1">
              <p className="text-[11px] text-muted">
                {ready} of {sources.length} calendars loaded ·{" "}
                {sources.reduce((total, s) => total + s.pages, 0)} pages committed
              </p>
              <ul
                className="max-h-52 space-y-2 overflow-auto rounded-xl focus-visible:outline-2 focus-visible:outline-forest"
                tabIndex={0}
                aria-label="Calendar sync progress"
              >
                {sources.map((source) => (
                  <li key={source.calendar_id} className="rounded-xl border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 break-words font-medium text-ink">
                        {source.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-1 text-[10px] ${source.error ? "bg-amber-50 text-amber-900" : source.complete ? "bg-emerald-50 text-emerald-800" : "bg-stone-50 text-muted"}`}
                      >
                        {source.error
                          ? "Refresh needs attention"
                          : source.complete
                            ? "History loaded"
                            : "Backfilling"}
                      </span>
                    </div>
                    <p className="mt-2 text-[11px] text-muted">
                      {source.pages} pages · Last checked: {date(source.last_checked_at)}
                    </p>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] leading-relaxed text-muted">
                Holiday and birthday calendars, all-day reminders, and excluded holiday/birthday
                titles do not count toward this archive.
              </p>
            </div>
          </details>
        </>
      )}
      {error && (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-red-100 bg-red-50 p-3 text-xs leading-relaxed text-red-800"
        >
          {error} Saved history is preserved.
        </p>
      )}
      {!connected && (
        <p className="mt-2 text-xs text-muted">
          Connect Google to load and update your calendar archive.
        </p>
      )}
    </section>
  );
}
