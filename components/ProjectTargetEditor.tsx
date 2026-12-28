"use client";
import { useState } from "react";
import { useWorkspacePreferences } from "@/components/WorkspacePreferences";
import { validProjectTargets, type ProjectTargetsPreference } from "@/lib/projectTargets";
export function ProjectTargetEditor({
  project,
  milestones,
}: {
  project: string;
  milestones: string[];
}) {
  const { records, save } = useWorkspacePreferences();
  const entries =
    records.find(
      (r): r is ProjectTargetsPreference => r.id === "project-targets" && validProjectTargets(r),
    )?.entries || [];
  const saved = JSON.stringify(entries.filter((e) => e.project === project));
  const [editing, setEditing] = useState(false),
    [snapshot, setSnapshot] = useState(""),
    [draft, setDraft] = useState<Record<string, string>>({}),
    [message, setMessage] = useState("");
  const names = ["", ...milestones];
  return (
    <details className="mt-3 border-t border-line pt-2 text-xs">
      <summary className="min-h-11 cursor-pointer font-semibold">
        Project & milestone targets
      </summary>
      <p className="my-2 text-[11px] text-muted">
        Planning dates only. Saving does not reschedule tasks or create reminders. Use Rename
        project safely to carry these dates to a new name. Editing an individual task’s project does
        not transfer dates.
      </p>
      {!editing ? (
        <>
          <ul className="space-y-1">
            {names.map((name) => (
              <li key={name}>
                {name || "Project"} ·{" "}
                {entries.find((e) => e.project === project && e.milestone === name)?.date ||
                  "No target"}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn-theme mt-2 min-h-11 rounded-lg border border-line px-3"
            onClick={() => {
              setSnapshot(saved);
              setDraft(
                Object.fromEntries(
                  names.map((n) => [
                    n,
                    entries.find((e) => e.project === project && e.milestone === n)?.date || "",
                  ]),
                ),
              );
              setEditing(true);
              setMessage("");
            }}
          >
            Edit targets
          </button>
        </>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            try {
              if (snapshot !== saved)
                throw Error(
                  "Targets changed on another save. Cancel and reopen to review the latest dates.",
                );
              const next: ProjectTargetsPreference = {
                id: "project-targets",
                entries: [
                  ...entries.filter((e) => e.project !== project || !names.includes(e.milestone)),
                  ...names
                    .filter((n) => draft[n])
                    .map((n) => ({ project, milestone: n, date: draft[n] })),
                ],
              };
              if (!validProjectTargets(next)) throw Error("Check dates and target limits (500).");
              save([...records.filter((r) => r.id !== "project-targets"), next]);
              setEditing(false);
              setMessage("Targets saved locally; check sync status for account saving.");
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "Could not save targets.");
            }
          }}
        >
          {names.map((name) => (
            <label className="block" key={name}>
              {name || "Project target"}
              <input
                aria-label={`${name || "Project"} target date`}
                type="date"
                value={draft[name] || ""}
                onChange={(e) => setDraft({ ...draft, [name]: e.target.value })}
                className="mt-1 min-h-11 w-full rounded-lg border border-line bg-white p-2"
              />
            </label>
          ))}
          <div className="flex flex-wrap gap-2">
            <button className="btn-theme min-h-11 rounded-lg border border-line px-3">
              Save targets
            </button>
            <button
              type="button"
              className="btn-theme min-h-11 rounded-lg border border-line px-3"
              onClick={() => setEditing(false)}
            >
              Cancel targets
            </button>
          </div>
        </form>
      )}
      {message && (
        <p role="status" className="mt-2 text-[11px]">
          {message}
        </p>
      )}
    </details>
  );
}
