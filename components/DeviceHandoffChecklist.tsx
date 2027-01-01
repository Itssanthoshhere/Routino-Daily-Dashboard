"use client";
import { deviceHandoffChecks } from "@/lib/deviceHandoff";

export function DeviceHandoffChecklist({
  signedIn,
  pendingLoaded,
  queueReadable,
  pendingCount,
  syncing,
  coreError,
  lastSyncedAt,
  trackerStatus,
  trackerSavedAt,
}: {
  signedIn: boolean;
  pendingLoaded: boolean;
  queueReadable: boolean;
  pendingCount: number;
  syncing: boolean;
  coreError: boolean;
  lastSyncedAt: string | null;
  trackerStatus?: string;
  trackerSavedAt?: string | null;
}) {
  const checks = deviceHandoffChecks({
    signedIn,
    pendingLoaded,
    queueReadable,
    pendingCount,
    syncing,
    coreError,
    lastSyncedAt,
    trackerStatus,
    trackerSavedAt,
  });
  const ready = checks.every((check) => check.status === "ready");
  return (
    <details className="mt-4 rounded-xl border border-line p-3 text-xs">
      <summary className="cursor-pointer font-semibold">Move safely between devices</summary>
      <p className="mt-2 text-muted">
        {ready
          ? "This browser reports no pending core changes and confirmed core and tracker database saves."
          : "Review the current device’s save state before leaving it. This checklist reads local queue status and existing save status; it does not start a sync."}
      </p>
      <ul className="mt-3 space-y-3">
        {checks.map((check) => (
          <li key={check.id}>
            <p className="font-semibold">
              {check.id === "core" ? "Core workspace" : "Trackers"} · {check.status}
            </p>
            <p className="mt-1 text-muted">{check.message}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-muted">
        On the next device, sign in to the same account and wait for both core and tracker sync to
        report success before editing the same records. Keep this browser’s pending queue or
        recovery export if either check needs attention.
      </p>
    </details>
  );
}
