import type { Task } from "@/types/dashboard";
import { validProjectTargets, type ProjectTargetsPreference } from "@/lib/projectTargets";
const key = (value: string) => value.trim().normalize("NFKC").toLowerCase();
export function renameProject(
  tasks: Task[],
  targets: ProjectTargetsPreference | undefined,
  source: string,
  name: string,
) {
  const title = name.trim().normalize("NFKC"),
    destination = key(title);
  if (!title || title.length > 100) throw Error("Enter a project name up to 100 characters.");
  if (!tasks.some((t) => key(t.projectName || "") === source))
    throw Error("The source project is no longer available.");
  if (destination !== source && tasks.some((t) => key(t.projectName || "") === destination))
    throw Error("That project already exists. Choose a different name.");
  const entries = (targets?.entries || []).map((e) =>
    e.project === source ? { ...e, project: destination } : e,
  );
  const preference: ProjectTargetsPreference = { id: "project-targets", entries };
  if (!validProjectTargets(preference))
    throw Error("Target dates conflict with the destination project.");
  const next = tasks.map((t) =>
    key(t.projectName || "") === source
      ? {
          ...t,
          projectName: title,
          ...(t.recurrenceTemplate
            ? { recurrenceTemplate: { ...t.recurrenceTemplate, projectName: title } }
            : {}),
        }
      : t,
  );
  return {
    tasks: next,
    targets: preference,
    taskCount: next.filter((t, i) => t !== tasks[i]).length,
    targetCount: entries.filter((e) => e.project === destination).length,
  };
}
/** Keep the two local draft keys aligned before changing React state or queuing sync. */
export function saveProjectRenameDraft(
  write: (key: string, value: string) => void,
  tasks: Task[],
  preferences: unknown[],
  previousTasks: Task[],
) {
  write("routino_tasks", JSON.stringify(tasks));
  try {
    write("routino_workspace_preferences", JSON.stringify(preferences));
  } catch (error) {
    write("routino_tasks", JSON.stringify(previousTasks));
    throw error;
  }
}
