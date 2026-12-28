"use client";
import { TaskPanelHeading } from "./TaskPanelHeading";
import { Clock3 } from "lucide-react";
import { localDay, taskDueDay } from "@/lib/taskDates";
import type { Task, DashboardEvent } from "@/types/dashboard";
import { useFocusWorkspace } from "@/components/FocusWorkspace";
import { focusPreferences } from "@/lib/focusWorkspace";
import { dailyWorkload } from "@/lib/workload";
export function DailyWorkload({ tasks, events }: { tasks: Task[]; events: DashboardEvent[] }) {
  const { records, now } = useFocusWorkspace();
  const result = dailyWorkload(tasks, events, focusPreferences(records), now);
  return (
    <details className="group/taskpanel rounded-2xl border border-line bg-white text-xs shadow-sm">
      <TaskPanelHeading
        icon={<Clock3 size={19} />}
        title="Today’s workload"
        subtitle="Balance today’s tasks with your available time."
        metric={`${result.estimated} min estimated`}
      />
      <div className="max-h-[32rem] overflow-y-auto border-t border-line p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "Unfinished today", value: result.open },
            { label: "Without estimates", value: result.unknown },
            { label: "Loaded calendar gaps", value: `${result.freeMinutes} min` },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-stone-50 p-3">
              <span className="block text-[11px] text-muted">{item.label}</span>
              <span className="mt-1 block text-lg font-semibold text-ink">{item.value}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 rounded-xl border border-line p-3 text-muted">
          {result.unknown
            ? "Add missing estimates to compare the full workload with loaded calendar gaps."
            : result.estimated > result.freeMinutes
              ? `${result.estimated - result.freeMinutes} min above loaded calendar gaps`
              : "Estimated effort fits those loaded gaps"}
        </p>
        <ul className="mt-3 space-y-2">
          {tasks
            .filter(
              (t) =>
                !t.checked &&
                !t.skipped &&
                !t.inbox &&
                (taskDueDay(t.dueDate) === localDay(now) ||
                  (!t.dueDate && /\btoday\b/i.test(t.meta))),
            )
            .map((task) => (
              <li
                key={task.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-line p-3"
              >
                <span className="break-words">{task.title}</span>
                <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-1 text-[10px] text-muted">
                  {task.estimatedMinutes ? `${task.estimatedMinutes} min` : "Estimate missing"}
                </span>
              </li>
            ))}
        </ul>
        <p className="mt-2 text-xs text-muted">
          Add or edit an estimate in the task editor’s Estimated effort field (1–360 minutes).
        </p>
        <p className="mt-2 text-[10px] text-muted">
          Loaded events only; incomplete calendars may overstate availability. Estimates are
          whole-task amounts, not remaining effort. Recorded focus is not subtracted. This does not
          book or reschedule anything.
        </p>
      </div>
    </details>
  );
}
