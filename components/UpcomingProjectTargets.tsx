"use client";
import { TaskPanelHeading } from "./TaskPanelHeading";
import { CalendarCheck2 } from "lucide-react";
import { useState } from "react";
import { useWorkspacePreferences } from "@/components/WorkspacePreferences";
import { validProjectTargets, type ProjectTargetsPreference } from "@/lib/projectTargets";
import type { Task } from "@/types/dashboard";
import { upcomingProjectTargets } from "@/lib/upcomingProjectTargets";
import { useLocalDay } from "@/hooks/useLocalDay";
import { localDay } from "@/lib/taskDates";
export function UpcomingProjectTargets({
  tasks,
  onSelect,
}: {
  tasks: Task[];
  onSelect: (key: string) => void;
}) {
  const { records } = useWorkspacePreferences(),
    [period, setPeriod] = useState("all"),
    [includeCompleted, setIncludeCompleted] = useState(false);
  const today = localDay(useLocalDay());
  const entries =
    records.find(
      (r): r is ProjectTargetsPreference => r.id === "project-targets" && validProjectTargets(r),
    )?.entries || [];
  const rows = upcomingProjectTargets(tasks, entries, today, period, includeCompleted);
  return (
    <details className="group/taskpanel mt-3 rounded-2xl border border-line bg-white text-xs">
      <TaskPanelHeading
        icon={<CalendarCheck2 size={19} />}
        title="Upcoming project targets"
        subtitle="Review saved project and milestone dates."
        metric={`${rows.length} targets`}
      />
      <div className="max-h-[28rem] overflow-y-auto border-t border-line p-4 sm:p-5">
        <p className="my-2 text-muted">
          Saved planning dates in chronological order. This list creates no reminders and changes no
          deadlines. Missing or renamed sources remain listed for review.
        </p>
        <div className="flex flex-wrap gap-3">
          <label>
            Target period
            <select
              aria-label="Target period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="ml-2 min-h-11 rounded-lg border border-line bg-white p-2"
            >
              <option value="all">All dates</option>
              <option value="overdue">Overdue</option>
              <option value="week">Next 7 days</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={includeCompleted}
              onChange={(e) => setIncludeCompleted(e.target.checked)}
            />
            Include completed targets
          </label>
        </div>
        <ul className="mt-3 max-h-64 space-y-2 overflow-auto">
          {rows.map((r) => (
            <li
              key={JSON.stringify([r.project, r.milestone])}
              className="rounded-lg border border-line p-3"
            >
              <p className="font-semibold">
                {r.group?.name || r.project}
                {r.milestone ? ` · ${r.milestone}` : ""}
              </p>
              <p className="my-2 text-muted">
                {r.date} ·{" "}
                {r.complete
                  ? "Complete"
                  : r.date < today
                    ? "Overdue"
                    : r.date === today
                      ? "Today"
                      : "Upcoming"}
                {!r.found ? " · Source unavailable or renamed" : ""}
              </p>
              {r.found && (
                <button
                  type="button"
                  className="btn-theme min-h-11 rounded-lg border border-line px-3"
                  onClick={() => onSelect(r.project)}
                >
                  View project tasks
                </button>
              )}
            </li>
          ))}
        </ul>
        {!rows.length && (
          <p className="mt-3 text-muted">
            No targets match these filters. Set dates under Project & milestone targets.
          </p>
        )}
      </div>
    </details>
  );
}
