const assert = require("node:assert/strict");
const { loader } = require("./helpers/phase1-fixtures.cjs");
const { syncDiagnosticReport } = loader()("lib/syncDiagnostic.ts");

const report = syncDiagnosticReport({
  release: "2026.12.29.4",
  online: true,
  localReadable: true,
  pendingFields: 3,
  trackerPending: true,
  saving: false,
  saveError: false,
  email: "private@example.test",
  token: "secret",
  workspace: { notes: ["private note"] },
});
assert.equal(report.pendingFields, 3);
assert.equal(report.trackerPending, true);
assert.deepEqual(report.lastObserved, {
  databaseReachable: null,
  snapshotReachable: null,
  externalReachable: null,
});
assert(!JSON.stringify(report).includes("private"));
assert(!JSON.stringify(report).includes("secret"));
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
assert.equal(unreadable.pendingFields, null);
assert.equal(unreadable.trackerPending, null);
console.log("Passed: diagnostic allowlist, unreadable queues and private-data exclusion.");
