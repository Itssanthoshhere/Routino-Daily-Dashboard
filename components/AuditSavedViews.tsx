"use client";
import { useState } from "react";
import {
  validTimeAuditTools,
  type AuditSavedView,
  type TimeAuditToolsPreference,
} from "@/lib/timeAuditTools";
const button =
  "min-h-10 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-forest disabled:opacity-40";
export function AuditSavedViews({
  tools,
  current,
  disabled,
  onSave,
  onOpen,
}: {
  tools: TimeAuditToolsPreference;
  current: Omit<AuditSavedView, "id" | "name">;
  disabled: boolean;
  onSave: (next: TimeAuditToolsPreference) => Promise<void>;
  onOpen: (view: AuditSavedView) => void;
}) {
  const [name, setName] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  async function save(views: AuditSavedView[]) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const next = { ...tools, views };
      if (!validTimeAuditTools(next))
        throw Error("Choose a valid date range and a name of up to 100 characters.");
      await onSave(next);
      setMessage("Saved on this device; account sync uses your workspace connection.");
      setName("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save view.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="rounded-2xl border border-line bg-white p-5">
      <summary className="cursor-pointer text-sm font-semibold">
        Saved Time Audit views · {tools.views?.length || 0}
      </summary>
      <div className="mt-4 space-y-3">
        <p className="text-xs text-muted">
          Save the current event log date range, category, search and sort. Relative ranges roll
          forward; custom dates stay fixed. Recap and review tools keep their own scope. A removed
          category opens as All Categories.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            aria-label="Saved audit view name"
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Food this month"
            className="min-h-10 rounded-xl border border-line p-2 text-sm"
          />
          <button
            className={button}
            disabled={disabled || busy || !name.trim() || (tools.views?.length || 0) >= 20}
            onClick={() =>
              void save([
                ...(tools.views || []),
                { ...current, id: crypto.randomUUID(), name: name.trim() },
              ])
            }
          >
            Save current audit view
          </button>
        </div>
        <ul className="max-h-56 space-y-2 overflow-y-auto">
          {tools.views?.map((view) => (
            <li
              key={view.id}
              className="flex flex-wrap items-center gap-2 rounded-xl bg-[#fafbf8] p-3"
            >
              <button
                className={button}
                onClick={() => {
                  onOpen(view);
                  setMessage(`Opened ${view.name}. Event log filters restored.`);
                }}
              >
                {view.name}
              </button>
              <span className="text-xs text-muted">
                {view.preset} · {view.search || "Any title"}
              </span>
              <button
                className={button + " ml-auto"}
                disabled={disabled || busy}
                aria-label={`Remove saved view ${view.name}`}
                onClick={() => void save((tools.views || []).filter((v) => v.id !== view.id))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        {!tools.views?.length && (
          <p className="text-xs text-muted">
            No saved views yet. Set your event log filters, then save here. Up to 20 views.
          </p>
        )}
        {message && (
          <p role="status" className="text-xs">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs text-red-700">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
