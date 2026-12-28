"use client";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  RotateCcw,
  Timer,
} from "lucide-react";
import type { Task, DashboardEvent } from "@/types/dashboard";
import type { FocusRecord } from "@/lib/focusWorkspace";
import type { Subscription } from "@/types/subscriptions";
import { dailyReview } from "@/lib/dailyReview";
import { localDay } from "@/lib/taskDates";

export function DailyReview({
  tasks,
  focusRecords,
  events,
  subscriptions,
  trackersReady,
  onTasks,
  onCalendar,
  onSubscriptions,
}: {
  tasks: Task[];
  focusRecords: FocusRecord[];
  events: DashboardEvent[];
  subscriptions: Subscription[];
  trackersReady: boolean;
  onTasks: () => void;
  onCalendar: () => void;
  onSubscriptions: () => void;
}) {
  const [clock, setClock] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setClock(Date.now());
    update();
    const timer = setInterval(update, 60000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  // Wait for the browser timezone; also use the current instant when records change.
  if (clock === null)
    return (
      <details className="mb-5 rounded-2xl border border-line bg-white p-4 sm:p-5">
        <summary className="text-sm font-semibold">Daily review</summary>
        <p className="mt-2 text-xs text-muted">Loading today’s review…</p>
      </details>
    );
  const review = dailyReview(tasks, focusRecords, events, subscriptions, new Date());
  const stats = [
    {
      label: "Completed today",
      value: review.completed.length,
      icon: CheckCircle2,
      tone: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Overdue tasks",
      value: review.overdue.length,
      icon: Clock3,
      tone: review.overdue.length ? "bg-amber-50 text-amber-800" : "bg-stone-100 text-stone-500",
    },
    { label: "Focus minutes", value: review.minutes, icon: Timer, tone: "bg-sky-50 text-sky-700" },
    {
      label: "Tomorrow’s events",
      value: review.tomorrowEvents.length,
      icon: CalendarDays,
      tone: "bg-violet-50 text-violet-700",
    },
  ];
  const button =
    "btn-theme mt-3 inline-flex min-h-10 items-center gap-1.5 self-start rounded-lg border border-line bg-white px-3 py-2 text-[11px] font-semibold";
  const eventTime = (event: DashboardEvent) =>
    event.start?.date
      ? "All day"
      : event.start?.dateTime && localDay(new Date(event.start.dateTime)) < review.tomorrow
        ? "Continues into tomorrow"
        : event.start?.dateTime
          ? new Date(event.start.dateTime).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          : "Time unconfirmed";
  const dateLabel = new Date(`${review.today}T12:00:00`).toLocaleDateString("en", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const taskRows = [
    ...review.overdue.map((task) => ({ task, overdue: true })),
    ...review.completed.map((task) => ({ task, overdue: false })),
  ].slice(0, 3);
  return (
    <details className="group mb-5 min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/50 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#f9eded] text-forest">
          <ClipboardCheck size={19} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">Daily review</span>
          <span className="mt-0.5 block text-[11px] text-muted">
            {dateLabel} · Today & tomorrow
          </span>
        </span>
        <span className="hidden rounded-full border border-line px-2.5 py-1 text-[10px] text-muted sm:block">
          Read-only
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="border-t border-line bg-gradient-to-b from-[#fcfaf8] to-white p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.map(({ label, value, icon: Icon, tone }) => (
            <div
              key={label}
              className="flex min-w-0 items-center gap-2.5 rounded-xl border border-line bg-white p-3"
            >
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${tone}`}>
                <Icon size={15} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="break-words text-xl font-semibold leading-tight text-ink">{value}</p>
                <p className="mt-1 text-[10px] leading-snug text-muted">{label}</p>
              </div>
            </div>
          ))}
        </div>
        <section
          aria-label="Focus in daily review"
          className="my-3 flex items-start gap-2 text-[11px] text-muted"
        >
          <Timer size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>
            {review.minutes} minutes across {review.sessions} recorded timer session
            {review.sessions === 1 ? "" : "s"} today.
          </p>
        </section>
        <div className="grid gap-3 md:grid-cols-3">
          <section
            aria-label="Tasks in daily review"
            className="flex min-w-0 flex-col rounded-xl border border-line bg-white p-3.5"
          >
            <h4 className="flex items-center gap-2 text-xs font-semibold">
              <CheckCircle2 size={14} className="text-forest" aria-hidden="true" />
              Close out today
            </h4>
            <div className="mt-3 flex-1">
              {taskRows.length ? (
                <ul className="space-y-2 text-[11px]">
                  {taskRows.map(({ task, overdue }) => (
                    <li
                      key={task.id}
                      className={`break-words ${overdue ? "text-amber-800" : "text-ink"}`}
                    >
                      {overdue ? "Overdue · " : "✓ "}
                      {task.title}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-lg bg-[#f6f7f2] p-3 text-[11px] text-muted">
                  No overdue tasks or recorded completions today.
                </p>
              )}
            </div>
            <button type="button" className={button} onClick={onTasks}>
              Review tasks
              <ArrowUpRight size={12} aria-hidden="true" />
            </button>
          </section>
          <section
            aria-label="Tomorrow in daily review"
            className="flex min-w-0 flex-col rounded-xl border border-line bg-white p-3.5"
          >
            <h4 className="flex items-center gap-2 text-xs font-semibold">
              <CalendarDays size={14} className="text-forest" aria-hidden="true" />
              Look ahead
            </h4>
            <div className="mt-3 flex-1">
              {review.tomorrowEvents.length ? (
                <ul className="space-y-2 text-[11px]">
                  {review.tomorrowEvents.slice(0, 3).map((event) => (
                    <li
                      key={`${event.calendarId || event.source || "custom"}:${event.id}`}
                      className="break-words"
                    >
                      <span className="font-medium text-ink">
                        {event.summary || "Untitled event"}
                      </span>
                      <span className="mt-0.5 block text-muted">{eventTime(event)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-lg bg-[#f6f7f2] p-3 text-[11px] text-muted">
                  No events for tomorrow in loaded calendars.
                </p>
              )}
              {review.tomorrowEvents.length > 3 && (
                <p className="mt-2 text-[10px] text-muted">
                  +{review.tomorrowEvents.length - 3} more in Calendar
                </p>
              )}
            </div>
            <button type="button" className={button} onClick={onCalendar}>
              Open calendar
              <ArrowUpRight size={12} aria-hidden="true" />
            </button>
          </section>
          <section
            aria-label="Renewals in daily review"
            className="flex min-w-0 flex-col rounded-xl border border-line bg-white p-3.5"
          >
            <h4 className="flex items-center gap-2 text-xs font-semibold">
              <RotateCcw size={14} className="text-forest" aria-hidden="true" />
              Renewal decisions
              <span className="ml-auto shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[9px] font-normal text-muted">
                30 days
              </span>
            </h4>
            <div className="mt-3 flex-1">
              {!trackersReady ? (
                <p className="text-[11px] text-muted">Loading saved renewal records…</p>
              ) : review.decisions.length ? (
                <>
                  <p className="mb-2 text-[10px] text-muted">
                    {review.decisions.length} to review · includes overdue dates
                  </p>
                  <ul className="space-y-2 text-[11px]">
                    {review.decisions.slice(0, 3).map(({ subscription: s, date }) => (
                      <li key={s.id} className="break-words">
                        <span className="font-medium text-ink">{s.name}</span>
                        <span className="mt-0.5 block text-muted">{date}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="rounded-lg bg-[#f6f7f2] p-3 text-[11px] text-muted">
                  No renewal decisions due in loaded records.
                </p>
              )}
            </div>
            <button type="button" className={button} onClick={onSubscriptions}>
              Review renewals
              <ArrowUpRight size={12} aria-hidden="true" />
            </button>
          </section>
        </div>
        <details className="mt-3 text-[10px] text-muted">
          <summary className="cursor-pointer py-1">About these numbers</summary>
          <p className="mt-1 leading-relaxed">
            Loaded records only. Completed tasks need dated completion history; older checked tasks
            without a date are excluded. Focus uses recorded timer sessions, not calendar blocks.
            Tomorrow ({review.tomorrow}) uses your local timezone, and calendar coverage may be
            incomplete. Reviewing does not change records.
          </p>
        </details>
      </div>
    </details>
  );
}
