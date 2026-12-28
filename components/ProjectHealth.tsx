"use client";
import { TaskPanelHeading } from "./TaskPanelHeading";
import { Activity } from "lucide-react";
import { useFocusWorkspace } from "./FocusWorkspace";
import { useWorkspacePreferences } from "./WorkspacePreferences";
import { projectHealth } from "@/lib/workspaceInsights";
import { localDay } from "@/lib/taskDates";
import type { ProjectTargetsPreference } from "@/lib/projectTargets";
import type { Task } from "@/types/dashboard";
export function ProjectHealth({
  tasks,
  onOpen,
}: {
  tasks: Task[];
  onOpen: (project: string) => void;
}) {
  const { now } = useFocusWorkspace(),
    { records } = useWorkspacePreferences();
  const targets =
    records.find((r): r is ProjectTargetsPreference => r.id === "project-targets")?.entries || [];
  const rows = projectHealth(tasks, targets, localDay(now));
  return (
    <details
      className="group/taskpanel mt-3 rounded-2xl border border-line bg-white text-xs"
      aria-label="Project health"
    >
      <TaskPanelHeading
        icon={<Activity size={19} />}
        title="Project health"
        subtitle="Spot blockers, overdue work and next actions."
        metric={`${rows.length} projects`}
      />
      <div className="max-h-[28rem] overflow-y-auto border-t border-line p-4 sm:p-5">
        <p className="my-2 text-xs text-muted">
          Loaded unfinished tasks and saved target dates. Missing prerequisites remain blocked; this
          view does not change tasks.
        </p>
        {!rows.length && (
          <p className="rounded-xl bg-stone-50 p-4 text-muted">
            No projects to review. Assign a project in the task editor to get started.
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.map((row) => (
            <section key={row.key} className="rounded-xl border border-line p-3 text-xs">
              <h4 className="font-semibold">{row.name}</h4>
              <p className="mt-2">
                {row.overdue.length} overdue tasks · {row.blocked.length} blocked ·{" "}
                {row.lateTargets.length} overdue targets
              </p>
              {row.lateTargets.map((t) => (
                <p key={t.milestone} className="mt-1 text-amber-800">
                  {t.milestone || "Project target"} · {t.date}
                </p>
              ))}
              <p className="mt-3 font-semibold">Next available actions</p>
              <ul>
                {row.next.slice(0, 3).map((task) => (
                  <li key={task.id} className="mt-1 break-words">
                    {task.title}
                  </li>
                ))}
              </ul>
              {!row.next.length && (
                <p className="mt-1 text-muted">
                  {row.open.length
                    ? "All open tasks have unresolved prerequisites."
                    : "No unfinished tasks."}
                </p>
              )}
              <button
                className="btn-theme mt-3 min-h-11 rounded-lg border border-line px-3"
                onClick={() => onOpen(row.key)}
              >
                Open {row.name} tasks
              </button>
            </section>
          ))}
        </div>
      </div>
    </details>
  );
}
