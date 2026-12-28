"use client";
import { useState } from "react";
import type { QuickLink } from "@/types/dashboard";
export function SavedLinkCollections({
  selected,
  onApply,
}: {
  selected: QuickLink[];
  onApply: (ids: string[], name: string) => void;
}) {
  const [name, setName] = useState(""),
    [preview, setPreview] = useState(""),
    [message, setMessage] = useState("");
  const key = JSON.stringify([selected, name.trim()]);
  const button = "btn-theme min-h-11 rounded-lg border border-line px-3 text-xs";
  return (
    <details className="mt-3 rounded-xl border border-line p-3 text-xs">
      <summary className="min-h-11 cursor-pointer font-semibold">
        Move selected to collection
      </summary>
      <p className="my-2 text-muted">
        Selected visible links only. Blank clears the collection. Review status, tags and reminders
        stay unchanged. Workspace Undo is available after saving.
      </p>
      <label>
        Collection name
        <input
          aria-label="Collection name"
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Learning"
          className="mt-1 min-h-11 w-full rounded-lg border border-line p-2 text-base sm:text-xs"
        />
      </label>
      <button
        type="button"
        disabled={!selected.length}
        className={button + " mt-2 disabled:opacity-40"}
        onClick={() => {
          setPreview(key);
          setMessage("");
        }}
      >
        Preview collection move
      </button>
      {preview === key && (
        <div className="mt-3">
          <ul className="max-h-40 overflow-auto">
            {selected.map((link) => (
              <li key={link.id} className="break-words py-1">
                {link.title} · {link.readingCollection || "Unfiled"} → {name.trim() || "Unfiled"}
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!selected.length}
              className={button}
              onClick={() => {
                try {
                  onApply(
                    selected.map((l) => l.id),
                    name.trim(),
                  );
                  setPreview("");
                  setMessage(
                    "Collection change saved locally. Check sync status for account saving.",
                  );
                } catch {
                  setMessage("Could not save the collection change.");
                }
              }}
            >
              Confirm collection move
            </button>
            <button type="button" className={button} onClick={() => setPreview("")}>
              Cancel collection move
            </button>
          </div>
        </div>
      )}
      {message && (
        <p role="status" className="mt-2">
          {message}
        </p>
      )}
    </details>
  );
}
