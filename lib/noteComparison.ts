import type { KeepNoteChecklistItem } from "@/types/dashboard";
export type NoteText = { title?: string; text: string; checklist?: KeepNoteChecklistItem[] };
/** Bounded prefix/suffix comparison; no content is persisted or sent to a provider. */
export function compareNoteText(current: NoteText, selected: NoteText) {
  const left = current.text.split("\n"),
    right = selected.text.split("\n");
  let start = 0,
    end = 0;
  while (start < left.length && start < right.length && left[start] === right[start]) start++;
  while (
    end < left.length - start &&
    end < right.length - start &&
    left[left.length - 1 - end] === right[right.length - 1 - end]
  )
    end++;
  const currentLines = left.slice(start, left.length - end),
    selectedLines = right.slice(start, right.length - end);
  const ids = Array.from(
    new Set([
      ...(current.checklist || []).map((i) => i.id),
      ...(selected.checklist || []).map((i) => i.id),
    ]),
  );
  const checklist = ids.flatMap((id) => {
    const before = current.checklist?.find((i) => i.id === id),
      after = selected.checklist?.find((i) => i.id === id);
    return JSON.stringify(before) === JSON.stringify(after) ? [] : [{ id, before, after }];
  });
  return {
    titleChanged: (current.title || "") !== (selected.title || ""),
    currentLines: currentLines.slice(0, 100),
    selectedLines: selectedLines.slice(0, 100),
    omitted: currentLines.length > 100 || selectedLines.length > 100,
    checklist,
    unchanged:
      current.text === selected.text &&
      JSON.stringify(current.checklist || []) === JSON.stringify(selected.checklist || []) &&
      (current.title || "") === (selected.title || ""),
  };
}
