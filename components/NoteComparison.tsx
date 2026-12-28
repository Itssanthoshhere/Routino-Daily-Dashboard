"use client";
import { compareNoteText, type NoteText } from "@/lib/noteComparison";
export function NoteComparison({ current, selected }: { current: NoteText; selected: NoteText }) {
  const diff = compareNoteText(current, selected);
  return (
    <section
      aria-label="Note version comparison"
      className="my-3 rounded-xl border border-line p-3 text-xs"
    >
      <h4 className="font-semibold">Changes if you use this version</h4>
      {diff.unchanged ? (
        <p className="mt-2">Text, title and checklist match the current draft.</p>
      ) : (
        <>
          {diff.titleChanged && (
            <p className="mt-2 break-words">
              Title: {current.title || "Untitled"} → {selected.title || "Untitled"}
            </p>
          )}
          <div className="mt-2 grid min-w-0 gap-2 sm:grid-cols-2">
            {[
              ["Current draft · removed or replaced", diff.currentLines, "bg-red-50"],
              ["Selected version · added or restored", diff.selectedLines, "bg-green-50"],
            ].map(([label, lines, color]) => (
              <div key={String(label)} className={`min-w-0 rounded-lg p-2 ${color}`}>
                <strong>{String(label)}</strong>
                <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words font-sans">
                  {(lines as string[]).join("\n") || "No text changes"}
                </pre>
              </div>
            ))}
          </div>
          {diff.omitted && (
            <p className="mt-2 text-muted">
              Showing the first 100 changed lines on each side. The full selected version is below.
            </p>
          )}
          <ul className="mt-2 space-y-1">
            {diff.checklist.map((item) => (
              <li key={item.id} className="break-words">
                Checklist:{" "}
                {item.before
                  ? `${item.before.done ? "✓" : "○"} ${item.before.text}`
                  : "Not present"}{" "}
                → {item.after ? `${item.after.done ? "✓" : "○"} ${item.after.text}` : "Removed"}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-2 text-muted">
        Comparison only. Unchanged surrounding lines are omitted; image references are not compared.
      </p>
    </section>
  );
}
