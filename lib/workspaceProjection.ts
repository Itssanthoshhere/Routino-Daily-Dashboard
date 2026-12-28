/** Shared field lists keep routine sync separate from tracker archives and full exports. */
export const coreWorkspaceFields = [
  "tasks",
  "customEvents",
  "quickLinks",
  "focusMinutes",
  "soundEnabled",
  "habits",
  "notes",
  "activeNav",
  "workspacePreferences",
  "subscriptionBudgets",
  "focusRecords",
  "taskTemplates",
  "coreRevision",
  "updatedAt",
] as const;
const writable = new Set<string>([...coreWorkspaceFields, "subscriptions"]);
/** Include only server-side merge dependencies. Revision and away-session guards remain mandatory. */
export function workspaceSaveReadFields(body: Record<string, unknown>) {
  return Array.from(
    new Set([
      "coreRevision",
      "trackerRevision",
      "workspacePreferences",
      ...Object.keys(body).filter((key) => writable.has(key)),
    ]),
  );
}
export function projectWorkspace<T extends object>(
  data: T | null,
  fields: readonly string[],
): T | null {
  if (!data) return null;
  const allowed = new Set(fields);
  return Object.fromEntries(Object.entries(data).filter(([key]) => allowed.has(key))) as T;
}

/** Document inventory consumes these fields only, including task/service/claim attachments. */
export const documentWorkspaceFields = [
  "tasks",
  "subscriptions",
  "assetDocuments",
  "assetRecords",
] as const;
/** Keep all health checks (including encrypted-note detection and duplicate IDs) intact. */
export const healthWorkspaceFields = [
  ...documentWorkspaceFields,
  "notes",
  "habits",
  "quickLinks",
] as const;
