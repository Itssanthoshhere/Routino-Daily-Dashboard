"use client";
export type SourceRead = {
  name: string;
  account: string;
  lastSuccess: string | null;
  status: "loaded" | "failed" | "partial" | "not connected" | "unknown";
};
export function SourceFreshness({ rows }: { rows: SourceRead[] }) {
  return (
    <details className="mt-4 rounded-xl border border-line p-3" aria-label="Data freshness">
      <summary className="cursor-pointer py-2 text-sm font-semibold">Data freshness</summary>
      <p className="my-2 text-xs text-muted">
        Observed loads during this visit, separate from workspace saving. Retrieval times do not
        guarantee complete calendars, all mail or current market quotes. Sources are not fetched
        just to fill this panel.
      </p>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.name} className="rounded-lg border border-line p-3 text-xs">
            <strong>{row.name}</strong>
            <p className="mt-1">
              {row.status} · Last successful load:{" "}
              {row.lastSuccess
                ? new Date(row.lastSuccess).toLocaleString()
                : "Not observed this visit"}
            </p>
          </li>
        ))}
      </ul>
    </details>
  );
}
