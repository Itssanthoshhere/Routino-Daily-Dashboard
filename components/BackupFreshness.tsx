"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  backupFingerprint,
  backupFreshness,
  backupFreshnessEvent,
  backupFreshnessKey,
  backupReminderDays,
  estimateWorkspaceExportBytes,
  formatWorkspaceExportSize,
  parseBackupFreshness,
  requestWorkspaceExport,
  saveBackupFreshness,
  serializeBackupData,
  type BackupFreshnessRecord,
} from "@/lib/backupFreshness";
import { appConfig } from "@/lib/config";

export function BackupFreshness({
  email,
  data,
}: {
  email?: string | null;
  data: Record<string, unknown>;
}) {
  const account = email?.trim().toLowerCase() || null;
  const latest = useRef(account);
  latest.current = account;
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const [record, setRecord] = useState<BackupFreshnessRecord>({ version: 1, reminderDays: 7 });
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const serialized = useMemo(() => serializeBackupData(data), [data]);
  const size = useMemo(
    () => estimateWorkspaceExportBytes(serialized, appConfig.name),
    [serialized],
  );
  useEffect(() => {
    const load = () => {
      setNow(Date.now());
      try {
        setRecord(parseBackupFreshness(localStorage.getItem(backupFreshnessKey(account))));
        setError("");
        setReady(true);
      } catch {
        setReady(false);
        setError("Export history could not be read on this device. You can still export a copy.");
      }
    };
    load();
    window.addEventListener(backupFreshnessEvent, load);
    window.addEventListener("storage", load);
    window.addEventListener("focus", load);
    return () => {
      window.removeEventListener(backupFreshnessEvent, load);
      window.removeEventListener("storage", load);
      window.removeEventListener("focus", load);
    };
  }, [account]);
  useEffect(() => {
    let active = true;
    setFingerprint(null);
    void backupFingerprint(serialized)
      .then((value) => {
        if (active) setFingerprint(value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [serialized]);
  const status = backupFreshness(record, fingerprint, now);
  return (
    <section
      aria-label="Backup freshness"
      className="mt-4 min-w-0 rounded-xl border border-line bg-[#fafbf8] p-4 text-xs"
    >
      <h4 className="font-semibold">Backup freshness · this device</h4>
      <p className="mt-2 text-muted">
        {ready
          ? status.requestedAt
            ? `Last export requested: ${new Date(status.requestedAt).toLocaleString()}`
            : "No export recorded on this device."
          : "Export history unavailable."}
      </p>
      {ready && (
        <p className="mt-2 text-muted">
          {!status.requestedAt
            ? "Export a first copy to compare later changes."
            : status.changed === null
              ? "Change comparison unavailable or still checking."
              : status.changed
                ? "Workspace export data has changed since that export."
                : "Workspace export data matches that export."}
        </p>
      )}
      {ready && status.due && (
        <p className="mt-2 font-medium text-amber-800">
          {status.requestedAt
            ? `Export reminder: your last export request is at least ${record.reminderDays} days old.`
            : "Export reminder: keep a recent copy outside this browser."}
        </p>
      )}
      <label className="mt-3 block">
        Remind me in Sync Center
        <select
          aria-label="Backup export reminder"
          disabled={!ready || busy}
          value={record.reminderDays}
          className="mt-1 w-full rounded-lg border border-line bg-white p-2 text-xs"
          onChange={(event) => {
            try {
              saveBackupFreshness(account, { ...record, reminderDays: Number(event.target.value) });
              setError("");
            } catch {
              setError("Reminder preference was not saved. Check browser storage and retry.");
            }
          }}
        >
          {backupReminderDays.map((days) => (
            <option key={days} value={days}>
              {days ? `Every ${days} days` : "Off"}
            </option>
          ))}
        </select>
      </label>
      <p className="mt-3 text-muted">
        Estimated JSON download size · {formatWorkspaceExportSize(size)} from loaded data.
      </p>
      <button
        type="button"
        disabled={busy}
        className="btn-theme mt-3 rounded-lg border border-line bg-white px-3 py-2 text-xs"
        onClick={async () => {
          const owner = account;
          const current = () => alive.current && latest.current === owner;
          setBusy(true);
          setMessage("");
          try {
            const tracked = await requestWorkspaceExport(
              JSON.parse(serialized),
              owner,
              appConfig.name,
              current,
            );
            if (current()) {
              setNow(Date.now());
              setMessage(
                tracked
                  ? "Download requested. Check your downloads and keep the file somewhere safe."
                  : "Download requested, but export history could not be saved. Check your downloads; freshness was not updated.",
              );
            }
          } catch (failure) {
            if (current())
              setError(failure instanceof Error ? failure.message : "Export could not start.");
          } finally {
            if (current()) setBusy(false);
          }
        }}
      >
        {" "}
        {busy ? "Preparing export…" : "Export backup"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-2 text-muted">
          {message}
        </p>
      )}
      <p className="mt-3 text-muted">
        Local to this account and browser. A download request does not confirm the file was saved.
        Compares portable workspace fields only; spreadsheet data, uploaded file contents and
        database snapshots are separate. No background downloads or notifications.
      </p>
    </section>
  );
}
