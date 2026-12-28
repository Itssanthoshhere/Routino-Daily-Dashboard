"use client";
import { useState } from "react";
import type { QuickLink } from "@/types/dashboard";
import { saveReviewNote } from "@/lib/workspaceInsights";
export function SavedReviewNote({
  link,
  onSave,
}: {
  link: QuickLink;
  onSave: (link: QuickLink) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null),
    [message, setMessage] = useState("");
  const value = draft ?? link.readingReviewNote ?? "";
  return (
    <details className="mt-2 text-xs">
      <summary className="min-h-11 cursor-pointer py-3">
        Review note{link.readingReviewNote ? " · saved" : ""}
      </summary>
      <label>
        What did you learn?
        <textarea
          aria-label={`Review note for ${link.title}`}
          maxLength={2000}
          value={value}
          onChange={(e) => setDraft(e.target.value)}
          className="mt-2 min-h-24 w-full rounded-xl border border-line bg-white p-3 text-base sm:text-xs"
        />
      </label>
      <p className="mt-1 text-muted">Optional note; saving does not change review status.</p>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          className="btn-theme min-h-11 rounded-lg border border-line px-3"
          onClick={() => {
            onSave(saveReviewNote(link, value));
            setDraft(null);
            setMessage("Review note saved. Check sync status.");
          }}
        >
          Save review note
        </button>
        <button
          type="button"
          className="btn-theme min-h-11 rounded-lg border border-line px-3"
          onClick={() => {
            setDraft(null);
            setMessage("Draft discarded.");
          }}
        >
          Cancel note
        </button>
      </div>
      {message && (
        <p role="status" className="mt-2">
          {message}
        </p>
      )}
    </details>
  );
}
