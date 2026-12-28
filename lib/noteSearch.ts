import type { KeepNote } from "@/types/dashboard";
import { isEncryptedPayload } from "@/lib/crypto";

type SearchDocument = { title: string; text: string; checklist: string[] };
type DecryptedNote = { text: string; checklist?: { text: string }[] };
export function noteSearchDocument(
  note: KeepNote,
  unlocked: boolean,
  decrypted?: DecryptedNote,
): SearchDocument | null {
  const encrypted = note.isEncrypted || isEncryptedPayload(note.content);
  if (encrypted && (!unlocked || !decrypted)) return null;
  return {
    title: note.title,
    text: encrypted ? decrypted!.text : note.content,
    checklist: (encrypted ? decrypted!.checklist : note.checklist)?.map((item) => item.text) || [],
  };
}
const pattern = (query: string, global = false) =>
  new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), global ? "giu" : "iu");
export function noteSearchMatches(document: SearchDocument | null, query: string): boolean {
  const q = query.trim();
  if (!q) return true;
  return (
    !!document &&
    [document.title, document.text, ...document.checklist].some((text) => pattern(q).test(text))
  );
}
export function noteSearchExcerpt(
  document: SearchDocument | null,
  query: string,
): { kind: string; text: string } | null {
  const q = query.trim();
  if (!q || !document) return null;
  for (const { kind, text } of [
    { kind: "Text match", text: document.text },
    ...document.checklist.map((text) => ({ kind: "Checklist match", text })),
  ]) {
    const match = pattern(q).exec(text);
    if (!match) continue;
    const start = Math.max(0, match.index - 70),
      end = Math.min(text.length, match.index + match[0].length + 110);
    return {
      kind,
      text: `${start ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`,
    };
  }
  return null;
}
export function noteHighlightParts(
  text: string,
  query: string,
): { text: string; matched: boolean }[] {
  const q = query.trim();
  if (!q) return [{ text, matched: false }];
  const parts: { text: string; matched: boolean }[] = [];
  let offset = 0;
  for (const match of Array.from(text.matchAll(pattern(q, true)))) {
    if (match.index! > offset)
      parts.push({ text: text.slice(offset, match.index), matched: false });
    parts.push({ text: match[0], matched: true });
    offset = match.index! + match[0].length;
  }
  if (offset < text.length) parts.push({ text: text.slice(offset), matched: false });
  return parts;
}
