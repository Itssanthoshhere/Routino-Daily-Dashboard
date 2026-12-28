import { sectionSearchExcerpt, type SearchField } from "@/lib/sectionSearch";
import { NoteSearchHighlight } from "@/components/NoteSearchHighlight";
export function SectionSearchMatch({ fields, query }: { fields: SearchField[]; query: string }) {
  const match = sectionSearchExcerpt(fields, query);
  return match ? (
    <p className="mt-2 break-words rounded-lg bg-amber-50/60 px-2 py-1.5 text-[11px] leading-relaxed text-muted">
      <span className="font-medium">{match.label} match · </span>
      <NoteSearchHighlight text={match.text} query={query} />
    </p>
  ) : null;
}
