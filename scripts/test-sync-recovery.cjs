const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
function loader(mocks = {}) {
  const cache = {};
  return function load(file) {
    if (cache[file]) return cache[file].exports;
    const m = { exports: {} };
    cache[file] = m;
    new Function(
      "require",
      "module",
      "exports",
      ts.transpileModule(fs.readFileSync(file, "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
      }).outputText,
    )(
      (name) =>
        mocks[name] || (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
      m,
      m.exports,
    );
    return m.exports;
  };
}
async function main() {
  const load = loader();
  const { recoveryRows, restoreSelectedRecord, localRecoveryCopies, recoveryHasPending } = load(
    "lib/selectiveRecovery.ts",
  );
  const { pendingDeviceEdits, validDeviceReport, syncDevice } = load("lib/deviceSync.ts");
  const note = {
    id: "n",
    title: "Private",
    content: "aes256:encrypted-content",
    isEncrypted: true,
    updatedAt: 1,
  };
  const task = {
    id: "t",
    title: "Original",
    meta: "Keep notes",
    checked: false,
    priority: false,
    createdAt: 1,
  };
  const current = {
    tasks: [task, { ...task, id: "untouched" }],
    notes: [note],
    futureField: { preserved: true },
    coreRevision: 5,
  };
  const original = JSON.stringify(current);
  const changed = restoreSelectedRecord(
    current,
    { field: "tasks", id: "t" },
    { ...task, title: "Recovered" },
  );
  assert.equal(changed.tasks[0].title, "Recovered");
  assert.strictEqual(changed.tasks[1], current.tasks[1]);
  assert.strictEqual(changed.notes, current.notes);
  assert.equal(JSON.stringify(current), original);
  assert.deepEqual(changed.futureField, { preserved: true });
  assert.equal(
    restoreSelectedRecord(current, { field: "notes", id: "n" }, note).notes[0].content,
    note.content,
  );
  assert.throws(() =>
    restoreSelectedRecord(current, { field: "tasks", id: "t" }, { ...task, id: "wrong" }),
  );
  assert.throws(() => restoreSelectedRecord(current, { field: "tasks", id: "t" }, { id: "t" }));
  assert.throws(() =>
    restoreSelectedRecord(current, { field: "assetRecords", id: "__proto__" }, {}),
  );
  const assetKey = '["desk","model","date","seller"]';
  const withAsset = restoreSelectedRecord(
    { ...current, assetRecords: { other: { warrantyEnd: "2027-01-01" } } },
    { field: "assetRecords", id: assetKey },
    { maintenance: [] },
  );
  assert.deepEqual(withAsset.assetRecords.other, { warrantyEnd: "2027-01-01" });
  assert.equal(
    recoveryRows(withAsset).some((r) => r.id === assetKey),
    true,
  );
  const map = new Map([
    [
      "routino_workspace_pending:owner@test:recovery:1795000000000",
      JSON.stringify({ tasks: [task] }),
    ],
    ["routino_trackers_v2:owner@test:conflict-backup", JSON.stringify({ subscriptions: [] })],
    ["routino_trackers_v2:other@test:conflict-backup", JSON.stringify({ notes: [note] })],
    ["routino_workspace_pending:owner@test:recovery:bad", "invalid json"],
  ]);
  const storage = {
    getItem: (key) => map.get(key) || null,
    setItem: (key, value) => map.set(key, value),
    key: (index) => Array.from(map.keys())[index] || null,
    get length() {
      return map.size;
    },
  };
  const copies = localRecoveryCopies(storage, "OWNER@test");
  assert.equal(copies.length, 3);
  assert.equal(
    copies.some((copy) => copy.raw.includes("encrypted-content")),
    false,
  );
  assert.equal(
    copies.some((copy) => copy.label === "Unreadable preserved copy"),
    true,
  );
  assert.equal(recoveryHasPending(storage, "owner@test"), false);
  map.set("routino_workspace_pending:owner@test", '{"notes":[]}');
  assert.equal(recoveryHasPending(storage, "owner@test"), true);
  assert.equal(pendingDeviceEdits(storage, "owner@test").corePending, true);
  map.set("routino_workspace_pending:owner@test", "bad");
  assert.equal(pendingDeviceEdits(storage, "owner@test").corePending, null);
  assert.throws(() => recoveryHasPending(storage, "owner@test"));
  const device = syncDevice(storage, "owner@test");
  assert.deepEqual(syncDevice(storage, "owner@test"), device);
  assert.notEqual(syncDevice(storage, "other@test").id, device.id);
  assert(validDeviceReport({ ...device, corePending: false, trackerPending: null }));
  assert(!validDeviceReport({ ...device, corePending: "false", trackerPending: false }));
  assert(
    !validDeviceReport({
      ...device,
      coreSavedAt: "bad",
      corePending: false,
      trackerPending: false,
    }),
  );
  let stored = { data: structuredClone(current), version: "v1" },
    racing = false,
    writes = 0;
  const calls = [];
  const sql = async (strings, ...values) => {
    const text = strings.join("");
    calls.push(text);
    if (text.startsWith("SELECT data")) return [structuredClone(stored)];
    if (text.startsWith("WITH target")) {
      assert(text.includes("before-restore"));
      assert(text.includes("EXISTS(SELECT 1 FROM saved)"));
      if (racing) return [];
      const next = JSON.parse(
        values.find((value) => typeof value === "string" && value.startsWith("{")),
      );
      stored = { data: next, version: "v2" };
      writes++;
      return [{ email: "owner@test" }];
    }
    return [];
  };
  const old = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "mock-only";
  try {
    const module = loader({
      "@neondatabase/serverless": { neon: () => sql },
      "@/lib/workspaceBackups": { listWorkspaceBackups: async () => [] },
    })("lib/workspaceRecovery.ts");
    assert.equal(
      (
        await module.recoverWorkspaceRecord(
          "owner@test",
          { field: "tasks", id: "t" },
          { ...task, title: "Restored" },
          "old",
        )
      ).conflict,
      true,
    );
    assert.equal(writes, 0);
    racing = true;
    assert.equal(
      (await module.recoverWorkspaceRecord("owner@test", { field: "tasks", id: "t" }, task, "v1"))
        .conflict,
      true,
    );
    assert.equal(writes, 0);
    racing = false;
    assert.equal(
      (await module.recoverWorkspaceRecord("owner@test", { field: "tasks", id: "t" }, task, "v1"))
        .success,
      true,
    );
    assert.equal(stored.data.coreRevision, 6);
    assert.equal(stored.data.trackerRevision, 1);
    assert.deepEqual(stored.data.notes, [note]);
  } finally {
    if (old === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = old;
  }
  let authenticated = "owner@test",
    restores = 0,
    reports = 0;
  const mocks = {
    "next/server": {
      NextResponse: { json: (body, options = {}) => ({ body, status: options.status || 200 }) },
    },
    "@/lib/auth": { auth: async () => (authenticated ? { user: { email: authenticated } } : null) },
    "@/lib/workspaceRecovery": {
      readRecoveryWorkspace: async () => stored,
      recoverWorkspaceRecord: async () => {
        restores++;
        return { success: true };
      },
    },
    "@/lib/workspaceBackups": {
      readWorkspaceBackup: async (email, id) =>
        id === "owned" ? { data: { tasks: [task] } } : null,
    },
    "@/lib/deviceSyncStore": {
      listDeviceSync: async (email) => {
        assert.equal(email, "owner@test");
        return [];
      },
      reportDeviceSync: async () => {
        reports++;
      },
    },
  };
  const apiLoad = loader(mocks);
  const api = apiLoad("app/api/workspace-recovery/route.ts"),
    devices = apiLoad("app/api/device-sync/route.ts");
  const request = (body) => ({ json: async () => body });
  authenticated = "";
  assert.equal((await api.GET()).status, 401);
  assert.equal((await devices.GET()).status, 401);
  authenticated = "owner@test";
  assert.equal((await api.POST(request({ expectedAccount: "other@test" }))).status, 409);
  assert.equal(restores, 0);
  assert.equal(
    (
      await api.POST(
        request({
          expectedAccount: "owner@test",
          selection: { field: "tasks", id: "t" },
          version: "v2",
          backupId: "foreign",
        }),
      )
    ).status,
    404,
  );
  assert.equal(restores, 0);
  assert.equal(
    (await devices.POST(request({ expectedAccount: "other@test", device }))).status,
    409,
  );
  assert.equal(reports, 0);
  assert.equal(
    (
      await devices.POST(
        request({
          expectedAccount: "owner@test",
          device: { ...device, corePending: false, trackerPending: true },
        }),
      )
    ).status,
    200,
  );
  assert.equal(reports, 1);
  const quotaDevices = loader({
    ...mocks,
    "@/lib/deviceSyncStore": {
      listDeviceSync: async () => {
        throw Error("Network transfer limit reached");
      },
      reportDeviceSync: async () => {
        throw Error("Network transfer limit reached");
      },
    },
  })("app/api/device-sync/route.ts");
  assert.equal((await quotaDevices.GET()).body.code, "DATABASE_QUOTA");
  assert.equal(
    (
      await quotaDevices.POST(
        request({
          expectedAccount: "owner@test",
          device: { ...device, corePending: false, trackerPending: false },
        }),
      )
    ).body.code,
    "DATABASE_QUOTA",
  );
  console.log(
    "Passed: account-scoped recovery copies, unreadable-copy preservation, selective record validation, untouched/opaque record preservation, pending-edit guards, atomic pre-restore snapshots, stale/read-write race rejection, monotonic revisions, device identity/status validation, endpoint account authorization and device quota responses. All database/provider calls mocked.",
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
