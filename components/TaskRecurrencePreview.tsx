"use client";
import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import { isTaskRecurrence, type TaskRecurrence } from "@/lib/taskRecurrence";
import { taskRecurrencePreview } from "@/lib/taskRecurrencePreview";
import { localDay, taskDueDay } from "@/lib/taskDates";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";

export function TaskRecurrencePreview({
  dueDate,
  rule,
  occurrenceOnly = false,
}: {
  dueDate?: string;
  rule: TaskRecurrence;
  occurrenceOnly?: boolean;
}) {
  const [today, setToday] = useState(() => localDay(new Date()));
  useEffect(() => {
    const update = () => setToday(localDay(new Date()));
    const timer = setInterval(update, 60000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  const valid = isTaskRecurrence(rule) && !!dueDate && isSubscriptionDate(dueDate.slice(0, 10));
  const dates = occurrenceOnly ? [] : taskRecurrencePreview(dueDate, rule, today);
  return (
    <section
      aria-label="Repeat schedule preview"
      aria-live="polite"
      className="rounded-xl border border-forest/10 bg-forest/5 p-3"
    >
      <h4 className="flex items-center gap-1.5 text-[11px] font-semibold text-ink">
        <CalendarDays size={13} className="text-forest" aria-hidden="true" />
        Next repeat dates
      </h4>
      {occurrenceOnly ? (
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          Only this occurrence is being edited. The saved future series stays unchanged; choose This
          and future occurrences to preview a new schedule.
        </p>
      ) : !valid ? (
        <p className="mt-2 text-[11px] text-muted">
          Choose a valid due date, repeat interval and optional end date to preview.
        </p>
      ) : rule.paused ? (
        <p className="mt-2 text-[11px] text-muted">
          Series paused. No next occurrence is created until you resume it.
        </p>
      ) : dates.length ? (
        <>
          <ol className="mt-2 flex flex-wrap gap-1.5">
            {dates.map((date) => (
              <li
                key={date}
                className="rounded-lg border border-line bg-white px-2 py-1.5 text-[10px] text-ink"
              >
                <time dateTime={date}>
                  {new Date(`${taskDueDay(date)}T12:00:00`).toLocaleDateString("en-GB", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </time>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[10px] leading-relaxed text-muted">
            Up to five dates after this occurrence, assuming completion today and then on schedule.
            Past missed dates are skipped. Each next task is created only when the previous one is
            completed; nothing is saved by this preview.
          </p>
        </>
      ) : (
        <p className="mt-2 text-[11px] text-muted">
          No further valid dates for this schedule or repeat end date.
        </p>
      )}
    </section>
  );
}
