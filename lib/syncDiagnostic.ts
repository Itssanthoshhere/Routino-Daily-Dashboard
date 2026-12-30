const timestamp = (value: unknown) => {
  if (typeof value !== "string") return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
};

/** Build an allowlisted report without reading storage or contacting a server. */
export function syncDiagnosticReport(input: {
  release: string;
  online: boolean;
  localReadable: boolean;
  pendingFields: number;
  trackerPending: boolean;
  saving: boolean;
  saveError: boolean;
  localOnly?: boolean;
  quotaPaused?: boolean;
  lastSuccessfulSyncAt?: string | null;
  lastTrackerSaveAt?: string | null;
  databaseReachable?: boolean;
  snapshotSupported?: boolean;
  snapshotReachable?: boolean;
  snapshotLatestAt?: string | null;
  externalConfigured?: boolean;
  externalReachable?: boolean;
  externalLatestAt?: string | null;
  healthCheckedAt?: string | null;
}) {
  const flag = (value: unknown) => (typeof value === "boolean" ? value : null);
  const pendingFields =
    input.localReadable && Number.isSafeInteger(input.pendingFields) && input.pendingFields >= 0
      ? input.pendingFields
      : null;
  const trackerPending = input.localReadable ? flag(input.trackerPending) : null;
  const quotaPaused = flag(input.quotaPaused);
  const lastSuccessfulSyncAt = timestamp(input.lastSuccessfulSyncAt);
  const lastTrackerSaveAt = timestamp(input.lastTrackerSaveAt);
  const snapshotLatestAt = timestamp(input.snapshotLatestAt);
  const externalLatestAt = timestamp(input.externalLatestAt);
  const knownBackups = [snapshotLatestAt, externalLatestAt].filter(
    (value): value is string => !!value,
  );
  const syncStatus = quotaPaused
    ? "quota-paused"
    : !input.online
      ? "offline"
      : input.saving
        ? "saving"
        : input.saveError
          ? "needs-attention"
          : input.localOnly
            ? "local-only"
            : pendingFields === null
              ? "local-state-unavailable"
              : pendingFields > 0 || trackerPending === true
                ? "changes-pending"
                : lastSuccessfulSyncAt
                  ? "synced"
                  : "unknown";
  return {
    schema: 2,
    release: /^\d{4}\.\d{1,2}\.\d{1,2}\.\d+$/.test(input.release) ? input.release : "unknown",
    online: flag(input.online),
    syncStatus,
    localReadable: flag(input.localReadable),
    pendingWorkspaceFields: pendingFields,
    trackerPending,
    quotaPaused,
    saving: flag(input.saving),
    saveError: flag(input.saveError),
    lastSuccessfulSyncAt,
    lastTrackerSaveAt,
    lastBackupAt: knownBackups.sort().at(-1) || null,
    backupStatusCheckedAt: timestamp(input.healthCheckedAt),
    lastObserved: {
      databaseReachable: flag(input.databaseReachable),
      snapshotSupported: flag(input.snapshotSupported),
      snapshotReachable: flag(input.snapshotReachable),
      snapshotLatestAt,
      externalConfigured: flag(input.externalConfigured),
      externalReachable: flag(input.externalReachable),
      externalLatestAt,
    },
    recoveryOptions: {
      exportWorkspace: true,
      exportPendingChanges:
        pendingFields === null ? null : pendingFields > 0 || trackerPending === true,
      restoreDatabaseSnapshot:
        input.snapshotSupported === false
          ? false
          : input.snapshotReachable === undefined
            ? null
            : input.snapshotReachable && !!snapshotLatestAt,
      restoreExternalBackup:
        input.externalConfigured === false
          ? false
          : input.externalReachable === undefined
            ? null
            : input.externalReachable && !!externalLatestAt,
    },
  };
}
