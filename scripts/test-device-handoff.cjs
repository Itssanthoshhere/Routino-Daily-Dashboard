const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
const loadedModule = { exports: {} };
new Function(
  "module",
  "exports",
  ts.transpileModule(fs.readFileSync("lib/deviceHandoff.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText,
)(loadedModule, loadedModule.exports);
const { deviceHandoffChecks } = loadedModule.exports;
const baseline = {
  signedIn: true,
  pendingLoaded: true,
  queueReadable: true,
  pendingCount: 0,
  syncing: false,
  coreError: false,
  lastSyncedAt: "2027-01-01T12:00:00.000Z",
  trackerStatus: "synced",
  trackerSavedAt: "2027-01-01T12:01:00.000Z",
};
assert(deviceHandoffChecks(baseline).every((check) => check.status === "ready"));
assert.equal(deviceHandoffChecks({ ...baseline, pendingLoaded: false })[0].status, "checking");
assert.equal(deviceHandoffChecks({ ...baseline, queueReadable: false })[0].status, "attention");
assert.equal(deviceHandoffChecks({ ...baseline, pendingCount: 1 })[0].status, "attention");
assert.equal(deviceHandoffChecks({ ...baseline, syncing: true })[0].status, "checking");
assert.equal(deviceHandoffChecks({ ...baseline, coreError: true })[0].status, "attention");
assert.equal(deviceHandoffChecks({ ...baseline, trackerStatus: "local" })[1].status, "attention");
assert(
  deviceHandoffChecks({ ...baseline, signedIn: false }).every(
    (check) => check.status === "attention",
  ),
);
console.log(
  "Passed: handoff readiness stays conservative for pending, unreadable, syncing, error and local-only states.",
);
