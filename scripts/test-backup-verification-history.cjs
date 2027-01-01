const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
const loadedModule = { exports: {} };
new Function(
  "module",
  "exports",
  ts.transpileModule(fs.readFileSync("lib/backupVerificationHistory.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText,
)(loadedModule, loadedModule.exports);
const { readBackupVerificationHistory, recordBackupVerification } = loadedModule.exports;
const values = new Map();
const storage = {
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
};
const record = (index) => ({
  fileName: `routino-${index}.json`,
  fileBytes: 2048 + index,
  exportedAt: "2027-01-01T12:00:00.000Z",
  verifiedAt: new Date(Date.parse("2027-01-01T12:00:00.000Z") + index * 60000).toISOString(),
  sections: ["tasks", "notes"],
  counts: { add: index, remove: 0, change: 2, reorder: 0, unchanged: 5 },
});
assert.equal(recordBackupVerification(storage, "Owner@example.test", record(1)), true);
assert([...values.keys()].every((key) => !key.includes("owner@example.test")));
assert.deepEqual(readBackupVerificationHistory(storage, "owner@example.test"), [record(1)]);
assert.deepEqual(readBackupVerificationHistory(storage, "other@example.test"), []);
assert(!JSON.stringify([...values.values()]).includes("workspace contents"));
assert(!JSON.stringify([...values.values()]).includes("Private synthetic task"));
assert.equal(
  recordBackupVerification(storage, "owner@example.test", { ...record(2), counts: null }),
  false,
);
for (let index = 2; index <= 12; index++)
  assert.equal(recordBackupVerification(storage, "owner@example.test", record(index)), true);
const recent = readBackupVerificationHistory(storage, "owner@example.test");
assert.equal(recent.length, 10);
assert.equal(recent[0].fileName, "routino-12.json");
const failingStorage = {
  getItem: () => null,
  setItem: () => {
    throw new Error("quota");
  },
};
assert.equal(recordBackupVerification(failingStorage, "owner@example.test", record(1)), false);
console.log(
  "Passed: account-isolated metadata-only verification history, bounded retention, input validation and storage-failure reporting.",
);
