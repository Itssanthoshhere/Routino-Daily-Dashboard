"use client";
import { useState } from "react";
import type { Habit } from "@/types/dashboard";
import { habitScheduled, habitPaused, type HabitPause } from "@/lib/habitTargets";
export type HabitPlanning = Pick<Habit, "target" | "pauses" | "completionNotes">;
const input = "mt-1 w-full rounded-lg border border-line bg-white p-2 text-xs";
const action = "btn-theme rounded-lg border border-line px-3 py-2 text-xs";
export function HabitPlanningEditor({
  value,
  onChange,
  dates,
}: {
  value: HabitPlanning;
  onChange: (value: HabitPlanning) => void;
  dates: string[];
}) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const [noteDay, setNoteDay] = useState(today);
  const pauses = value.pauses || [];
  return (
    <div className="space-y-3">
      <fieldset className="rounded-xl border border-line bg-white p-3">
        <legend className="px-1 text-xs font-semibold">Flexible target</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs">
            Frequency
            <select
              aria-label="Habit target frequency"
              className={input}
              value={value.target?.frequency || "daily"}
              onChange={(e) =>
                onChange({
                  ...value,
                  target:
                    e.target.value === "weekdays"
                      ? { frequency: "weekdays", count: 3, days: [1, 3, 5] }
                      : {
                          frequency: e.target.value as "daily" | "weekly",
                          count: e.target.value === "daily" ? 1 : 3,
                        },
                })
              }
            >
              <option value="daily">Daily</option>
              <option value="weekly">Times per week</option>
              <option value="weekdays">Specific weekdays</option>
            </select>
          </label>
          {value.target?.frequency === "weekly" && (
            <label className="text-xs">
              Days per week
              <input
                type="number"
                min="1"
                max="7"
                className={input}
                value={Number.isFinite(value.target.count) ? value.target.count : ""}
                onChange={(e) =>
                  onChange({
                    ...value,
                    target: { frequency: "weekly", count: e.target.valueAsNumber },
                  })
                }
              />
            </label>
          )}
        </div>
        {value.target?.frequency === "weekdays" && (
          <div
            role="group"
            aria-label="Scheduled habit weekdays"
            className="mt-3 flex flex-wrap gap-2"
          >
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, index) => (
              <button
                type="button"
                key={day}
                aria-pressed={value.target?.days?.includes(index) || false}
                className={
                  action +
                  (value.target?.days?.includes(index) ? " border-forest bg-forest text-white" : "")
                }
                onClick={() => {
                  const days = value.target?.days?.includes(index)
                    ? value.target.days.filter((d) => d !== index)
                    : [...(value.target?.days || []), index];
                  onChange({
                    ...value,
                    target: { frequency: "weekdays", count: days.length, days },
                  });
                }}
              >
                {day}
              </button>
            ))}
          </div>
        )}
        <p className="mt-2 text-[10px] text-muted">
          Choose at least one scheduled day. Off-days keep existing history and do not break
          scheduled streaks. One check-in per day. Weekly targets use Monday–Sunday. Paused days
          reduce available days; a fully paused week does not break a weekly streak.
        </p>
      </fieldset>
      <fieldset className="rounded-xl border border-line bg-white p-3">
        <legend className="px-1 text-xs font-semibold">Pause periods</legend>
        <p className="text-[10px] text-muted">
          Dates are inclusive. Leave end blank for an ongoing pause. Existing check-ins remain in
          history; paused dates do not add streak days.
        </p>
        {pauses.map((pause, index) => (
          <div key={pause.id} className="mt-3 space-y-2 rounded-lg bg-stone-50 p-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="text-xs">
                Pause start
                <input
                  type="date"
                  className={input}
                  value={pause.start}
                  onInput={(e) =>
                    onChange({
                      ...value,
                      pauses: pauses.map((p, i) =>
                        i === index ? { ...p, start: e.currentTarget.value } : p,
                      ),
                    })
                  }
                />
              </label>
              <label className="text-xs">
                Pause end (optional)
                <input
                  type="date"
                  min={pause.start}
                  className={input}
                  value={pause.end || ""}
                  onInput={(e) =>
                    onChange({
                      ...value,
                      pauses: pauses.map((p, i) =>
                        i === index ? { ...p, end: e.currentTarget.value || undefined } : p,
                      ),
                    })
                  }
                />
              </label>
            </div>
            <label className="block text-xs">
              Reason
              <input
                maxLength={200}
                className={input}
                value={pause.reason}
                onChange={(e) =>
                  onChange({
                    ...value,
                    pauses: pauses.map((p, i) =>
                      i === index ? { ...p, reason: e.target.value } : p,
                    ),
                  })
                }
              />
            </label>
            <button
              type="button"
              className={action}
              onClick={() =>
                onChange({ ...value, pauses: pauses.filter((p) => p.id !== pause.id) })
              }
            >
              Remove pause from draft
            </button>
          </div>
        ))}
        <button
          type="button"
          disabled={pauses.length >= 200}
          className={action + " mt-3"}
          onClick={() =>
            onChange({
              ...value,
              pauses: [...pauses, { id: crypto.randomUUID(), start: today, reason: "" }],
            })
          }
        >
          Add pause period
        </button>
      </fieldset>
      <fieldset className="rounded-xl border border-line bg-white p-3">
        <legend className="px-1 text-xs font-semibold">Completion notes</legend>
        <label className="block text-xs">
          Note date
          <input
            type="date"
            max={today}
            className={input}
            value={noteDay}
            onInput={(e) => setNoteDay(e.currentTarget.value)}
          />
        </label>
        <p className="mt-2 text-[10px] text-muted">
          {dates.includes(noteDay)
            ? "Completed on this date."
            : "No completion recorded on this date. Saving a note does not mark it complete."}
        </p>
        <textarea
          aria-label="Habit completion note"
          maxLength={2000}
          className={input}
          rows={3}
          value={value.completionNotes?.[noteDay] || ""}
          onChange={(e) => {
            if (!noteDay) return;
            const notes = { ...value.completionNotes };
            if (e.target.value) notes[noteDay] = e.target.value;
            else delete notes[noteDay];
            onChange({ ...value, completionNotes: notes });
          }}
        />
        <p className="mt-1 text-[10px] text-muted">
          {Object.keys(value.completionNotes || {}).length} dated notes. Save the habit to apply
          edits.
        </p>
      </fieldset>
    </div>
  );
}
export function HabitQuickContext({
  habit,
  today,
  onChange,
}: {
  habit: Habit;
  today: string;
  onChange: (updates: Partial<Habit>) => void;
}) {
  const paused = habitPaused(habit, today);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(habit.completionNotes?.[today] || "");
  const resume = () => {
    const end = new Date(`${today}T12:00:00Z`);
    end.setUTCDate(end.getUTCDate() - 1);
    return (habit.pauses || []).flatMap((pause): HabitPause[] =>
      pause.start <= today && (!pause.end || pause.end >= today)
        ? pause.start === today
          ? []
          : [{ ...pause, end: end.toISOString().slice(0, 10) }]
        : [pause],
    );
  };
  return (
    <div className="mt-2 space-y-2 text-[10px]">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!paused && (habit.pauses?.length || 0) >= 200}
          className={action}
          onClick={() =>
            onChange({
              pauses: paused
                ? resume()
                : [...(habit.pauses || []), { id: crypto.randomUUID(), start: today, reason: "" }],
            })
          }
        >
          {paused ? "Resume today" : "Pause habit"}
        </button>
        <button
          type="button"
          className={action}
          onClick={() => {
            setNote(habit.completionNotes?.[today] || "");
            setEditing(!editing);
          }}
        >
          {habit.completionNotes?.[today] ? "Edit today’s note" : "Add today’s note"}
        </button>
        {!habitScheduled(habit, today) && (
          <span className="self-center text-muted">Not scheduled today</span>
        )}
        {paused && <span className="self-center font-semibold text-amber-800">Paused today</span>}
      </div>
      {editing && (
        <div className="space-y-2">
          <textarea
            aria-label={`Today's note for ${habit.name}`}
            maxLength={2000}
            className={input}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <button
            type="button"
            className={action}
            onClick={() => {
              const notes = { ...habit.completionNotes };
              if (note.trim()) notes[today] = note.trim();
              else delete notes[today];
              onChange({ completionNotes: notes });
              setEditing(false);
            }}
          >
            Save note
          </button>
        </div>
      )}
      {!editing && habit.completionNotes?.[today] && (
        <p className="whitespace-pre-wrap break-words text-muted">{habit.completionNotes[today]}</p>
      )}
    </div>
  );
}
