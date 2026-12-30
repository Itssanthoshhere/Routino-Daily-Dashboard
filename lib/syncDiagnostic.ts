/** Build an allowlisted report without reading storage or contacting a server. */
export function syncDiagnosticReport(input: {
  release: string;
  online: boolean;
  localReadable: boolean;
  pendingFields: number;
  trackerPending: boolean;
  saving: boolean;
  saveError: boolean;
  databaseReachable?: boolean;
  snapshotReachable?: boolean;
  externalReachable?: boolean;
}) {
  const flag = (value: unknown) => (typeof value === "boolean" ? value : null);
  return {
    schema: 1,
    release: /^\d{4}\.\d{1,2}\.\d{1,2}\.\d+$/.test(input.release) ? input.release : "unknown",
    online: flag(input.online),
    localReadable: flag(input.localReadable),
    pendingFields:
      input.localReadable && Number.isSafeInteger(input.pendingFields) && input.pendingFields >= 0
        ? input.pendingFields
        : null,
    trackerPending: input.localReadable ? flag(input.trackerPending) : null,
    saving: flag(input.saving),
    saveError: flag(input.saveError),
    lastObserved: {
      databaseReachable: flag(input.databaseReachable),
      snapshotReachable: flag(input.snapshotReachable),
      externalReachable: flag(input.externalReachable),
    },
  };
}
