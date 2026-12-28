"use client";
import { useRef, useState } from "react";
import type { Habit } from "@/types/dashboard";
import {
  calendarDays,
  parseTypingImport,
  practiceDatesUpdate,
  typingImportPreview,
  typingSources,
  type TypingSource,
} from "@/lib/typingPractice";
import { typingPracticeSummary } from "@/lib/habitCounter";
import Link from "next/link";
import { TypingProgress } from "./TypingProgress";
import { habitWeek } from "@/lib/habitTargets";
const action = "btn-theme min-h-11 rounded-lg border border-line px-3 text-xs disabled:opacity-40";
const input = "min-h-11 max-w-full rounded-lg border border-line bg-white p-2 text-xs";

const labelDate = (day: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(
    new Date(day + "T12:00:00"),
  );

export function TypingPracticePanel({
  habit,
  today,
  onChange,
}: {
  habit: Habit;
  today: string;
  onChange: (updates: Partial<Habit>) => void;
}) {
  const [tab, setTab] = useState("Calendar"),
    [month, setMonth] = useState(today.slice(0, 7)),
    [selected, setSelected] = useState(today);
  const [goal, setGoal] = useState(habit.target?.frequency === "weekly" ? habit.target.count : 4);
  const [source, setSource] = useState<TypingSource>("keybr"),
    [zone, setZone] = useState("Asia/Kolkata");
  const [parsed, setParsed] = useState<ReturnType<typeof parseTypingImport> | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const request = useRef(0);
  const summary = typingPracticeSummary(habit, new Date(today + "T12:00:00"));
  const sessions = habit.typingSessions || [];
  const preview = parsed ? typingImportPreview(habit, parsed) : null;
  const daySessions = sessions.filter((s) => s.date === selected);
  const changeTab = (value: string) => {
    setTab(value);
    setNotice("");
  };
  const moveMonth = (amount: number) => {
    const d = new Date(month + "-01T12:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + amount);
    const next = d.toISOString().slice(0, 7);
    if (next >= "1000-01" && next <= today.slice(0, 7)) setMonth(next);
  };
  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Typing tools">
        {["Calendar", "Weekly goal", "Progress", "Import"].map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={tab === value}
            className={action + (tab === value ? " bg-forest text-white" : "")}
            onClick={() => changeTab(value)}
          >
            {value}
          </button>
        ))}
        <Link href="/typing-sync" className={action + " inline-flex items-center"}>
          Edclub sync ↗
        </Link>
      </div>
      <p className="text-muted">
        {summary.total} practice days · {summary.week} this week. All edits save through your
        existing account sync.
      </p>
      {notice && (
        <p role="status" className="rounded-lg bg-green-50 p-2 text-green-900">
          {notice}
        </p>
      )}
      {tab === "Calendar" && (
        <section aria-label="Practice calendar" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={action} onClick={() => moveMonth(-1)}>
              Previous month
            </button>
            <label>
              Practice month{" "}
              <input
                className={input}
                type="month"
                min="1000-01"
                max={today.slice(0, 7)}
                value={month}
                onChange={(e) => {
                  if (
                    /^\d{4}-\d{2}$/.test(e.target.value) &&
                    e.target.value >= "1000-01" &&
                    e.target.value <= today.slice(0, 7)
                  )
                    setMonth(e.target.value);
                }}
              />
            </label>
            <button
              type="button"
              className={action}
              disabled={month >= today.slice(0, 7)}
              onClick={() => moveMonth(1)}
            >
              Next month
            </button>
          </div>
          <p className="text-muted">
            Filled days have a saved check-in. Select a day, then confirm Add or Remove. Imported
            session metrics remain available even if you remove its check-in.
          </p>
          <div className="grid grid-cols-7 gap-1">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <span key={d} className="py-2 text-center text-[10px] text-muted">
                {d}
              </span>
            ))}
            {calendarDays(month).map((day) => (
              <button
                type="button"
                key={day}
                disabled={day > today}
                aria-label={`${day}${habit.completedDates.includes(day) ? ": Practised" : ": No check-in"}`}
                aria-pressed={selected === day}
                className={`min-h-11 min-w-0 rounded-lg border text-xs disabled:opacity-30 ${selected === day ? "ring-2 ring-forest ring-offset-1" : ""} ${habit.completedDates.includes(day) ? "border-forest bg-forest text-white" : "border-line bg-white"} ${day.slice(0, 7) !== month ? "opacity-40" : ""}`}
                onClick={() => setSelected(day)}
              >
                {Number(day.slice(-2))}
              </button>
            ))}
          </div>
          <div className="space-y-2 rounded-xl border border-line p-3">
            <strong>{labelDate(selected)}</strong>
            <p>
              {habit.completedDates.includes(selected)
                ? "Practice recorded"
                : "No check-in recorded"}{" "}
              · {daySessions.length} imported records
            </p>
            {habit.completionNotes?.[selected] && (
              <p className="whitespace-pre-wrap break-words text-muted">
                {habit.completionNotes[selected]}
              </p>
            )}
            <p className="text-muted">
              Sources:{" "}
              {Array.from(new Set(daySessions.map((s) => s.source))).join(", ") ||
                "No imported source for this date"}
            </p>
            <button
              type="button"
              className={action}
              disabled={selected > today}
              onClick={() => {
                const remove = habit.completedDates.includes(selected);
                onChange(
                  practiceDatesUpdate(
                    habit,
                    remove
                      ? habit.completedDates.filter((d) => d !== selected)
                      : [...habit.completedDates, selected],
                    today,
                  ),
                );
                setNotice(`${remove ? "Removed" : "Added"} check-in for ${labelDate(selected)}.`);
              }}
            >
              {habit.completedDates.includes(selected)
                ? "Remove selected check-in"
                : "Add selected check-in"}
            </button>
          </div>
        </section>
      )}
      {tab === "Weekly goal" && (
        <section className="space-y-3" aria-label="Typing weekly goal">
          <h4 className="font-semibold">A flexible Monday–Sunday goal</h4>
          <p>
            {habit.target?.frequency === "weekly"
              ? `${habitWeek(habit, today).count}/${habitWeek(habit, today).required} eligible days this week`
              : "No weekly goal set. Daily check-ins remain available."}
          </p>
          <p className="text-muted">
            One check-in per day. Existing pauses still apply. Changing this goal preserves previous
            dates and records the schedule change from today.
          </p>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (Number.isInteger(goal) && goal >= 1 && goal <= 7) {
                onChange({ target: { frequency: "weekly", count: goal } });
                setNotice(`Weekly target saved: ${goal} days.`);
              }
            }}
          >
            <label>
              Days per week{" "}
              <input
                aria-label="Typing days per week"
                type="number"
                min="1"
                max="7"
                required
                className={input + " ml-2 w-20"}
                value={Number.isNaN(goal) ? "" : goal}
                onChange={(e) => setGoal(e.target.valueAsNumber)}
              />
            </label>
            <button className={action}>Save weekly goal</button>
          </form>
          <button
            type="button"
            className={action}
            onClick={() => {
              onChange({ target: { frequency: "daily", count: 1 } });
              setNotice("Returned to daily check-ins.");
            }}
          >
            Use daily check-ins instead
          </button>
        </section>
      )}
      {tab === "Progress" && (
        <TypingProgress
          habit={habit}
          today={today}
          month={month}
          onMonth={setMonth}
          onImport={() => changeTab("Import")}
        />
      )}
      {tab === "Import" && (
        <section aria-label="Typing import preview" className="space-y-3">
          <h4 className="font-semibold">Preview before saving</h4>
          <p className="text-muted">
            Keybr JSON is supported directly (speed in characters/minute is divided by 5; time in
            milliseconds is converted to seconds). Other sites can use JSON or CSV with date
            (YYYY-MM-DD) or timestamp (ISO with timezone / epoch milliseconds), and optional wpm,
            accuracy (0–100), durationSeconds. Date-only records count practice days but supply no
            performance metrics. Edclub webpage totals alone cannot supply individual sessions.
          </p>
          <div className="flex flex-wrap gap-3">
            <label>
              Source{" "}
              <select
                className={input + " ml-2"}
                value={source}
                onChange={(e) => {
                  request.current++;
                  setSource(e.target.value as TypingSource);
                  setParsed(null);
                  setError("");
                  setBusy(false);
                }}
              >
                {typingSources.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Timestamp timezone{" "}
              <select
                className={input + " ml-2"}
                value={zone}
                onChange={(e) => {
                  request.current++;
                  setZone(e.target.value);
                  setParsed(null);
                  setError("");
                  setBusy(false);
                }}
              >
                {Array.from(
                  new Set([
                    "Asia/Kolkata",
                    Intl.DateTimeFormat().resolvedOptions().timeZone,
                    "UTC",
                  ]),
                ).map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-muted">
            Timezone applies to timestamps. Explicit date values stay as given. Select source and
            timezone before choosing the file. Files are parsed locally; only confirmed records are
            saved to your account. Maximum 10 MB / 10,000 rows, with 10,000 saved records per habit.
          </p>
          <label className="block">
            Choose typing JSON or CSV
            <input
              aria-label="Typing import file"
              type="file"
              accept=".json,.csv,application/json,text/csv"
              className="mt-2 block w-full min-w-0 text-xs"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                const id = ++request.current;
                setParsed(null);
                setError("");
                setNotice("");
                if (!file) return;
                if (file.size > 10_000_000) {
                  setError("Use a file smaller than 10 MB.");
                  return;
                }
                setBusy(true);
                try {
                  const result = parseTypingImport(await file.text(), source, today, zone);
                  if (id === request.current) setParsed(result);
                } catch (err) {
                  if (id === request.current)
                    setError(err instanceof Error ? err.message : "Unable to read this file.");
                } finally {
                  if (id === request.current) setBusy(false);
                }
              }}
            />
          </label>
          {busy && <p role="status">Reading preview…</p>}
          {error && (
            <p role="alert" className="text-red-800">
              {error}
            </p>
          )}
          {preview && (
            <div className="space-y-3 rounded-xl border border-line p-3">
              <p>
                {preview.total} input rows · {preview.added.length} new records ·{" "}
                {preview.newDates.length} new practice days
              </p>
              <p>
                {preview.existing} already saved · {preview.duplicates} duplicate rows in file ·{" "}
                {preview.rejected} rejected rows (invalid dates, future dates or invalid metrics).
              </p>
              <p className="text-muted">
                Duplicate matching uses source, timestamp or date, and metrics. Different websites
                may share a practice day; it still counts once. Import only records that represent
                typing practice.
              </p>
              <ul className="max-h-48 overflow-y-auto" aria-label="Import record preview">
                {preview.added.slice(0, 100).map((s) => (
                  <li key={s.id} className="border-b border-line py-2">
                    {s.date} · {s.source} ·{" "}
                    {s.wpm === undefined ? "WPM unavailable" : `${s.wpm} WPM`} ·{" "}
                    {s.accuracy === undefined ? "accuracy unavailable" : `${s.accuracy}%`} ·{" "}
                    {s.durationSeconds === undefined ? "time unavailable" : `${s.durationSeconds}s`}
                  </li>
                ))}
              </ul>
              {preview.added.length > 100 && (
                <p>
                  First 100 records shown; all {preview.added.length} new records will be saved.
                </p>
              )}
              {!preview.capacity && (
                <p role="alert">
                  This import exceeds 10,000 saved records. Nothing has been saved.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={action}
                  disabled={!preview.added.length || !preview.capacity}
                  onClick={() => {
                    if (!preview.added.length || !preview.capacity) return;
                    onChange({
                      ...practiceDatesUpdate(
                        habit,
                        [...habit.completedDates, ...preview.newDates],
                        today,
                      ),
                      typingSessions: [...sessions, ...preview.added],
                    });
                    setParsed(null);
                    setNotice(
                      `Added ${preview.added.length} records and ${preview.newDates.length} practice days.`,
                    );
                  }}
                >
                  Confirm import
                </button>
                <button
                  type="button"
                  className={action}
                  onClick={() => {
                    request.current++;
                    setParsed(null);
                  }}
                >
                  Discard preview
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
