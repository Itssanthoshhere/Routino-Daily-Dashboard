"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { buildRestorePreview } from "@/lib/restorePreview";
import { parsePortableBackup } from "@/lib/portableBackup";
import {
  backupVerificationHistoryEvent,
  readBackupVerificationHistory,
  recordBackupVerification,
  type BackupVerificationRecord,
} from "@/lib/backupVerificationHistory";

type DrillReport = {
  fileName: string;
  appName: string | null;
  exportedAt: string | null;
  sections: string[];
  counts: Record<"add" | "remove" | "change" | "reorder" | "unchanged", number>;
  historySaved: boolean;
};

const emptyHistory: BackupVerificationRecord[] = [];

export function BackupRestoreDrill({
  email,
  currentData,
}: {
  email: string;
  currentData: Record<string, unknown>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const generation = useRef(0);
  const [report, setReport] = useState<DrillReport | null>(null);
  const [error, setError] = useState("");
  const subscribe = useCallback((onStoreChange: () => void) => {
    window.addEventListener(backupVerificationHistoryEvent, onStoreChange);
    window.addEventListener("storage", onStoreChange);
    return () => {
      window.removeEventListener(backupVerificationHistoryEvent, onStoreChange);
      window.removeEventListener("storage", onStoreChange);
    };
  }, []);
  const getHistory = useCallback(() => {
    try {
      return readBackupVerificationHistory(localStorage, email);
    } catch {
      return emptyHistory;
    }
  }, [email]);
  const history = useSyncExternalStore(subscribe, getHistory, () => emptyHistory);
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
      const verifiedAt = new Date().toISOString();
      let historySaved = false;
      try {
        historySaved = recordBackupVerification(localStorage, email, {
          fileName: file.name.slice(0, 160),
          fileBytes: file.size,
          exportedAt: parsed.exportedAt,
          verifiedAt,
          sections: Object.keys(parsed.data),
          counts: { ...preview.counts, unchanged: preview.unchanged },
        });
      } catch {
        // File validation still succeeds if browser storage is unavailable.
      }
      setReport({
        fileName: file.name,
        appName: parsed.appName,
        exportedAt: parsed.exportedAt,
        sections: Object.keys(parsed.data),
        counts: { ...preview.counts, unchanged: preview.unchanged },
        historySaved,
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
          <p className="font-semibold">
            {report.historySaved
              ? "File passed local restore validation and was recorded on this device"
              : "File passed local restore validation; local history could not be saved"}
          </p>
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
            {report.counts.unchanged} unchanged.
          </p>
          <p className="mt-2 text-muted">No records were changed.</p>
        </div>
      )}
      <h5 className="mt-4 font-semibold">Verification history · this browser</h5>
      {history.length ? (
        <ul className="mt-2 max-h-48 divide-y divide-line overflow-auto">
          {history.map((entry, index) => (
            <li className="py-2" key={`${entry.verifiedAt}:${index}`}>
              <p className="break-all font-medium">{entry.fileName}</p>
              <p className="mt-1 text-muted">
                Verified {new Date(entry.verifiedAt).toLocaleString()} ·{" "}
                {(entry.fileBytes / 1048576).toFixed(2)} MiB
              </p>
              <p className="mt-1 text-muted">
                {entry.counts.add} added · {entry.counts.remove} removed · {entry.counts.change}{" "}
                changed · {entry.sections.length} supported sections
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted">No successful local backup checks recorded yet.</p>
      )}
      <p className="mt-2 text-muted">
        The last 10 successful checks are stored in this browser as file and preview metadata only;
        backup contents are never retained here.
      </p>
    </details>
  );
}
