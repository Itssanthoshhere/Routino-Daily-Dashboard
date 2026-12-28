const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
const m = { exports: {} };
new Function(
  "require",
  "module",
  "exports",
  ts.transpileModule(fs.readFileSync("lib/resumeSyncStatus.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText,
)(require, m, m.exports);
const { resumeSyncStatus, pendingResumeChanges } = m.exports;
const now = 1000000;
const synced = {
  online: true,
  signedIn: true,
  checking: false,
  saving: false,
  pending: false,
  error: false,
  localOnly: false,
  checkedAt: now,
  trackerCheckedAt: now,
};
assert.equal(resumeSyncStatus(synced, now).label, "Workspace synced just now");
assert.equal(resumeSyncStatus({ ...synced, checking: true }, now).label, "Checking updates…");
assert.equal(resumeSyncStatus({ ...synced, saving: true }, now).label, "Saving changes…");
assert.equal(resumeSyncStatus({ ...synced, pending: true }, now).label, "Changes waiting to sync");
assert.equal(
  resumeSyncStatus({ ...synced, error: true, checking: true }, now).tone,
  "warning",
  "a retry cannot conceal an unresolved error",
);
assert.equal(
  resumeSyncStatus({ ...synced, online: false, error: true }, now).label,
  "Offline · showing this device’s saved data",
);
assert.equal(resumeSyncStatus({ ...synced, localOnly: true }, now).tone, "neutral");
assert.equal(resumeSyncStatus({ ...synced, signedIn: false }, now).tone, "neutral");
assert.equal(
  resumeSyncStatus({ ...synced, checkedAt: null }, now).label,
  "Waiting for workspace sync",
);
assert.equal(
  resumeSyncStatus({ ...synced, trackerCheckedAt: null }, now).label,
  "Waiting for workspace sync",
);
assert.equal(
  resumeSyncStatus({ ...synced, trackerCheckedAt: now - 120000 }, now).label,
  "Workspace last checked 2 min ago",
  "use the older confirmation across both workspace sources",
);
assert.equal(
  resumeSyncStatus({ ...synced, checkedAt: now + 1000 }, now).label,
  "Workspace synced just now",
  "clock changes do not produce negative ages",
);
const values = new Map();
const storage = { getItem: (key) => values.get(key) ?? null };
assert.deepEqual(pendingResumeChanges(storage, "Owner@Example.test"), {
  pending: false,
  unreadable: false,
});
values.set("routino_workspace_pending:owner@example.test", JSON.stringify({ tasks: [] }));
assert.equal(
  pendingResumeChanges(storage, "Owner@Example.test").pending,
  true,
  "an intentional empty collection is still a pending change",
);
assert.equal(
  pendingResumeChanges(storage, "other@example.test").pending,
  false,
  "queues are scoped to the active account",
);
values.clear();
values.set("routino_trackers_v2:owner@example.test", JSON.stringify({ pending: true }));
assert.equal(pendingResumeChanges(storage, "owner@example.test").pending, true);
values.set("routino_trackers_v2:owner@example.test", "broken");
assert.equal(pendingResumeChanges(storage, "owner@example.test").unreadable, true);
values.set("routino_trackers_v2:owner@example.test", "null");
assert.equal(pendingResumeChanges(storage, "owner@example.test").unreadable, true);
assert.equal(
  pendingResumeChanges(
    {
      getItem() {
        throw new Error("Storage blocked");
      },
    },
    "owner@example.test",
  ).unreadable,
  true,
);
assert.deepEqual(
  pendingResumeChanges(
    {
      getItem() {
        throw new Error("Must not read another account");
      },
    },
    null,
  ),
  { pending: false, unreadable: false },
);
console.log(
  "Passed: honest resume/check/save/error/offline/local statuses, old timestamps, pending empty collections, account-scoped queues and unreadable-storage handling. No requests or writes.",
);
