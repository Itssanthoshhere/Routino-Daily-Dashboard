"use client";
import { CalendarRangeHint } from "@/components/CalendarRangeHint";
import { calendarRangeCoverage, type CalendarCoverageInfo } from "@/lib/calendarCoverage";
import { useState } from "react";
import type { DashboardEvent, Task } from "@/types/dashboard";
import { calendarMonthDays } from "@/lib/calendarMonth";
import { eventOverlapsLocalDay } from "@/lib/meeting";
import { localDay, taskDueDay } from "@/lib/taskDates";
export function CalendarMonth({
  events,
  tasks,
  onEvent,
  initialDate,
  coverage = [],
  expectedSources = [],
}: {
  events: DashboardEvent[];
  tasks: Task[];
  onEvent: (event: DashboardEvent) => void;
  initialDate: string;
  coverage?: CalendarCoverageInfo[];
  expectedSources?: string[];
}) {
  const [month, setMonth] = useState(initialDate.slice(0, 7)),
    [selected, setSelected] = useState(initialDate);
  const days = calendarMonthDays(month),
    today = localDay(new Date());
  const selectedEvents = events.filter(
    (e) =>
      (e as DashboardEvent & { status?: string }).status !== "cancelled" &&
      eventOverlapsLocalDay(e, selected),
  );
  const button = "btn-theme min-h-11 rounded-lg border border-line bg-white px-3 text-xs";
  const shift = (offset: number) => {
    const date = new Date(`${month}-01T12:00:00`);
    date.setMonth(date.getMonth() + offset);
    const next = localDay(date);
    setMonth(next.slice(0, 7));
    setSelected(next);
  };
  return (
    <section
      aria-label="Monthly calendar"
      className="rounded-2xl border border-line bg-white p-3 sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-sm font-semibold">Month overview</h3>
        <button type="button" className={button} onClick={() => shift(-1)}>
          Previous month
        </button>
        <label className="text-xs">
          Calendar month
          <input
            aria-label="Calendar month"
            type="month"
            value={month}
            onChange={(e) => {
              if (calendarMonthDays(e.target.value).length) {
                setMonth(e.target.value);
                setSelected(`${e.target.value}-01`);
              }
            }}
            className="ml-2 min-h-11 max-w-full rounded-lg border border-line p-2"
          />
        </label>
        <button type="button" className={button} onClick={() => shift(1)}>
          Next month
        </button>
        <button
          type="button"
          className={button}
          onClick={() => {
            setMonth(today.slice(0, 7));
            setSelected(today);
          }}
        >
          This month
        </button>
      </div>
      <p className="my-3 text-xs text-muted">
        Loaded events only; calendar coverage may be incomplete. Counts include overnight events.
        Task counts use unfinished dated tasks and do not book calendar time. Existing category
        filters apply to events. E = events; T = tasks due. Empty cells show 0 for a checked range,
        or ? when coverage is missing/incomplete.
      </p>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] sm:text-xs">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <span key={d} className="py-2 font-semibold">
            {d}
          </span>
        ))}
        {days.map((day) => {
          const count = events.filter(
            (e) =>
              (e as DashboardEvent & { status?: string }).status !== "cancelled" &&
              eventOverlapsLocalDay(e, day),
          ).length;
          const coverageState = calendarRangeCoverage(
            coverage,
            expectedSources,
            new Date(day + "T12:00:00"),
          ).state;
          const due = tasks.filter(
            (t) => !t.checked && !t.skipped && taskDueDay(t.dueDate) === day,
          ).length;
          return (
            <button
              type="button"
              key={day}
              aria-label={`${day}: ${count} events, ${due} tasks due`}
              aria-description={`${coverageState} coverage; counts use loaded events only`}
              aria-pressed={selected === day}
              onClick={() => setSelected(day)}
              className={`min-h-16 min-w-0 rounded-lg border p-1 sm:min-h-20 ${selected === day ? "border-forest bg-forest/5" : "border-line"} ${day.slice(0, 7) !== month ? "text-muted" : "text-ink"}`}
            >
              <span className={day === today ? "font-bold underline" : ""}>
                {Number(day.slice(8))}
              </span>
              {count > 0 ? (
                <span className="mt-1 block text-[9px] sm:text-[10px]">
                  <span className="sm:hidden">E {count}</span>
                  <span className="hidden sm:inline">
                    {count} {count === 1 ? "event" : "events"}
                  </span>
                </span>
              ) : (
                <span aria-hidden="true" className="mt-1 block text-muted">
                  {coverageState === "loaded" ? "0" : "?"}
                </span>
              )}
              {due > 0 && (
                <span className="block text-[9px] sm:text-[10px]">
                  <span className="sm:hidden">T {due}</span>
                  <span className="hidden sm:inline">
                    {due} {due === 1 ? "task" : "tasks"}
                  </span>
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-4 border-t border-line pt-3">
        <h4 className="text-xs font-semibold">{selected}</h4>
        <div className="mt-2">
          <CalendarRangeHint
            sources={coverage}
            expected={expectedSources}
            from={new Date(selected + "T12:00:00")}
          />
        </div>
        <ul className="mt-2 space-y-2">
          {selectedEvents.map((event, i) => (
            <li key={`${event.id}:${i}`}>
              <button
                type="button"
                className={button + " w-full break-words text-left"}
                onClick={() => onEvent(event)}
              >
                {event.summary || "Untitled event"}
              </button>
            </li>
          ))}
        </ul>
        {!selectedEvents.length && (
          <p className="mt-2 text-xs text-muted">No events loaded for this day.</p>
        )}
        <ul className="mt-2 space-y-1 text-xs">
          {tasks
            .filter((t) => !t.checked && !t.skipped && taskDueDay(t.dueDate) === selected)
            .map((t) => (
              <li key={t.id}>Task due · {t.title}</li>
            ))}
        </ul>
      </div>
    </section>
  );
}
