"use client";
import { useState } from "react";
import type { Task } from "@/types/dashboard";
import { renameProject } from "@/lib/projectRename";
import { useWorkspacePreferences } from "@/components/WorkspacePreferences";
import { validProjectTargets, type ProjectTargetsPreference } from "@/lib/projectTargets";
export function ProjectRename({
  project,
  tasks,
  onRename,
}: {
  project: string;
  tasks: Task[];
  onRename: (source: string, name: string, snapshot: string) => void;
}) {
  const { records } = useWorkspacePreferences();
  const targets = records.find(
    (r): r is ProjectTargetsPreference => r.id === "project-targets" && validProjectTargets(r),
  );
  const [name, setName] = useState(""),
    [preview, setPreview] = useState<{
      snapshot: string;
      taskCount: number;
      targetCount: number;
    } | null>(null),
    [error, setError] = useState("");
  const snapshot = JSON.stringify([tasks, targets]);
  return (
    <details className="mt-3 border-t border-line pt-2 text-xs">
      <summary className="min-h-11 cursor-pointer font-semibold">Rename project safely</summary>
      <label className="block">
        New project name
        <input
          aria-label={`New name for ${project}`}
          value={name}
          maxLength={100}
          onChange={(e) => {
            setName(e.target.value);
            setPreview(null);
          }}
          className="mt-1 min-h-11 w-full rounded-lg border border-line p-2"
        />
      </label>
      <button
        type="button"
        className="btn-theme mt-2 min-h-11 rounded-lg border border-line px-3"
        onClick={() => {
          try {
            const result = renameProject(tasks, targets, project, name);
            setPreview({ snapshot, taskCount: result.taskCount, targetCount: result.targetCount });
            setError("");
          } catch (e) {
            setError(e instanceof Error ? e.message : "Unable to preview.");
          }
        }}
      >
        Preview project rename
      </button>
      {preview && (
        <section aria-label="Project rename preview" className="mt-2 rounded-lg bg-stone-50 p-3">
          <p>
            {preview.taskCount} {preview.taskCount === 1 ? "task" : "tasks"} · {preview.targetCount}{" "}
            {preview.targetCount === 1 ? "target date" : "target dates"}. Milestone names, due dates
            and history stay unchanged.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={snapshot !== preview.snapshot}
              className="btn-theme min-h-11 rounded-lg border border-line px-3"
              onClick={() => {
                try {
                  onRename(project, name, preview.snapshot);
                  setPreview(null);
                  setName("");
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Rename failed.");
                }
              }}
            >
              Confirm project rename
            </button>
            <button
              type="button"
              className="btn-theme min-h-11 rounded-lg border border-line px-3"
              onClick={() => setPreview(null)}
            >
              Cancel rename
            </button>
          </div>
          {snapshot !== preview.snapshot && <p>Records changed. Preview again.</p>}
        </section>
      )}
      {error && (
        <p role="alert" className="mt-2">
          {error}
        </p>
      )}
    </details>
  );
}
