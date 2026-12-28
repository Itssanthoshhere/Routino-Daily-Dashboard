"use client";
import { useState } from "react";
import type { Habit } from "@/types/dashboard";
import { habitTrendRows, habitTrendsCsv } from "@/lib/habitTrends";
import { downloadText } from "@/lib/downloadText";
import { localDay } from "@/lib/taskDates";
export function HabitTrends({ habits }: { habits: Habit[] }) {
  const [days, setDays] = useState<30 | 90>(30);
  const rows = habitTrendRows(habits, days, localDay(new Date()));
  return (
    <details className="mt-4 rounded-xl border border-line bg-white p-3 text-xs">
      <summary className="min-h-11 cursor-pointer font-semibold">Long-term habit trends</summary>
      <div className="my-3 flex flex-wrap gap-2">
        <label>
          Period
          <select
            aria-label="Habit trend period"
            value={days}
            onChange={(e) => setDays(Number(e.target.value) as 30 | 90)}
            className="ml-2 min-h-11 rounded-lg border border-line bg-white p-2"
          >
            <option value="30">30 days</option>
            <option value="90">90 days</option>
          </select>
        </label>
        <button
          type="button"
          className="btn-theme min-h-11 rounded-lg border border-line px-3"
          onClick={() =>
            downloadText(habitTrendsCsv(rows), "routino-habit-trends.csv", "text/csv;charset=utf-8")
          }
        >
          Export habit trends CSV
        </button>
      </div>
      <p className="mb-3 text-muted">
        Recorded check-ins over the last {days} days, including today. Recorded schedule changes
        apply from their effective day. Earlier dates use current settings as context only; their
        historical schedule and creation date are unknown. Weekly targets have no daily completion
        score. Days-since counters are excluded.
      </p>
      <ul className="space-y-3">
        {habits
          .filter((h) => h.trackingMode !== "days-since")
          .map((h) => {
            const own = rows.filter((r) => r.id === h.id);
            const active = own.filter((r) => r.active);
            const count = own.filter((r) => r.completed).length;
            return (
              <li key={h.id} className="rounded-lg border border-line p-3">
                <strong className="break-words">{h.name}</strong>
                <p className="mt-1">
                  {count} recorded check-ins · {active.length} days scheduled and unpaused ·{" "}
                  {own.filter((r) => r.known).length}{" "}
                  {own.filter((r) => r.known).length === 1 ? "day" : "days"} with recorded schedule
                  coverage
                </p>
                {h.scheduleHistory?.length ? (
                  <details className="mt-2">
                    <summary className="min-h-11 cursor-pointer">
                      Schedule changes · {h.scheduleHistory.length}
                    </summary>
                    <ul>
                      {h.scheduleHistory.map((v) => (
                        <li key={v.from}>
                          {v.from} · {v.target?.frequency || "daily"} · {v.target?.count || 1}{" "}
                          target · {v.pauses?.length || 0} pause periods
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : (
                  <p className="mt-2 text-muted">No schedule changes recorded yet.</p>
                )}
                <div className="mt-2 flex flex-wrap gap-1" aria-label={`${h.name} daily history`}>
                  {own.map((r) => (
                    <span
                      key={r.day}
                      title={`${r.day}: ${r.completed ? "Recorded check-in" : r.active ? "No check-in recorded" : "Not scheduled or paused"}`}
                      aria-label={`${r.day}: ${r.completed ? "Recorded check-in" : r.active ? "No check-in recorded" : "Not scheduled or paused"}`}
                      className={`h-2.5 w-2.5 rounded-sm ${r.completed ? "bg-forest" : r.active ? "bg-stone-200" : "border border-line bg-white"}`}
                    />
                  ))}
                </div>
              </li>
            );
          })}
      </ul>
    </details>
  );
}
