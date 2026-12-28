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
        name in mocks
          ? mocks[name]
          : name.startsWith("@/")
            ? load(name.slice(2) + ".ts")
            : require(name),
      m,
      m.exports,
    );
    return m.exports;
  };
}
const load = loader(),
  { buildRestorePreview, databaseRestoreTarget, restoreFingerprint } =
    load("lib/restorePreview.ts");
const current = {
  tasks: [
    { id: "edit", title: "Old", checked: false },
    { id: "remove", title: "Remove me" },
  ],
  notes: [{ id: "n", title: "Private", isEncrypted: true, content: "cipher-before" }],
  focusMinutes: 25,
  updatedAt: "version-1",
  coreRevision: 1,
  trackerRevision: 1,
  assetRecords: { device: { warrantyEnd: "2026-11-20" } },
  airtel: {
    records: [{ id: "r", amount: 199 }],
    plan: null,
    deletedIds: [],
    familyMembers: [{ id: "m", name: "Mother", recharge: { records: [] } }],
  },
};
const target = {
  ...current,
  tasks: [
    { id: "edit", title: "New", checked: false },
    { id: "add", title: "New task" },
  ],
  notes: [{ ...current.notes[0], content: "cipher-after" }],
  focusMinutes: 30,
  updatedAt: "version-2",
  coreRevision: 2,
  trackerRevision: 2,
  assetRecords: {},
  airtel: { ...current.airtel, records: [{ id: "r", amount: 299 }], familyMembers: [] },
};
const original = JSON.stringify({ current, target });
const preview = buildRestorePreview(current, target);
assert.equal(preview.counts.add, 1);
assert.equal(preview.counts.remove, 3);
assert.equal(preview.counts.change, 4);
assert(preview.changes.find((c) => c.section === "notes").fields.includes("content"));
assert(!JSON.stringify(preview).includes("cipher-before"));
assert(!JSON.stringify(preview).includes("cipher-after"));
assert.equal(JSON.stringify({ current, target }), original);
assert.equal(
  buildRestorePreview({ tasks: [{ id: "x", title: "X" }] }, { tasks: [{ title: "X", id: "x" }] })
    .changes.length,
  0,
);
assert.equal(
  buildRestorePreview({ tasks: [{ id: "a" }, { id: "b" }] }, { tasks: [{ id: "b" }, { id: "a" }] })
    .counts.reorder,
  1,
);
assert.equal(buildRestorePreview({ tasks: [{ id: "x" }] }, { tasks: [] }).counts.remove, 1);
assert.equal(
  buildRestorePreview({ tasks: [{ id: "x" }] }, { tasks: [{ id: "x" }], focusMinutes: 30 }).counts
    .add,
  1,
);
const partial = { focusMinutes: 30 };
const partialPreview = buildRestorePreview(current, { ...current, ...partial });
assert.equal(partialPreview.changes.length, 1);
assert.equal(partialPreview.changes[0].section, "focusMinutes");
const colorCurrent = {
  calendarColorState: {
    revision: 9,
    pendingRunId: "run",
    operationStartedAt: "time",
    rules: ["keep"],
  },
};
const projected = databaseRestoreTarget(colorCurrent, { tasks: [] });
assert.deepEqual(projected.calendarColorState, { rules: ["keep"] });
assert.equal(
  buildRestorePreview(
    { updatedAt: "a", coreRevision: 1, trackerRevision: 1 },
    { updatedAt: "b", coreRevision: 2, trackerRevision: 2 },
  ).changes.length,
  0,
);
assert.notEqual(restoreFingerprint(current), restoreFingerprint(target));
console.log(
  "Passed: same-count record edits, additions/removals/reorder, nested Airtel and keyed asset changes, managed-version exclusions, partial-import semantics, encrypted-note redaction and immutable source data.",
);
(async () => {
  const json = (body, options = {}) => ({
    body,
    status: options.status || 200,
    headers: options.headers,
  });
  let writes = 0;
  const mocks = {
    "next/server": { NextResponse: { json } },
    "@/lib/auth": { auth: async () => ({ user: { email: "Owner@example.test" } }) },
    "@/lib/db": {
      getDatabaseStatus: () => ({ provider: "neon-postgres" }),
      getUserWorkspace: async () => current,
    },
    "@/lib/workspaceBackups": {
      readWorkspaceBackup: async () => ({ data: target, createdAt: "past" }),
      listWorkspaceBackups: async () => [],
      backupWorkspace: async () => {
        writes++;
        return "new";
      },
      restoreWorkspaceBackup: async (email, id, version) => {
        writes++;
        assert.equal(version, "version-1");
        return { success: false, conflict: true };
      },
    },
  };
  const route = loader(mocks)("app/api/workspace-backups/route.ts");
  const result = await route.GET({
    nextUrl: new URL("https://test/api/workspace-backups?id=backup"),
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.updatedAt, "version-1");
  assert.equal(result.body.email, "owner@example.test");
  assert.equal(result.body.preview.counts.remove, 3);
  assert.equal(result.headers["Cache-Control"], "private, no-store");
  assert.equal(writes, 0, "Preview must never write");
  assert.equal(
    (
      await route.POST({
        json: async () => ({
          action: "restore",
          id: "backup",
          expectedUpdatedAt: "version-1",
          expectedAccount: "wrong@example.test",
        }),
      })
    ).status,
    409,
  );
  assert.equal(writes, 0);
  assert.equal(
    (
      await route.POST({
        json: async () => ({
          action: "restore",
          id: "backup",
          expectedUpdatedAt: "version-1",
          expectedAccount: "owner@example.test",
        }),
      })
    ).status,
    409,
  );
  assert.equal(writes, 1);
  const denied = loader({ ...mocks, "@/lib/auth": { auth: async () => null } })(
    "app/api/workspace-backups/route.ts",
  );
  assert.equal(
    (await denied.GET({ nextUrl: new URL("https://test/api/workspace-backups?id=b") })).status,
    401,
  );
  const unavailable = loader({
    ...mocks,
    "@/lib/db": { ...mocks["@/lib/db"], getUserWorkspace: async () => null },
  })("app/api/workspace-backups/route.ts");
  assert.equal(
    (await unavailable.GET({ nextUrl: new URL("https://test/api/workspace-backups?id=b") })).status,
    409,
  );
  console.log(
    "Passed: authenticated account-bound preview, snapshot version binding, private uncached response, no preview writes, wrong-account refusal, stale restore conflict and missing-current-state blocking. All database calls mocked.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
