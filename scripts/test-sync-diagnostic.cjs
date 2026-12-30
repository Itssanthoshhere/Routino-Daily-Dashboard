const assert = require("node:assert/strict");
const { loader } = require("./helpers/phase1-fixtures.cjs");
const { syncDiagnosticReport } = loader()("lib/syncDiagnostic.ts");

const report = syncDiagnosticReport({
  release: "2026.12.30.1",
  online: true,
  localReadable: true,
  pendingFields: 3,
  trackerPending: true,
  saving: false,
  saveError: false,
  quotaPaused: true,
  lastSuccessfulSyncAt: "2026-12-30T08:00:00Z",
  lastTrackerSaveAt: "invalid timestamp",
  email: "private@example.test",
  token: "secret",
  workspace: { notes: ["private note"] },
});
assert.equal(report.schema, 2);
assert.equal(report.syncStatus, "quota-paused");
assert.equal(report.pendingWorkspaceFields, 3);
assert.equal(report.trackerPending, true);
assert.equal(report.quotaPaused, true);
assert.equal(report.lastSuccessfulSyncAt, "2026-12-30T08:00:00.000Z");
assert.equal(report.lastTrackerSaveAt, null);
assert.equal(report.recoveryOptions.exportPendingChanges, true);
assert.equal(report.recoveryOptions.restoreDatabaseSnapshot, null);
assert.equal(report.recoveryOptions.restoreExternalBackup, null);
assert.deepEqual(report.lastObserved, {
  databaseReachable: null,
  snapshotSupported: null,
  snapshotReachable: null,
  snapshotLatestAt: null,
  externalConfigured: null,
  externalReachable: null,
  externalLatestAt: null,
});
assert(!JSON.stringify(report).includes("private"));
assert(!JSON.stringify(report).includes("secret"));
const checked = syncDiagnosticReport({
  release: "2026.12.30.1",
  online: true,
  localReadable: true,
  pendingFields: 0,
  trackerPending: false,
  saving: false,
  saveError: false,
  lastSuccessfulSyncAt: "2026-12-30T10:30:00Z",
  snapshotSupported: true,
  snapshotReachable: true,
  snapshotLatestAt: "2026-12-29T08:00:00Z",
  externalConfigured: true,
  externalReachable: true,
  externalLatestAt: "2026-12-30T09:00:00Z",
  healthCheckedAt: "2026-12-30T10:31:00Z",
});
assert.equal(checked.syncStatus, "synced");
assert.equal(checked.lastBackupAt, "2026-12-30T09:00:00.000Z");
assert.deepEqual(checked.recoveryOptions, {
  exportWorkspace: true,
  exportPendingChanges: false,
  restoreDatabaseSnapshot: true,
  restoreExternalBackup: true,
});
const unreadable = syncDiagnosticReport({
  release: "private@example.test",
  online: false,
  localReadable: false,
  pendingFields: 7,
  trackerPending: true,
  saving: false,
  saveError: true,
});
assert.equal(unreadable.release, "unknown");
assert.equal(unreadable.pendingWorkspaceFields, null);
assert.equal(unreadable.trackerPending, null);
assert.equal(unreadable.recoveryOptions.exportPendingChanges, null);
console.log("Passed: diagnostic allowlist, unreadable queues and private-data exclusion.");
