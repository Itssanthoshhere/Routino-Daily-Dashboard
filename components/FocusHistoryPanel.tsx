"use client";
import { FocusInsights } from "@/components/FocusInsights";
import { useState } from "react";
import { useFocusWorkspace } from "@/components/FocusWorkspace";
import { focusHistory, focusHistoryCsv } from "@/lib/focusHistory";
export function FocusHistoryPanel() {
  const { records } = useFocusWorkspace();
  const [query, setQuery] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [message, setMessage] = useState("");
  const invalid = !!from && !!to && from > to;
  const rows = invalid ? [] : focusHistory(records, query, from, to);
  return (
    <details className="mt-4 rounded-xl border border-line p-3 text-xs">
      <summary className="min-h-8 cursor-pointer font-semibold">
        Completed focus sessions · {focusHistory(records).length}
      </summary>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <label className="sm:col-span-2">
          Search focus history
          <input
            aria-label="Search focus history"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="mt-1 min-h-11 w-full rounded-lg border border-line p-2 text-base sm:text-xs"
          />
        </label>
        <label>
          Focus history from
          <input
            aria-label="Focus history from"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="mt-1 min-h-11 w-full rounded-lg border border-line p-2"
          />
        </label>
        <label>
          Focus history through
          <input
            aria-label="Focus history through"
            type="date"
            min={from || undefined}
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="mt-1 min-h-11 w-full rounded-lg border border-line p-2"
          />
        </label>
      </div>
      {invalid && <p role="alert">Through date must not be before the start.</p>}
      <p className="mt-2">
        {rows.length} sessions · {rows.reduce((n, r) => n + r.minutes, 0)} recorded minutes
      </p>
      <FocusInsights rows={rows} />
      <button
        type="button"
        disabled={!rows.length}
        className="btn-theme mt-2 min-h-11 rounded-lg border border-line px-3"
        onClick={() => {
          try {
            const url = URL.createObjectURL(
              new Blob([focusHistoryCsv(rows)], { type: "text/csv;charset=utf-8" }),
            );
            const a = document.createElement("a");
            a.href = url;
            a.download = "routino-focus-history.csv";
            document.body.appendChild(a);
            try {
              a.click();
            } finally {
              a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }
            setMessage("CSV download requested. Session records are unchanged.");
          } catch {
            setMessage("Could not create the download.");
          }
        }}
      >
        Export filtered focus CSV
      </button>
      <p role="status" className="mt-2">
        {message}
      </p>
      <ul className="mt-2 max-h-48 divide-y divide-line overflow-auto">
        {rows.map((r) => (
          <li key={r.id} className="py-2">
            <strong className="break-words">{r.taskTitle}</strong>
            <p className="text-muted">
              {r.minutes} min · {new Date(r.completedAt).toLocaleString()}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[10px] text-muted">
        Local-date filters. Only valid completed sessions count; all filtered rows are exported.
        Breaks and stopped timers are excluded.
      </p>
    </details>
  );
}
