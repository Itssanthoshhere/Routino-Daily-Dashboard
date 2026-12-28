"use client";
import { TaskPanelHeading } from "./TaskPanelHeading";
import { GitBranch, CheckCircle2 } from "lucide-react";
import type { Task } from "@/types/dashboard";
import { dependencyOverview } from "@/lib/taskDependencies";
export function TaskDependencies({
  tasks,
  onOpen,
}: {
  tasks: Task[];
  onOpen: (id: string) => void;
}) {
  const rows = dependencyOverview(tasks);
  return (
    <details className="group/taskpanel rounded-2xl border border-line bg-white text-xs shadow-sm">
      <TaskPanelHeading
        icon={<GitBranch size={19} />}
        title="Task dependencies"
        subtitle="Review what needs to happen first."
        metric={`${rows.length} blocked tasks`}
      />
      <div className="max-h-[32rem] overflow-y-auto border-t border-line p-4 sm:p-5">
        <p className="mb-4 text-[11px] leading-relaxed text-muted">
          Review prerequisites before starting. Missing references and cycles need your review;
          nothing is automatically completed or rescheduled.
        </p>
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.task.id} className="rounded-xl border border-line bg-stone-50/60 p-4">
              <button
                type="button"
                className="min-h-11 break-words font-semibold text-forest hover:underline"
                onClick={() => onOpen(row.task.id)}
              >
                {row.task.title}
              </button>
              {row.cycle && (
                <p className="my-2 rounded-lg bg-amber-50 p-3 text-amber-900">
                  Circular dependency detected.
                </p>
              )}
              <ul>
                {row.blockers.map((blocker) => (
                  <li key={blocker.id}>
                    {blocker.task ? (
                      <button
                        type="button"
                        className="btn-theme my-1 min-h-11 w-full break-words rounded-xl border border-line bg-white px-3 py-2 text-left"
                        onClick={() => onOpen(blocker.id)}
                      >
                        Open prerequisite: {blocker.task.title}
                      </button>
                    ) : (
                      <p className="my-2 break-words rounded-lg bg-amber-50 p-3 text-amber-900">
                        Missing prerequisite · {blocker.id}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        {!rows.length && (
          <div className="flex items-start gap-3 rounded-xl bg-forest/5 p-4">
            <span
              aria-hidden="true"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-forest"
            >
              <CheckCircle2 size={18} />
            </span>
            <div>
              <p className="font-semibold text-ink">No blocked tasks</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                No unresolved prerequisites in loaded tasks.
              </p>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
