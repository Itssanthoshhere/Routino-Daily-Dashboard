"use client";
import { useEffect, useState } from "react";
import type { QuickLink } from "@/types/dashboard";
import { savedReminderShortcut } from "@/lib/savedReminderShortcuts";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export function SavedLinkReminder({
  link,
  today,
  reviewed,
  onChange,
}: {
  link: QuickLink;
  today: string;
  reviewed: boolean;
  onChange: (date: string | undefined) => void;
}) {
  const [date, setDate] = useState(link.readingReminderDate || ""),
    [error, setError] = useState("");
  useEffect(() => {
    setDate(link.readingReminderDate || "");
    setError("");
  }, [link.id, link.readingReminderDate]);
  const due =
    !reviewed && isSubscriptionDate(link.readingReminderDate) && link.readingReminderDate <= today;
  const save = (next: string) => {
    if (next && !isSubscriptionDate(next)) {
      setError("Choose a valid reminder date.");
      return;
    }
    try {
      onChange(next || undefined);
      setDate(next);
      setError("");
    } catch {
      setError("Could not update this reminder.");
    }
  };
  const button = "btn-theme min-h-11 rounded-lg border border-line bg-white px-3 text-[11px]";
  return (
    <details className="mt-2 rounded-lg border border-line px-3 text-xs">
      <summary className="min-h-11 cursor-pointer py-3 text-forest">
        {due ? "Snooze" : link.readingReminderDate ? "Reminder" : "Set reminder"}
        {link.readingReminderDate
          ? ` · ${link.readingReminderDate}${reviewed ? " · Paused" : ""}`
          : ""}
      </summary>
      <div className="pb-3">
        <p className="mb-2 text-[11px] text-muted">
          Changes only this reminder date. Review status stays the same. Reminders appear in the
          app; closed-app push is not supported.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={button}
            onClick={() => save(savedReminderShortcut(today, "tomorrow"))}
          >
            Tomorrow
          </button>
          <button
            type="button"
            className={button}
            onClick={() => save(savedReminderShortcut(today, "weekend"))}
          >
            {new Date(`${today}T12:00:00Z`).getUTCDay() === 0 ? "Next weekend" : "This weekend"}
          </button>
        </div>
        <label className="mt-3 block text-[11px]">
          Custom reminder date
          <input
            aria-label={`Reminder date for ${link.title}`}
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setError("");
            }}
            className="mt-1 min-h-11 w-full rounded-lg border border-line bg-white p-2"
          />
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => save(date)}>
            Save reminder
          </button>
          {link.readingReminderDate && (
            <button type="button" className={button} onClick={() => save("")}>
              Clear reminder
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-2 text-red-700">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
