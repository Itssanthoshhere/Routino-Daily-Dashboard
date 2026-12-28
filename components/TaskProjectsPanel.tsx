"use client";
import { TaskPanelHeading } from "./TaskPanelHeading";
import { Folders } from "lucide-react";
import { ProjectHealth } from "./ProjectHealth";
import { ProjectRename } from "@/components/ProjectRename";
import { UpcomingProjectTargets } from "@/components/UpcomingProjectTargets";
import { useContext } from "react";
import { AccountStorageContext } from "@/components/AccountStorage";
import { ProjectTargetEditor } from "@/components/ProjectTargetEditor";
import { useFocusWorkspace } from "@/components/FocusWorkspace";
import { effortSummary } from "@/lib/workload";
import type { Task } from "@/types/dashboard";
import { taskProjectGroups } from "@/lib/taskOrganization";
export function TaskProjectsPanel({
  tasks,
  onSelect,
  onAdd,
  onRename,
}: {
  onRename?: (source: string, name: string, snapshot: string) => void;
  tasks: Task[];
  onSelect: (project: string) => void;
  onAdd: () => void;
}) {
  const { records } = useFocusWorkspace();
  const account = useContext(AccountStorageContext);
  const groups = taskProjectGroups(tasks);
  return (
    <details className="group/taskpanel rounded-2xl border border-line bg-white text-xs shadow-sm">
      <TaskPanelHeading
        icon={<Folders size={19} />}
        title="Project groups"
        subtitle="Organise tasks around milestones and shared goals."
        metric={`${groups.length} projects`}
      />
      <div className="max-h-[32rem] overflow-y-auto border-t border-line p-4 sm:p-5">
        <p className="mt-2 text-xs text-muted">
          Assign a project and optional milestone when adding or editing a task. Existing tasks stay
          in their current categories.
        </p>
        <ProjectHealth tasks={tasks} onOpen={onSelect} />
        <UpcomingProjectTargets tasks={tasks} onSelect={onSelect} />
        {!groups.length && (
          <button
            className="btn-theme mt-3 rounded-lg border border-line px-3 py-2 text-xs"
            onClick={onAdd}
          >
            Add a project task
          </button>
        )}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {groups.map((group) => (
            <section key={group.key} className="rounded-xl border border-line p-3">
              <button
                className="text-left text-sm font-semibold text-forest hover:underline"
                onClick={() => onSelect(group.key)}
              >
                {group.name}
              </button>
              <p className="mt-1 text-xs text-muted">
                {group.completed} of {group.tasks.length} tasks completed
              </p>
              <p className="mt-2 text-[11px] text-muted">
                {effortSummary(group.tasks, records).estimated} min estimated unfinished ·{" "}
                {effortSummary(group.tasks, records).recorded} min recorded focus ·{" "}
                {effortSummary(group.tasks, records).unknown} open tasks without estimates
              </p>
              <progress
                className="mt-2 h-2 w-full accent-forest"
                aria-label={`${group.name} progress`}
                max={group.tasks.length}
                value={group.completed}
              />
              {group.milestones.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs">
                  {group.milestones.map((milestone) => (
                    <li key={milestone.name} className="flex justify-between gap-2">
                      <span>{milestone.name}</span>
                      <span
                        className={
                          milestone.completed === milestone.total ? "text-green-700" : "text-muted"
                        }
                      >
                        {milestone.completed}/{milestone.total}
                        {milestone.completed === milestone.total ? " · complete" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <>
                {onRename && (
                  <ProjectRename
                    key={`${account}:${group.key}`}
                    project={group.key}
                    tasks={tasks}
                    onRename={onRename}
                  />
                )}
              </>
              <ProjectTargetEditor
                key={`${account}:${group.key}`}
                project={group.key}
                milestones={group.milestones.map((m) => m.name)}
              />
            </section>
          ))}
        </div>
      </div>
    </details>
  );
}
