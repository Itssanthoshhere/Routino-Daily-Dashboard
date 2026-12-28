"use client";
import type { Task } from "@/types/dashboard";
import { FocusHistoryPanel } from "@/components/FocusHistoryPanel";
import { createContext, useContext, useState, useEffect } from "react";
import {
  recordedTaskMinutes,
  focusPreferences,
  validFocusRecord,
  taskFocusMinutes,
  type FocusRecord,
  type FocusPreferences,
} from "@/lib/focusWorkspace";
const Context = createContext<{
  tasks: Task[];
  now: Date;
  records: FocusRecord[];
  save: (records: FocusRecord[]) => void;
}>({ tasks: [], now: new Date(), records: [], save: () => {} });
export function FocusWorkspaceProvider({
  tasks = [],
  records,
  onChange,
  children,
}: {
  tasks?: Task[];
  records: FocusRecord[];
  onChange: (records: FocusRecord[]) => void;
  children: React.ReactNode;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  return (
    <Context.Provider value={{ tasks, records, save: onChange, now }}>{children}</Context.Provider>
  );
}
export const useFocusWorkspace = () => useContext(Context);
export function FocusPreferencesEditor() {
  const { records, save } = useFocusWorkspace();
  const [draft, setDraft] = useState<FocusPreferences>(() => focusPreferences(records));
  const [message, setMessage] = useState("");
  return (
    <details className="mt-3 rounded-xl border border-line bg-white p-3">
      <summary className="cursor-pointer text-[11px] font-semibold">
        Focus hours, breaks & travel buffers
      </summary>
      <p className="mt-2 text-[11px] text-muted">
        Local time. Buffers protect both sides of timed events; breaks protect recovery time after
        events and between suggestions. All-day events remain blocked.
      </p>
      <div className="mt-3 flex flex-wrap gap-1">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, index) => (
          <button
            type="button"
            key={day}
            aria-pressed={draft.days.includes(index)}
            className={`rounded-lg border px-2 py-1 text-[11px] ${draft.days.includes(index) ? "border-forest bg-forest text-white" : "border-line"}`}
            onClick={() =>
              setDraft({
                ...draft,
                days: draft.days.includes(index)
                  ? draft.days.filter((d) => d !== index)
                  : [...draft.days, index],
              })
            }
          >
            {day}
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {(
          [
            ["start", "Start"],
            ["end", "Finish"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="text-[11px]">
            {label}
            <input
              type="time"
              value={draft[key]}
              className="mt-1 w-full rounded-lg border border-line p-2"
              onInput={(e) => setDraft({ ...draft, [key]: e.currentTarget.value })}
            />
          </label>
        ))}
        {(
          [
            ["breakMinutes", "Break (minutes)"],
            ["bufferMinutes", "Travel / preparation (minutes)"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="text-[11px]">
            {label}
            <input
              type="number"
              min="0"
              max="120"
              value={Number.isFinite(draft[key]) ? draft[key] : ""}
              className="mt-1 w-full rounded-lg border border-line p-2"
              onChange={(e) => setDraft({ ...draft, [key]: e.target.valueAsNumber })}
            />
          </label>
        ))}
      </div>
      <button
        type="button"
        className="btn-theme mt-3 text-[11px]"
        onClick={() => {
          if (!validFocusRecord(draft)) {
            setMessage(
              "Choose at least one day, finish after start, and 0–120 minutes for breaks and buffers.",
            );
            return;
          }
          try {
            save([
              ...records.filter((r) => r.kind !== "preferences"),
              { ...draft, weeklyGoalMinutes: focusPreferences(records).weeklyGoalMinutes },
            ]);
            setMessage("Preferences saved; slots updated.");
          } catch {
            setMessage("Could not save preferences. Please retry.");
          }
        }}
      >
        Save focus preferences
      </button>
      <p role="status" className="mt-2 text-[11px] text-muted">
        {message}
      </p>
    </details>
  );
}
export function FocusHistory() {
  return <FocusHistoryPanel />;
}

export function TaskFocusProgress({
  taskId,
  estimatedMinutes,
}: {
  taskId: string;
  estimatedMinutes?: number;
}) {
  const { records, now } = useFocusWorkspace();
  const minutes = taskFocusMinutes(records, taskId, now);
  const total = recordedTaskMinutes(records, taskId);
  return estimatedMinutes ? (
    <span className="inline-flex rounded-md bg-forest/5 px-2 py-0.5 text-[10px] font-medium text-forest">
      {total} min recorded total · {estimatedMinutes} min estimated
      {minutes > 0 ? ` · ${minutes} today` : ""}
    </span>
  ) : minutes > 0 ? (
    <span className="inline-flex rounded-md bg-forest/5 px-2 py-0.5 text-[10px] font-medium text-forest">
      {minutes} min focused today
    </span>
  ) : null;
}

export function FocusGoalEditor() {
  const { records, save } = useFocusWorkspace();
  const preference = focusPreferences(records);
  const [draft, setDraft] = useState(
    preference.weeklyGoalMinutes ? String(preference.weeklyGoalMinutes) : "",
  );
  const [message, setMessage] = useState("");
  useEffect(
    () => setDraft(preference.weeklyGoalMinutes ? String(preference.weeklyGoalMinutes) : ""),
    [preference.weeklyGoalMinutes],
  );
  return (
    <details className="mt-3 rounded-xl border border-line bg-white p-3 text-xs">
      <summary className="min-h-8 cursor-pointer font-semibold">Weekly focus goal</summary>
      <label className="mt-2 block">
        Weekly goal (minutes, optional)
        <input
          aria-label="Weekly focus goal minutes"
          type="number"
          min="1"
          max="10080"
          step="1"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="mt-1 min-h-11 w-full rounded-lg border border-line p-2 text-base sm:text-xs"
        />
      </label>
      <p className="mt-2 text-[10px] text-muted">
        Monday–Sunday in your local timezone. Only completed timer sessions count; calendar bookings
        and breaks do not. Clear the field to remove the goal.
      </p>
      <button
        type="button"
        className="btn-theme mt-2 min-h-11 rounded-lg border border-line px-3 text-xs"
        onClick={() => {
          const next = {
            ...focusPreferences(records),
            weeklyGoalMinutes: draft ? Number(draft) : undefined,
          };
          if (!validFocusRecord(next)) {
            setMessage("Choose 1–10080 whole minutes, or leave blank.");
            return;
          }
          try {
            save([...records.filter((r) => r.kind !== "preferences"), next]);
            setMessage("Goal saved. Check sync status for account saving.");
          } catch {
            setMessage("Goal could not be saved.");
          }
        }}
      >
        Save weekly goal
      </button>
      <p role="status" className="mt-2">
        {message}
      </p>
    </details>
  );
}
