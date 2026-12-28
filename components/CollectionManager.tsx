"use client";
import { useState } from "react";
import type { QuickLink } from "@/types/dashboard";
export function CollectionManager({
  links,
  onApply,
}: {
  links: QuickLink[];
  onApply: (ids: string[], name: string) => void;
}) {
  const [source, setSource] = useState(""),
    [target, setTarget] = useState(""),
    [preview, setPreview] = useState(""),
    [message, setMessage] = useState("");
  const names = Array.from(
    new Set(links.map((l) => l.readingCollection).filter((n): n is string => !!n)),
  ).sort();
  const rows = links.filter((l) => !!source && l.readingCollection === source),
    key = JSON.stringify([rows, source, target.trim()]);
  const button = "btn-theme min-h-11 rounded-lg border border-line px-3 text-xs";
  return (
    <details className="mt-3 rounded-xl border border-line p-3 text-xs">
      <summary className="min-h-11 cursor-pointer font-semibold">
        Rename or merge collection
      </summary>
      <p className="my-2 text-muted">
        All links in the source collection are affected, including links hidden by current filters.
        An existing name merges collections; a new name renames. Blank unfiles links. Review states,
        tags and reminders are preserved. Workspace Undo is available.
      </p>
      <label className="block">
        Source collection
        <select
          aria-label="Source collection"
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setPreview("");
          }}
          className="mt-1 min-h-11 w-full rounded-lg border border-line bg-white p-2"
        >
          <option value="">Choose collection</option>
          {names.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-2 block">
        Destination collection
        <input
          aria-label="Destination collection"
          maxLength={60}
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          placeholder="Existing name to merge, new name to rename…"
          className="mt-1 min-h-11 w-full rounded-lg border border-line p-2 text-base sm:text-xs"
        />
      </label>
      <button
        type="button"
        disabled={!rows.length || source === target.trim()}
        className={button + " mt-2 disabled:opacity-40"}
        onClick={() => {
          setPreview(key);
          setMessage("");
        }}
      >
        Preview collection rename or merge
      </button>
      {preview === key && rows.length > 0 && (
        <div className="mt-3">
          <p>
            {rows.length} links · {source} → {target.trim() || "Unfiled"}
          </p>
          <ul className="my-2 max-h-32 overflow-auto">
            {rows.map((r) => (
              <li key={r.id} className="break-words py-1">
                {r.title}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={button}
              onClick={() => {
                try {
                  onApply(
                    rows.map((r) => r.id),
                    target.trim(),
                  );
                  setPreview("");
                  setSource("");
                  setTarget("");
                  setMessage("Collection updated locally. Check sync status for account saving.");
                } catch {
                  setMessage("Could not update the collection.");
                }
              }}
            >
              Confirm collection rename or merge
            </button>
            <button type="button" className={button} onClick={() => setPreview("")}>
              Cancel collection rename or merge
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
