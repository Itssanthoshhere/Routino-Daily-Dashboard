import { noteHighlightParts } from "@/lib/noteSearch";

export function NoteSearchHighlight({ text, query }: { text: string; query: string }) {
  return (
    <>
      {noteHighlightParts(text, query).map((part, index) =>
        part.matched ? (
          <mark key={index} className="rounded-sm bg-amber-200 px-0.5 text-[#33250a]">
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </>
  );
}
