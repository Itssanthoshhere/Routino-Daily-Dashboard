"use client";
import { TaskPanelHeading } from "./TaskPanelHeading";
import { BriefcaseBusiness } from "lucide-react";
import { useState } from "react";
import type { Task } from "@/types/dashboard";
import { opportunityStages } from "@/lib/opportunityProgress";
import { taskTags } from "@/lib/taskOrganization";
import { useFocusWorkspace } from "@/components/FocusWorkspace";
import { localDay } from "@/lib/taskDates";
export function OpportunityBoard({
  tasks,
  onOpen,
}: {
  tasks: Task[];
  onOpen: (id: string) => void;
}) {
  const { now } = useFocusWorkspace();
  const [dueOnly, setDueOnly] = useState(false);
  const today = localDay(now);
  const roles = tasks.filter((t) => taskTags(t).includes("opportunity"));
  return (
    <details className="group/taskpanel rounded-2xl border border-line bg-white text-xs shadow-sm">
      <TaskPanelHeading
        icon={<BriefcaseBusiness size={19} />}
        title="Opportunity stages"
        subtitle="Keep applications and follow-ups moving."
        metric={`${roles.length} opportunities`}
      />
      <div className="max-h-[32rem] overflow-y-auto border-t border-line p-4 sm:p-5">
        <label className="mt-2 flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={dueOnly} onChange={(e) => setDueOnly(e.target.checked)} />
          Follow-ups due today or overdue only
        </label>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {opportunityStages.map((stage) => {
            const rows = roles.filter(
              (t) =>
                (t.opportunityProgress?.stage || "To apply") === stage &&
                (!dueOnly ||
                  (!t.checked &&
                    !t.skipped &&
                    stage !== "Closed" &&
                    !!t.opportunityProgress?.followUpDate &&
                    t.opportunityProgress.followUpDate <= today)),
            );
            return (
              <section key={stage} className="min-w-0 rounded-xl border border-line p-3">
                <h4 className="font-semibold">
                  {stage} · {rows.length}
                </h4>
                {rows.map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => onOpen(t.id)}
                    className="btn-theme mt-2 min-h-11 w-full break-words rounded-lg bg-stone-50 p-2 text-left"
                  >
                    <span>{t.title}</span>
                    <span className="mt-1 block text-[10px] text-muted">
                      {t.checked
                        ? "Task completed"
                        : t.skipped
                          ? "Task skipped"
                          : t.opportunityProgress?.followUpDate
                            ? `Follow up ${t.opportunityProgress.followUpDate}${t.opportunityProgress.followUpDate <= today && stage !== "Closed" ? " · Due for review" : ""}`
                            : "No follow-up date"}
                    </span>
                  </button>
                ))}
              </section>
            );
          })}
        </div>
        <p className="mt-2 text-[10px] text-muted">
          Existing opportunity-tagged tasks only. Opening a role does not change its stage or
          completion.
        </p>
      </div>
    </details>
  );
}
