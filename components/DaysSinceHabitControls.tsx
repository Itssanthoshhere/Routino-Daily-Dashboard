"use client";
import { useState } from "react";
import type { Habit } from "@/types/dashboard";
import { haircutHistory, haircutUpdate, averageInterval } from "@/lib/typingPractice";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";

export function DaysSinceHabitControls({
  habit,
  today,
  onChange,
}: {
  habit: Habit;
  today: string;
  onChange: (updates: Partial<Habit>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState("");
  const anchor = habit.counterStartDate;
  const [error, setError] = useState("");
  const history = haircutHistory(habit),
    average = averageInterval(history);
  const save = (value: string, correct = false) => {
    if (!isSubscriptionDate(value) || value > today) return;
    try {
      onChange(haircutUpdate(habit, value, today, correct));
      setError("");
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save date.");
    }
  };
  return (
    <div className="mt-3 space-y-2">
      <p className="text-[10px] text-muted">
        Last {habit.name.toLowerCase()}:{" "}
        {anchor && isSubscriptionDate(anchor)
          ? new Intl.DateTimeFormat("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            }).format(new Date(`${anchor}T12:00:00`))
          : "Not recorded"}
      </p>
      {editing ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            save(date, true);
          }}
        >
          <label className="text-xs">
            Last {habit.name.toLowerCase()} date
            <input
              aria-label={`Last ${habit.name.toLowerCase()} date`}
              type="date"
              required
              max={today}
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="block min-h-11 rounded-lg border border-line px-2"
            />
          </label>
          <button
            className="btn-theme min-h-11 rounded-lg border border-line px-3 text-xs"
            disabled={!isSubscriptionDate(date) || date > today}
          >
            Save date
          </button>
          <button
            type="button"
            className="min-h-11 px-2 text-xs text-muted"
            onClick={() => setEditing(false)}
          >
            Cancel
          </button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={anchor === today}
            onClick={() => save(today)}
            className="btn-theme min-h-11 rounded-lg border border-line px-3 text-xs font-semibold text-forest disabled:opacity-50"
          >
            {anchor === today
              ? "Recorded today"
              : habit.name.toLowerCase() === "haircut"
                ? "Got a haircut today"
                : "Record today"}
          </button>
          <button
            type="button"
            onClick={() => {
              setError("");
              setDate(anchor || today);
              setEditing(true);
            }}
            className="btn-theme min-h-11 rounded-lg border border-line px-3 text-xs"
          >
            Correct date
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-800">
          {error}
        </p>
      )}
      <details className="text-xs">
        <summary className="min-h-11 cursor-pointer text-muted">
          Recorded history · {history.length}
        </summary>
        <p className="mb-2 text-muted">
          Only explicit occurrence dates are included; old daily check-ins are preserved separately.
        </p>
        <p>
          {average === null
            ? "Record two dates to see an average interval."
            : `Average interval: ${average} days · ${history.length - 1} ${history.length === 2 ? "interval" : "intervals"}`}
        </p>
        <ul className="mt-2 max-h-36 overflow-y-auto">
          {[...history].reverse().map((day) => (
            <li key={day} className="py-1">
              {new Intl.DateTimeFormat("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              }).format(new Date(day + "T12:00:00"))}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
