const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

const loadedModule = { exports: {} };
const source = ts.transpileModule(fs.readFileSync("lib/deviceSyncReporter.ts", "utf8"), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
new Function("require", "module", "exports", source)(require, loadedModule, loadedModule.exports);
const { claimDeviceSyncReport, deviceSyncHeartbeatMs } = loadedModule.exports;
const values = new Map();
const storage = {
  getItem(key) {
    return values.get(key) ?? null;
  },
  setItem(key, value) {
    values.set(key, value);
  },
};

assert.equal(deviceSyncHeartbeatMs, 240000);
assert.equal(claimDeviceSyncReport(storage, "Owner@Example.test", 1000), true);
assert.equal(claimDeviceSyncReport(storage, "owner@example.test", 1001), false);
assert.equal(claimDeviceSyncReport(storage, "owner@example.test", 1000 + 239999), false);
assert.equal(claimDeviceSyncReport(storage, "owner@example.test", 1000 + 240000), true);
assert.equal(claimDeviceSyncReport(storage, "other@example.test", 1001), true);
assert.equal(
  claimDeviceSyncReport(
    {
      getItem() {
        throw new Error("storage denied");
      },
      setItem() {
        throw new Error("storage denied");
      },
    },
    "owner@example.test",
    1000000,
  ),
  true,
);
console.log("Passed: four-minute per-profile device-report throttle and storage-denied fallback.");
