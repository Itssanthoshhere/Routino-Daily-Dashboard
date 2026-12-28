"use client";
import { useMemo, useState } from "react";
import { Search, X, ChevronRight } from "lucide-react";
import type { DashboardEvent } from "@/types/dashboard";
import { calendarSearchDateLabel, searchCalendarEvents } from "@/lib/calendarSearch";
import { inferEventCategory } from "@/lib/meeting";

export function CalendarEventSearch({
  events,
  query,
  onQueryChange,
  onSelectEvent,
}: {
  events: DashboardEvent[];
  query: string;
  onQueryChange: (value: string) => void;
  onSelectEvent: (event: DashboardEvent) => void;
}) {
  const [limit, setLimit] = useState(50);
  const results = useMemo(() => searchCalendarEvents(events, query), [events, query]);
  const change = (value: string) => {
    setLimit(50);
    onQueryChange(value);
  };
  return (
    <section aria-label="Calendar search">
      <div className="flex items-center gap-3 rounded-xl border border-line bg-white px-3 py-2.5 focus-within:border-forest/30 focus-within:ring-2 focus-within:ring-forest/10">
        <Search size={17} aria-hidden="true" className="shrink-0 text-muted" />
        <input
          type="text"
          role="searchbox"
          aria-label="Search calendar events"
          maxLength={200}
          value={query}
          onChange={(event) => change(event.target.value)}
          placeholder="Search title, date, or category…"
          className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none focus:outline-none focus:ring-0"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear calendar search"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted hover:bg-[#fdf2f2] hover:text-forest focus-visible:ring-2 focus-visible:ring-forest"
            onClick={() => change("")}
          >
            <X size={15} />
          </button>
        )}
      </div>
      {query.trim() && (
        <div className="mt-4 rounded-2xl border border-line bg-white p-5 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Search results</h3>
            <p role="status" className="text-xs text-muted">
              {results.length} {results.length === 1 ? "event" : "events"}
            </p>
          </div>
          <p className="mt-1 text-xs text-muted">
            Searches all loaded dates, beyond the selected week. Full calendar history is not
            loaded.
          </p>
          {!results.length ? (
            <p className="mt-5 text-sm text-muted">
              No loaded events match. Try a title, date such as “18 Nov 2026”, or category such as
              “Entertainment”.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {results.slice(0, limit).map((event, index) => (
                <li key={`${event.source}:${event.calendarId}:${event.id}:${index}`}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left transition hover:bg-[#fafbf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"
                    onClick={() => onSelectEvent(event)}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: event.color || inferEventCategory(event).color }}
                    />
                    <span className="min-w-0 flex-1">
                      <strong className="block break-words text-sm font-semibold">
                        {event.summary || "Untitled event"}
                      </strong>
                      <span className="mt-1 block text-xs text-muted">
                        {calendarSearchDateLabel(event)} · {inferEventCategory(event).tag}
                      </span>
                      {event.calendarSummary && (
                        <span className="mt-1 block truncate text-[11px] text-muted">
                          {event.calendarSummary}
                        </span>
                      )}
                    </span>
                    <ChevronRight size={15} aria-hidden="true" className="shrink-0 text-muted" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {results.length > limit && (
            <button
              type="button"
              className="btn-theme mt-3 rounded-lg border border-line px-3 py-2 text-xs font-semibold"
              onClick={() => setLimit((value) => value + 50)}
            >
              Show more results ({results.length - limit} remaining)
            </button>
          )}
        </div>
      )}
    </section>
  );
}
