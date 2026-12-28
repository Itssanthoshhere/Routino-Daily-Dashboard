"use client";
import { useState } from "react";
import type { RestorePreview } from "@/lib/restorePreview";
const labels: Record<string, string> = {
  tasks: "Tasks",
  notes: "Notes",
  habits: "Habits",
  customEvents: "Saved events",
  quickLinks: "Links",
  subscriptions: "Subscriptions",
  assetRecords: "Gadgets",
  assetDocuments: "Documents",
  workspacePreferences: "Preferences",
  "airtel.records": "Recharge payments",
  "airtel.plan": "Airtel plan",
  "airtel.familyMembers": "Family recharges",
};
export function RestoreChanges({ preview }: { preview: RestorePreview }) {
  const [query, setQuery] = useState("");
  const visible = preview.changes.filter((row) =>
    `${row.section} ${labels[row.section] || ""} ${row.label} ${row.action}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const content = (value: unknown) =>
    value === undefined ? "Not present" : JSON.stringify(value, null, 2);
  return (
    <section
      className="rounded-xl border border-line bg-white p-3 text-xs"
      aria-label="Restore change preview"
    >
      <h5 className="font-semibold">What this restore would change</h5>
      <p className="mt-2">
        {preview.counts.add} added · {preview.counts.remove} removed · {preview.counts.change}{" "}
        changed · {preview.counts.reorder} reordered · {preview.unchanged} unchanged
      </p>
      <p className="mt-2 text-muted">
        Restoring replaces the listed records and settings. Removals mean current records absent
        from the backup. Encrypted notes remain encrypted. File links do not recreate missing
        uploads; provider calendars and mail are not changed.
      </p>
      {!!preview.changes.length && (
        <>
          <input
            aria-label="Search restore changes"
            className="my-3 w-full rounded-lg border border-line p-2"
            placeholder="Search changes…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <ul className="max-h-80 space-y-2 overflow-auto">
            {visible.map((row, index) => (
              <li key={`${row.section}:${index}`} className="rounded-lg border border-line p-2">
                <details>
                  <summary className="cursor-pointer">
                    <strong>{row.action.toUpperCase()}</strong> ·{" "}
                    {labels[row.section] || row.section} · {row.label}
                  </summary>
                  {!!row.fields?.length && (
                    <p className="mt-2 text-muted">Changed fields: {row.fields.join(", ")}</p>
                  )}
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <div>
                      <h6 className="font-semibold">Current</h6>
                      <pre className="mt-1 max-h-44 overflow-auto whitespace-pre-wrap break-all bg-stone-50 p-2 text-[10px]">
                        {content(row.before)}
                      </pre>
                    </div>
                    <div>
                      <h6 className="font-semibold">After restore</h6>
                      <pre className="mt-1 max-h-44 overflow-auto whitespace-pre-wrap break-all bg-stone-50 p-2 text-[10px]">
                        {content(row.after)}
                      </pre>
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ul>
          {!visible.length && <p>No changes match this search.</p>}
        </>
      )}
      {!preview.changes.length && (
        <p className="mt-3 text-muted">
          No record or setting changes. Managed sync revisions and timestamps are not shown.
        </p>
      )}
    </section>
  );
}
