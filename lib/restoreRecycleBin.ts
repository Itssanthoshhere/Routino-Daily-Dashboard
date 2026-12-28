import type { RecycleEntry } from "@/lib/recycleBin";
/** Only backup restore retains both histories; ordinary bin operations stay unchanged. */
export function retainRestoreRecycleBin(current: unknown, backup: unknown): RecycleEntry[] {
  const entries = new Map<string, RecycleEntry>();
  for (const value of [backup, current]) {
    if (!Array.isArray(value)) continue;
    for (const entry of value)
      if (entry && typeof entry.id === "string") entries.set(entry.id, entry);
  }
  return Array.from(entries.values());
}
