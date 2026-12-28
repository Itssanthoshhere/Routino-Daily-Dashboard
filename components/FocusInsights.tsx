"use client";
import { useState } from "react";
import { useFocusWorkspace } from "@/components/FocusWorkspace";
import type { FocusSession } from "@/lib/focusWorkspace";
import { focusInsightGroups } from "@/lib/focusInsights";
export function FocusInsights({ rows }: { rows: FocusSession[] }) {
  const { tasks } = useFocusWorkspace(),
    [group, setGroup] = useState<"task" | "project" | "month">("task");
  const groups = focusInsightGroups(rows, tasks, group),
    total = rows.reduce((n, r) => n + r.minutes, 0);
  return (
    <details className="mt-3 rounded-xl border border-line bg-stone-50 p-3">
      <summary className="min-h-11 cursor-pointer font-semibold">Focus insights</summary>
      <label className="my-2 block">
        Group focus by
        <select
          aria-label="Group focus by"
          value={group}
          onChange={(e) => setGroup(e.target.value as typeof group)}
          className="ml-2 min-h-11 rounded-lg border border-line bg-white p-2"
        >
          <option value="task">Task</option>
          <option value="project">Project</option>
          <option value="month">Month</option>
        </select>
      </label>
      <p className="mb-3 text-[10px] text-muted">
        Uses the history filters above. Task labels come from recorded sessions; project groups use
        current task assignments, not historical project snapshots. Missing tasks have no current
        project. Months use local completion dates.
      </p>
      <ul className="max-h-64 space-y-3 overflow-auto">
        {groups.map((g) => (
          <li key={g.key}>
            <div className="flex flex-wrap justify-between gap-2">
              <strong className="break-words">{g.label}</strong>
              <span>
                {g.minutes} min · {g.sessions} {g.sessions === 1 ? "session" : "sessions"}
              </span>
            </div>
            <progress
              aria-label={`${g.label} recorded focus`}
              value={g.minutes}
              max={Math.max(total, 1)}
              className="mt-1 h-1.5 w-full accent-forest"
            />
          </li>
        ))}
      </ul>
      {!groups.length && <p>No recorded sessions match these filters.</p>}
    </details>
  );
}
