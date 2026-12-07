"use client";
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
      ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(
          new Date(value),
        )
      : "Not loaded yet";
  const sources = coverage?.sources || [],
    ready = sources.filter((s) => s.complete).length;
  return (
    <section
      aria-label="Google Calendar history"
      className="rounded-2xl border border-line bg-white p-4 text-sm shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-ink">Google Calendar history</h2>
          <p role="status" className="mt-1 text-muted">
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
        <button
          type="button"
          disabled={!connected || busy || !loaded}
          onClick={error ? onRetry : enrolled ? onResume : onStart}
          className="btn-theme min-h-11 rounded-xl border border-line px-4 py-2 font-semibold disabled:opacity-50"
        >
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
          <p className="mt-3 text-muted">
            {coverage?.count.toLocaleString() || 0} saved activity events · Earliest
            loaded:{" "}
            <strong className="text-ink">
              {date(coverage?.earliest || null)}
            </strong>
          </p>
          <p className="mt-1 text-xs text-muted">
            {sources.reduce((total, s) => total + s.pages, 0)} pages committed.{" "}
            {coverage?.complete
              ? "Showing the database archive. New and old changes sync in the background."
              : "Totals cover loaded records only. Keep this view open to continue; interrupted batches resume from the saved checkpoint."}
          </p>
          <p className="mt-1 text-xs text-muted">Holiday and birthday calendars, all-day reminders, and excluded holiday/birthday titles do not count toward this archive.</p><details className="mt-2 text-xs">
            <summary className="cursor-pointer py-2">Calendar progress</summary>
            <ul className="max-h-48 space-y-1 overflow-auto">
              {sources.map((s) => (
                <li key={s.calendar_id}>
                  {s.name}:{" "}
                  {s.error
                    ? "Refresh needs attention"
                    : s.complete
                      ? "History loaded"
                      : "Backfilling"}{" "}
                  · {s.pages} pages · Last checked: {date(s.last_checked_at)}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-800">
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
