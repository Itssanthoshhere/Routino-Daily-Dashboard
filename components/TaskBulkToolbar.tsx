"use client";
import { useState } from "react";
import type { Task } from "@/types/dashboard";
import type { TaskBulkAction } from "@/lib/taskOrganization";
export function TaskBulkToolbar({
  count,
  onSelectVisible,
  onClear,
  onAction,
}: {
  count: number;
  onSelectVisible: () => void;
  onClear: () => void;
  onAction: (action: TaskBulkAction) => void;
}) {
  const [date, setDate] = useState(""),
    [category, setCategory] = useState<NonNullable<Task["category"]>>("work");
  return (
    <section
      aria-label="Bulk task actions"
      className="space-y-3 rounded-xl border border-forest/20 bg-white p-3 text-xs"
    >
      <div className="flex flex-wrap items-center gap-3">
        <strong>
          {count} unfinished task{count === 1 ? "" : "s"} selected
        </strong>
        <button className="text-forest underline" onClick={onSelectVisible}>
          Select visible unfinished tasks
        </button>
        <button className="text-muted underline" onClick={onClear}>
          Clear selection
        </button>
      </div>
      <p className="text-muted">
        Actions affect selected unfinished occurrences. Completed history stays unchanged. Undo is
        available after applying.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <button
          disabled={!count}
          className="btn-theme rounded-lg border border-line p-2 disabled:opacity-40"
          onClick={() => onAction({ type: "complete" })}
        >
          Complete selected
        </button>
        <label>
          Date
          <input
            aria-label="Bulk task date"
            type="date"
            value={date}
            onInput={(event) => setDate(event.currentTarget.value)}
            onChange={(event) => setDate(event.target.value)}
            className="ml-2 rounded-lg border border-line p-2"
          />
        </label>
        <button
          disabled={!count || !date}
          className="btn-theme rounded-lg border border-line p-2 disabled:opacity-40"
          onClick={() => onAction({ type: "date", date })}
        >
          Reschedule selected
        </button>
        <label>
          Category
          <select
            aria-label="Bulk task category"
            value={category}
            onChange={(event) => setCategory(event.target.value as typeof category)}
            className="ml-2 rounded-lg border border-line p-2"
          >
            {["work", "personal", "meeting", "urgent", "project", "travel"].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={!count}
          className="btn-theme rounded-lg border border-line p-2 disabled:opacity-40"
          onClick={() => onAction({ type: "category", category })}
        >
          Categorise selected
        </button>
      </div>
    </section>
  );
}
