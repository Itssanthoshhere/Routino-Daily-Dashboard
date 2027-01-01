"use client";

export function SyncTroubleshootingGuide({
  signedIn,
  quotaPaused,
  coreError,
  syncing,
  trackerStatus,
}: {
  signedIn: boolean;
  quotaPaused: boolean;
  coreError: boolean;
  syncing: boolean;
  trackerStatus?: string;
}) {
  const current = !signedIn
    ? "This browser is not signed in for account sync. Local data stays on this device."
    : quotaPaused
      ? "Quota pause is active. Automatic database retries are paused for this account."
      : coreError || trackerStatus === "error" || trackerStatus === "conflict"
        ? "A save or revision conflict needs attention. Keep local data and review the affected area."
        : trackerStatus === "local"
          ? "Tracker data is local only; a database save has not been confirmed."
          : syncing || trackerStatus === "syncing" || trackerStatus === "loading"
            ? "A sync check or save is still in progress."
            : "No current core save error is reported. Use these steps if another device is missing a change.";

  return (
    <details className="mt-4 rounded-xl border border-line p-3 text-xs">
      <summary className="cursor-pointer font-semibold">Sync troubleshooting guide</summary>
      <p role="status" className="mt-2 text-muted">
        {current}
      </p>
      <dl className="mt-3 space-y-3">
        <div>
          <dt className="font-semibold">Offline or changes still pending</dt>
          <dd className="mt-1 text-muted">
            Reconnect with the same account and keep this browser’s local storage intact. Wait for
            pending core and tracker changes to confirm, or use Retry sync when online. Don’t clear
            storage while a queue is pending.
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Quota pause</dt>
          <dd className="mt-1 text-muted">
            Routino pauses automatic retries and retains local queues. Wait until the provider
            allows traffic again, then use the existing Retry sync control. Repeated retries cannot
            restore quota.
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Revision conflict</dt>
          <dd className="mt-1 text-muted">
            Compare the local and saved versions, refresh a stale preview, and keep the preserved
            recovery copy until the choice is confirmed. Don’t replace newer edits without review.
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Tracker says local or failed</dt>
          <dd className="mt-1 text-muted">
            Local means cross-device database confirmation is missing. Keep the current browser’s
            tracker data and retry after the account database is available.
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Another device looks stale</dt>
          <dd className="mt-1 text-muted">
            Device reports can be stale after five minutes when a browser is closed, hidden or
            offline. They describe browser activity, not signed-in security sessions; check the
            destination device’s own save status before editing the same records.
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-muted">
        A local backup restore drill validates a file and previews changes; it does not prove a
        database restore. Use the existing restore preview and explicit confirmation for an actual
        restore.
      </p>
    </details>
  );
}
