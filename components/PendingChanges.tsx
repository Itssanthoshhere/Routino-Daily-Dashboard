"use client";
import { pendingChanges } from "@/lib/pendingChanges";
export function PendingChanges({
  patch,
  baseline,
}: {
  patch: Record<string, unknown>;
  baseline: Record<string, unknown>;
}) {
  const rows = pendingChanges(patch, baseline);
  return (
    <details className="mt-3 rounded-xl border border-line p-3 text-xs">
      <summary className="min-h-11 cursor-pointer font-semibold">
        Pending change preview · {rows.length}
      </summary>
      <p className="my-2 text-muted">
        Local core queue compared with this tab’s last loaded snapshot. Save means the earlier
        record is unavailable. Protected-note content is excluded. Tracker saves use their separate
        queue.
      </p>
      {rows.length ? (
        <ul className="max-h-64 space-y-2 overflow-y-auto">
          {rows.map((row) => (
            <li
              key={`${row.section}:${row.id}`}
              className="flex items-start gap-2 rounded-lg bg-stone-50 p-2"
            >
              <span className="shrink-0 font-semibold">{row.action}</span>
              <span className="min-w-0 break-words">
                {row.label}
                <small className="block text-muted">{row.section}</small>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p>No record changes in the core queue.</p>
      )}
    </details>
  );
}
