"use client";
import { useCallback, useSyncExternalStore } from "react";
import { clearSyncActivity, readSyncActivity, type SyncActivityEntry } from "@/lib/syncActivity";

const weekMs = 7 * 86400000;
const emptyEntries: SyncActivityEntry[] = [];
let clockMinute = 0;
const getClockSnapshot = () => clockMinute;
const getServerClockSnapshot = () => 0;
function subscribeClock(onStoreChange: () => void) {
  const refresh = () => {
    const nextMinute = Math.floor(Date.now() / 60000);
    if (nextMinute === clockMinute) return;
    clockMinute = nextMinute;
    onStoreChange();
  };
  refresh();
  const timer = window.setInterval(refresh, 60000);
  return () => window.clearInterval(timer);
}
function size(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / 1048576).toFixed(2)} MiB`;
}
const label = (kind: SyncActivityEntry["kind"]) =>
  kind === "full-snapshot"
    ? "Full workspace snapshot"
    : kind === "delta-update"
      ? "Changed workspace data"
      : kind === "version-check"
        ? "Change check"
        : "Unchanged check";

export function SyncActivity({ email }: { email: string }) {
  const subscribe = useCallback((onStoreChange: () => void) => {
    window.addEventListener("routino:sync-activity", onStoreChange);
    window.addEventListener("storage", onStoreChange);
    return () => {
      window.removeEventListener("routino:sync-activity", onStoreChange);
      window.removeEventListener("storage", onStoreChange);
    };
  }, []);
  const getSnapshot = useCallback(() => {
    try {
      return readSyncActivity(localStorage, email);
    } catch {
      return emptyEntries;
    }
  }, [email]);
  const entries = useSyncExternalStore(subscribe, getSnapshot, () => emptyEntries);
  const now =
    useSyncExternalStore(subscribeClock, getClockSnapshot, getServerClockSnapshot) * 60000;

  const recent = entries.filter((entry) => now - Date.parse(entry.at) <= weekMs);
  const total = recent.reduce((sum, entry) => sum + entry.responseBytes, 0);
  const full = recent.filter((entry) => entry.kind === "full-snapshot");
  return (
    <details className="mt-4 rounded-xl border border-line p-3 text-xs">
      <summary className="cursor-pointer font-semibold">Sync &amp; storage activity</summary>
      <p className="mt-2 text-muted">
        Local estimate of core workspace response payloads observed by this browser over the last 7
        days, using Content-Length when available and body size otherwise. It is not Neon provider
        usage and excludes other devices, uploads, headers and database-internal work. No workspace
        contents or account identifier are stored in this history.
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-2">
        <dt>Estimated response payload · 7 days</dt>
        <dd>{size(total)}</dd>
        <dt>Full snapshots · 7 days</dt>
        <dd>{full.length}</dd>
        <dt>Tracked activity</dt>
        <dd>{recent.length} responses</dd>
      </dl>
      <h5 className="mt-4 font-semibold">Recent full refreshes</h5>
      {full.length ? (
        <ul className="mt-1 space-y-1">
          {full.slice(0, 5).map((entry, index) => (
            <li key={`${entry.at}:${index}`}>
              {new Date(entry.at).toLocaleString()} · {size(entry.responseBytes)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-muted">
          No full snapshots recorded on this device in the last 7 days.
        </p>
      )}
      <h5 className="mt-4 font-semibold">Recent core sync responses</h5>
      {recent.length ? (
        <ul className="mt-1 max-h-40 space-y-1 overflow-auto">
          {recent.slice(0, 8).map((entry, index) => (
            <li key={`${entry.at}:${index}`}>
              {new Date(entry.at).toLocaleString()} · {label(entry.kind)} ·{" "}
              {size(entry.responseBytes)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-muted">
          Activity will appear after this browser checks workspace sync.
        </p>
      )}
      <button
        type="button"
        className="btn-theme mt-3 rounded-lg border border-line px-3 py-2"
        onClick={() => {
          clearSyncActivity(localStorage, email);
        }}
      >
        Clear local activity history
      </button>
    </details>
  );
}
