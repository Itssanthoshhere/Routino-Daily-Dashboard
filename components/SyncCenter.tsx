"use client";
import { createPortal } from "react-dom";
import { SaveSafety, useQuotaPause } from "@/components/SaveSafety";
import { SourceFreshness, type SourceRead } from "./SourceFreshness";
import { PendingChanges } from "@/components/PendingChanges";
import { useEffect, useRef, useState } from "react";
import { RecoveryCopies } from "@/components/RecoveryCopies";
import { DeviceSyncActivity } from "@/components/DeviceSyncActivity";
import { BackupCoverage } from "@/components/BackupCoverage";
import { DataHealth } from "@/components/DataHealth";
import { BackupFreshness } from "@/components/BackupFreshness";
import { SyncHealth } from "@/components/SyncHealth";
import { SyncActivity } from "@/components/SyncActivity";
import { BackupRestoreDrill } from "@/components/BackupRestoreDrill";
import { SyncTroubleshootingGuide } from "@/components/SyncTroubleshootingGuide";
import { DeviceHandoffChecklist } from "@/components/DeviceHandoffChecklist";

export function SyncCenter({
  sourceReads = [],
  pendingBaseline = {},
  openRequest = 0,
  email,
  lastSyncedAt,
  onRetry,
  onBackup,
  trackerStatus,
  trackerSavedAt,
  coreError,
  syncing,
  exportData,
}: {
  sourceReads?: SourceRead[];
  pendingBaseline?: Record<string, unknown>;
  exportData?: Record<string, unknown>;
  openRequest?: number;
  trackerStatus?: string;
  trackerSavedAt?: string | null;
  coreError?: boolean;
  syncing?: boolean;
  email?: string | null;
  lastSyncedAt: string | null;
  onRetry: () => Promise<unknown>;
  onBackup: () => void;
}) {
  const quota = useQuotaPause(email);
  const [portalReady, setPortalReady] = useState(false);
  useEffect(() => setPortalReady(true), []);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [inspection, setInspection] = useState(0);
  const [pending, setPending] = useState<string[]>([]);
  const [pendingPatch, setPendingPatch] = useState<Record<string, unknown>>({});
  const [pendingLoaded, setPendingLoaded] = useState(false);
  const [usage, setUsage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [offlineReady, setOfflineReady] = useState(false);
  const inspect = async () => {
    setPendingLoaded(false);
    let account = email?.toLowerCase();
    try {
      if (!account && !navigator.onLine)
        account = localStorage.getItem("routino_verified_workspace_account") || undefined;
    } catch {}
    try {
      setOfflineReady(!!(await navigator.serviceWorker?.getRegistration())?.active);
    } catch {
      setOfflineReady(false);
    }
    try {
      const patch = JSON.parse(
        localStorage.getItem(`routino_workspace_pending:${account}`) || "{}",
      );
      setPendingPatch(patch);
      setPending(
        Object.keys(patch).filter(
          (key) =>
            !key.startsWith("replace") &&
            !key.startsWith("deleted") &&
            !key.startsWith("expected") &&
            key !== "collectionChanges",
        ),
      );
      setPendingLoaded(true);
    } catch {
      setPendingPatch({});
      setPending(["Local queue could not be read"]);
      setPendingLoaded(true);
    }
    try {
      const estimate = await navigator.storage?.estimate();
      setUsage(
        estimate?.usage === undefined
          ? "Unavailable"
          : `${(estimate.usage / 1048576).toFixed(1)} MB used${estimate.quota ? ` of ${(estimate.quota / 1048576).toFixed(0)} MB available` : ""}`,
      );
    } catch {
      setUsage("Unavailable");
    }
    setInspection((value) => value + 1);
  };
  const inspectRef = useRef(inspect);
  inspectRef.current = inspect;
  useEffect(() => {
    if (!openRequest || !portalReady) return;
    void inspectRef.current();
    setOpen(true);
    if (!dialog.current?.open) dialog.current?.showModal();
  }, [openRequest, portalReady]);
  useEffect(() => {
    if (open) void inspectRef.current();
  }, [open, syncing, coreError, lastSyncedAt, email]);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        className="rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold shadow"
        onClick={() => {
          void inspect();
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        Sync Center
      </button>
      {portalReady &&
        createPortal(
          <dialog
            ref={dialog}
            onClose={() => {
              setOpen(false);
              requestAnimationFrame(() => {
                if (document.querySelector("dialog[open]")) return;
                const button = trigger.current;
                if (button?.getClientRects().length) button.focus();
                else {
                  const tools = button?.closest(".workspace-tools-panel")?.previousElementSibling;
                  if (tools instanceof HTMLButtonElement) tools.focus();
                }
              });
            }}
            className="m-auto max-h-[85vh] overflow-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-black/40"
            aria-labelledby="sync-center-title"
          >
            <div className="flex justify-between">
              <h3 id="sync-center-title" className="font-bold">
                Sync Center
              </h3>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className="btn-theme rounded-lg border border-line px-3 py-1.5 text-xs font-semibold"
              >
                Close
              </button>
            </div>
            <p className="mt-3 text-xs">
              {offlineReady ? "App shell ready offline" : "Offline shell not ready"}
            </p>
            <p className="mt-4 text-xs">
              {email ? `Account: ${email}` : "Sign in to sync this device with your account."}
            </p>
            <p className="mt-2 text-xs">
              Last successful save:{" "}
              {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : "Not recorded this session"}
            </p>
            <p className="mt-2 text-xs">
              Pending workspace sections:{" "}
              {pending.length ? pending.join(", ") : "None in the core workspace queue"}
            </p>
            {open && (
              <SaveSafety
                inspection={inspection}
                email={email}
                syncing={syncing}
                error={coreError}
                confirmedAt={lastSyncedAt}
                trackerStatus={trackerStatus}
              />
            )}
            <SourceFreshness rows={sourceReads} />
            <PendingChanges patch={pendingPatch} baseline={pendingBaseline} />
            {email && <SyncActivity key={`activity:${email}`} email={email} />}
            {open && (
              <DeviceHandoffChecklist
                signedIn={!!email}
                pendingLoaded={pendingLoaded}
                queueReadable={!pending.includes("Local queue could not be read")}
                pendingCount={Object.keys(pendingPatch).length}
                syncing={!!syncing}
                coreError={!!coreError}
                lastSyncedAt={lastSyncedAt}
                trackerStatus={trackerStatus}
                trackerSavedAt={trackerSavedAt}
              />
            )}
            <button
              type="button"
              className="btn-theme mt-2 min-h-11 rounded-lg border border-line px-3 text-xs"
              onClick={() => void inspect()}
            >
              Refresh local preview
            </button>
            <p className="mt-2 text-xs">Device storage: {usage || "Checking…"}</p>
            <div className="mt-4">
              {open && (
                <SyncHealth
                  key={`health:${email?.trim().toLowerCase() || "guest"}`}
                  email={email}
                  coreError={coreError}
                  syncing={syncing}
                  quotaPaused={quota}
                  lastSyncedAt={lastSyncedAt}
                  trackerStatus={trackerStatus}
                  trackerSavedAt={trackerSavedAt}
                />
              )}
            </div>
            {open && (
              <SyncTroubleshootingGuide
                signedIn={!!email}
                quotaPaused={quota}
                coreError={!!coreError}
                syncing={!!syncing}
                trackerStatus={trackerStatus}
              />
            )}
            {open && exportData && (
              <BackupFreshness
                key={`export:${email?.trim().toLowerCase() || "guest"}`}
                email={email}
                data={exportData}
              />
            )}
            {open && email && exportData && (
              <BackupRestoreDrill
                key={`restore-drill:${email.trim().toLowerCase()}`}
                email={email}
                currentData={exportData}
              />
            )}
            {open && email && !quota && (
              <>
                <DataHealth
                  email={email}
                  onOpened={() => {
                    dialog.current?.close();
                    setOpen(false);
                  }}
                />
                <BackupCoverage email={email} />
                <RecoveryCopies key={`copies:${email}`} email={email} />
                <DeviceSyncActivity key={`devices:${email}`} email={email} />
              </>
            )}
            <div className="mt-4 flex gap-3">
              <button
                disabled={busy || !email}
                className="btn-theme rounded-lg border border-line px-3 py-2 text-xs"
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  try {
                    const saved = await onRetry();
                    await inspect();
                    if (saved === false)
                      setError(
                        "Database sync is not confirmed yet. Local changes remain preserved.",
                      );
                  } catch {
                    setError("Sync could not complete. Your pending changes remain saved locally.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? "Retrying…" : "Retry sync"}
              </button>
              <button
                className="btn-theme rounded-lg border border-line px-3 py-2 text-xs"
                onClick={() => {
                  dialog.current?.close();
                  onBackup();
                }}
              >
                Backups & export
              </button>
            </div>
            {error && (
              <p role="alert" className="mt-3 text-xs text-red-700">
                {error}
              </p>
            )}
          </dialog>,
          document.body,
        )}
    </>
  );
}
