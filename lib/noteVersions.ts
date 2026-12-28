import type { KeepNote, KeepNoteChecklistItem } from "@/types/dashboard";
import { isEncryptedPayload } from "@/lib/crypto";
export type NoteVersion = {
  id: string;
  at: number;
  content: string;
  isEncrypted?: boolean;
  title?: string;
  checklist?: KeepNoteChecklistItem[];
  images?: string[];
  imageUrl?: string;
};
const size = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;
const encrypted = (note: Partial<KeepNote>) =>
  !!note.isEncrypted || isEncryptedPayload(note.content || "");
export function validNoteVersions(value: unknown, locked = false): boolean {
  return (
    value === undefined ||
    (Array.isArray(value) &&
      value.length <= 20 &&
      size(value) <= 500000 &&
      new Set(value.map((v) => v?.id)).size === value.length &&
      value.every(
        (v) =>
          v &&
          typeof v.id === "string" &&
          !!v.id &&
          typeof v.at === "number" &&
          Number.isFinite(v.at) &&
          v.at >= 0 &&
          typeof v.content === "string" &&
          typeof v.isEncrypted === "boolean" &&
          v.isEncrypted === locked &&
          (locked
            ? isEncryptedPayload(v.content) &&
              v.title === undefined &&
              v.checklist === undefined &&
              v.images === undefined &&
              v.imageUrl === undefined
            : typeof v.title === "string" && !isEncryptedPayload(v.content)) &&
          (v.checklist === undefined ||
            (Array.isArray(v.checklist) &&
              v.checklist.every(
                (r: KeepNoteChecklistItem) =>
                  r &&
                  typeof r.id === "string" &&
                  typeof r.text === "string" &&
                  typeof r.done === "boolean",
              ))) &&
          (v.images === undefined ||
            (Array.isArray(v.images) &&
              v.images.every((image: unknown) => typeof image === "string"))) &&
          (v.imageUrl === undefined || typeof v.imageUrl === "string"),
      ))
  );
}
export function updateNoteWithVersion(
  note: KeepNote,
  updates: Partial<KeepNote>,
  now = Date.now(),
): KeepNote {
  const next = { ...note, ...updates, updatedAt: now };
  if (encrypted(note) !== encrypted(next)) return { ...next, versions: undefined };
  if (updates.versions !== undefined) return next;
  const snapshot = (n: KeepNote): Omit<NoteVersion, "id" | "at"> =>
    encrypted(n)
      ? { content: n.content, isEncrypted: true }
      : {
          title: n.title,
          content: n.content,
          isEncrypted: false,
          checklist: n.checklist,
          images: n.images,
          imageUrl: n.imageUrl,
        };
  const before = snapshot(note);
  if (JSON.stringify(before) === JSON.stringify(snapshot(next))) return next;
  const entry = { ...before, id: crypto.randomUUID(), at: note.updatedAt };
  if (size([entry]) > 500000) return next;
  let versions = [...(note.versions || []), entry].slice(-20);
  while (size(versions) > 500000) versions.shift();
  return { ...next, versions };
}
