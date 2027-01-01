"use client";
import { useEffect, useRef, useState } from "react";
import { buildRestorePreview } from "@/lib/restorePreview";
import { parsePortableBackup } from "@/lib/portableBackup";

type DrillReport = {
  fileName: string;
  appName: string | null;
  exportedAt: string | null;
  sections: string[];
  counts: Record<"add" | "remove" | "change" | "reorder", number>;
  unchanged: number;
};

export function BackupRestoreDrill({ currentData }: { currentData: Record<string, unknown> }) {
  const input = useRef<HTMLInputElement>(null);
  const generation = useRef(0);
  const [report, setReport] = useState<DrillReport | null>(null);
  const [error, setError] = useState("");
  useEffect(() => () => void (generation.current += 1), []);

  const inspect = async (file?: File) => {
    if (!file) return;
    const request = ++generation.current;
    setError("");
    setReport(null);
    if (file.size > 10 * 1024 * 1024) {
      setError("Choose a workspace JSON backup under 10 MB.");
      return;
    }
    try {
      const parsed = parsePortableBackup(await file.text());
      if (generation.current !== request) return;
      const preview = buildRestorePreview(currentData, { ...currentData, ...parsed.data });
      setReport({
        fileName: file.name,
        appName: parsed.appName,
        exportedAt: parsed.exportedAt,
        sections: Object.keys(parsed.data),
        counts: preview.counts,
        unchanged: preview.unchanged,
      });
    } catch (failure) {
      if (generation.current === request)
        setError(failure instanceof Error ? failure.message : "Backup validation failed.");
    }
  };

  return (
    <details className="mt-4 rounded-xl border border-line bg-white p-3 text-xs">
      <summary className="cursor-pointer font-semibold">Test a backup restore</summary>
      <p className="mt-2 text-muted">
        Select a downloaded Routino JSON backup to validate it locally and compare supported fields
        with the workspace currently loaded in this browser. The file is not uploaded or saved, and
        no workspace changes are applied. This checks the restore file and preview path, not whether
        a database restore will succeed.
      </p>
      <input
        ref={input}
        className="sr-only"
        type="file"
        accept=".json,application/json"
        aria-label="Choose backup file for restore drill"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          void inspect(file);
        }}
      />
      <button
        type="button"
        className="btn-theme mt-3 rounded-lg border border-line px-3 py-2"
        onClick={() => input.current?.click()}
      >
        Choose backup file
      </button>
      {error && (
        <p className="mt-3 text-red-700" role="alert">
          {error}
        </p>
      )}
      {report && (
        <div className="mt-3 rounded-lg bg-[#f7f8f5] p-3" role="status" aria-live="polite">
          <p className="font-semibold">File passed local restore validation</p>
          <p className="mt-1 break-all">{report.fileName}</p>
          <p className="mt-1 text-muted">
            {report.appName || "App name not recorded"} ·{" "}
            {report.exportedAt
              ? new Date(report.exportedAt).toLocaleString()
              : "Export date unknown"}
          </p>
          <p className="mt-2">Supported sections: {report.sections.join(", ")}</p>
          <p className="mt-1">
            Preview against loaded data: {report.counts.add} added · {report.counts.remove} removed
            · {report.counts.change} changed · {report.counts.reorder} reordered ·{" "}
            {report.unchanged} unchanged.
          </p>
          <p className="mt-2 text-muted">No records were changed.</p>
        </div>
      )}
    </details>
  );
}
