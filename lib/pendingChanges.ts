import { isEncryptedPayload } from "@/lib/crypto";
const fields = [
  "tasks",
  "notes",
  "habits",
  "customEvents",
  "quickLinks",
  "workspacePreferences",
  "subscriptionBudgets",
  "focusRecords",
  "taskTemplates",
] as const;
export type PendingChange = {
  section: string;
  id: string;
  label: string;
  action: "Add" | "Edit" | "Delete" | "Save";
};
export function pendingChanges(
  patch: Record<string, any>,
  baseline: Record<string, any>,
): PendingChange[] {
  const rows: PendingChange[] = [];
  for (const section of fields) {
    const incoming = Array.isArray(patch[section]) ? patch[section] : [];
    const before = Array.isArray(baseline[section]) ? baseline[section] : null;
    const delta =
      section === "tasks"
        ? { replaceIds: patch.replaceTaskIds, deletedIds: patch.deletedTaskIds }
        : patch.collectionChanges?.[section];
    if (!Array.isArray(patch[section]) && !delta) continue;
    const changed = new Set<string>(
      (Array.isArray(delta?.replaceIds)
        ? delta.replaceIds
        : incoming.map((r: any) => r?.id)
      ).filter((id: unknown) => typeof id === "string"),
    );
    const deleted = new Set<string>(
      (Array.isArray(delta?.deletedIds) ? delta.deletedIds : []).filter(
        (id: unknown) => typeof id === "string",
      ),
    );
    const name = (record: any, id: string) =>
      section === "notes" &&
      (record?.isEncrypted ||
        isEncryptedPayload(typeof record?.content === "string" ? record.content : ""))
        ? "Protected note"
        : String(record?.title || record?.name || record?.summary || id).slice(0, 120);
    for (const id of Array.from(changed)) {
      const row = incoming.find((r: any) => r?.id === id);
      if (!row || deleted.has(id)) continue;
      rows.push({
        section,
        id,
        label: name(row, id),
        action: before ? (before.some((r: any) => r?.id === id) ? "Edit" : "Add") : "Save",
      });
    }
    for (const id of Array.from(deleted))
      rows.push({
        section,
        id,
        label: name(
          before?.find((r: any) => r?.id === id),
          id,
        ),
        action: "Delete",
      });
    if (delta?.orderIds && changed.size === 0 && deleted.size === 0)
      rows.push({ section, id: "order", label: "List order", action: "Edit" });
  }
  for (const field of ["focusMinutes", "soundEnabled", "activeNav"])
    if (Object.prototype.hasOwnProperty.call(patch, field))
      rows.push({ section: "settings", id: field, label: field, action: "Save" });
  return rows;
}
