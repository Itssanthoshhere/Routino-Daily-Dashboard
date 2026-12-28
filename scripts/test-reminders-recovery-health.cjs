const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript"),
  crypto = require("node:crypto");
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
const load = loader(),
  { unifiedReminders } = load("lib/unifiedReminders.ts"),
  { workspaceNotifications } = load("lib/workspaceNotifications.ts"),
  { undoKeyedRecords, undoRecords } = load("lib/undoRecords.ts"),
  { workspaceHealth } = load("lib/dataHealth.ts");
const task = {
  id: "t",
  title: "Task",
  checked: false,
  dueDate: "2026-11-19T15:00",
  meta: "",
  priority: false,
  createdAt: 1,
};
const sub = {
  id: "s",
  name: "Domain plan",
  amount: 100,
  currency: "INR",
  cycle: "one-time",
  status: "completed",
  renewalDate: "",
  category: "Hosting",
  notes: "",
  expiryRecords: [
    {
      id: "d",
      kind: "domain",
      name: "example.test",
      expiryDate: "2026-11-20",
      provider: "",
      notes: "",
    },
  ],
};
const assets = {
  '["Laptop"]': {
    warrantyEnd: "2026-11-21",
    maintenance: [
      { id: "m", title: "Clean", nextDue: "2026-11-19", notes: "", completedDates: [] },
      {
        id: "done",
        title: "Done",
        nextDue: "2026-11-19",
        notes: "",
        completedDates: [],
        completed: true,
      },
    ],
  },
};
const source = JSON.stringify({ task, sub, assets });
const reminders = unifiedReminders(
  [task, { ...task, id: "skip", skipped: true }],
  [sub],
  { plan: null, records: [], deletedIds: [] },
  assets,
  "2026-11-19",
);
assert.deepEqual(
  new Set(reminders.map((r) => r.kind)),
  new Set(["task", "expiry", "warranty", "maintenance"]),
);
assert.equal(reminders.length, 4);
assert.equal(
  workspaceNotifications(
    [],
    [sub],
    { plan: null, records: [], deletedIds: [] },
    "2026-11-19",
    assets,
  ).length,
  3,
);
assert.equal(JSON.stringify({ task, sub, assets }), source);
assert.deepEqual(undoKeyedRecords({ a: { v: 2 }, b: { v: 9 } }, { a: { v: 1 } }, { a: { v: 2 } }), {
  a: { v: 1 },
  b: { v: 9 },
});
assert.equal(undoKeyedRecords({ a: { v: 3 } }, { a: { v: 1 } }, { a: { v: 2 } }), null);
assert.deepEqual(undoRecords([{ id: "b" }], [{ id: "a" }], []), [{ id: "a" }, { id: "b" }]);
const health = workspaceHealth({
  tasks: [{ ...task, dueDate: undefined }],
  subscriptions: [sub],
  assetRecords: assets,
});
assert(health.issues.some((i) => i.id === "task-date:t"));
assert(health.issues.some((i) => i.id === "expiry-provider:s:d"));
assert(!workspaceHealth({ tasks: [{ ...task, inbox: true, dueDate: undefined }] }).issues.length);
const { queueWorkspacePatch } = load("lib/workspacePatch.ts"),
  { collectionDiff, mergeCollection } = load("lib/collectionChanges.ts");
for (const collection of ["notes", "habits", "quickLinks"]) {
  const before = [{ id: "original", value: 1 }],
    after = [];
  const queued = queueWorkspacePatch(
    {},
    { [collection]: after, collectionChanges: { [collection]: collectionDiff(before, after) } },
  );
  const undone = queueWorkspacePatch(queued, {
    [collection]: before,
    collectionChanges: { [collection]: collectionDiff(after, before) },
  });
  assert.deepEqual(
    mergeCollection(before, undone[collection], undone.collectionChanges[collection]),
    before,
  );
  const added = [...before, { id: "new", value: 2 }];
  const create = queueWorkspacePatch(
    {},
    { [collection]: added, collectionChanges: { [collection]: collectionDiff(before, added) } },
  );
  const cancel = queueWorkspacePatch(create, {
    [collection]: before,
    collectionChanges: { [collection]: collectionDiff(added, before) },
  });
  assert.deepEqual(
    mergeCollection(before, cancel[collection], cancel.collectionChanges[collection]),
    before,
  );
}
(async () => {
  const old = process.env.WORKSPACE_BACKUP_KEY;
  process.env.WORKSPACE_BACKUP_KEY = crypto.randomBytes(32).toString("base64");
  const blobs = new Map();
  const mock = {
    get: async (path) => {
      const b = blobs.get(path);
      return b
        ? {
            statusCode: 200,
            blob: { size: Buffer.byteLength(b.body), contentType: b.type },
            stream: new Blob([b.body]).stream(),
          }
        : null;
    },
    put: async (path, body, opts) => {
      if (path.startsWith("attachment-backups/")) assert.equal(opts.ttlDays, undefined);
      if (blobs.has(path)) throw new Error("already exists");
      blobs.set(path, { body, type: opts.contentType });
    },
  };
  try {
    const l = loader({ "@vercel/blob": mock, "@neondatabase/serverless": {} }),
      a = l("lib/attachmentBackups.ts"),
      { documentPath } = l("lib/subscriptionDocuments.ts");
    const email = "test@example.test",
      path = documentPath(email),
      bytes = Buffer.from("%PDF-1.7 TEST");
    blobs.set(path, { body: bytes, type: "application/pdf" });
    const encrypted = a.encryptAttachment(email, path, bytes, "application/pdf");
    assert.equal(encrypted.includes("%PDF-"), false);
    assert.deepEqual(a.decryptAttachment(email, path, encrypted).bytes, bytes);
    assert.throws(() => a.decryptAttachment("other@example.test", path, encrypted));
    const tampered = JSON.parse(encrypted);
    tampered.tag.value = Buffer.alloc(16).toString("base64");
    assert.throws(() => a.decryptAttachment(email, path, JSON.stringify(tampered)));
    const data = { assetDocuments: { laptop: [{ pathname: path }] } };
    const result = await a.backupAttachments(email, data);
    assert.equal(result.verified, 1);
    assert.equal(result.created, 1);
    blobs.delete(path);
    assert.deepEqual((await a.readAttachmentBackup(email, path)).bytes, bytes);
    assert.equal((await a.backupAttachments(email, data)).created, 0);
    assert.equal(blobs.size, 1);
    let signed = true;
    const routeLoader = loader({
      "@vercel/blob": mock,
      "@neondatabase/serverless": {},
      "@/lib/auth": { auth: async () => (signed ? { user: { email } } : null) },
      "next/server": { NextResponse: { json: (data, options) => Response.json(data, options) } },
    });
    const route = routeLoader("app/api/subscription-documents/route.ts");
    const recovered = await route.GET(
      new Request("http://localhost/api/subscription-documents?path=" + encodeURIComponent(path)),
    );
    assert.equal(recovered.status, 200);
    assert.deepEqual(Buffer.from(await recovered.arrayBuffer()), bytes);
    signed = false;
    assert.equal(
      (
        await route.GET(
          new Request(
            "http://localhost/api/subscription-documents?path=" + encodeURIComponent(path),
          ),
        )
      ).status,
      401,
    );

    const priorToken = process.env.BLOB_READ_WRITE_TOKEN;
    process.env.BLOB_READ_WRITE_TOKEN = "mock-test-only";
    try {
      const snapshot = loader({
        "@vercel/blob": { ...mock, list: async () => ({ blobs: [] }) },
        "@/lib/attachmentBackups": {
          backupAttachments: async () => {
            throw new Error("copy unavailable");
          },
        },
      })("lib/externalBackups.ts");
      const saved = await snapshot.createExternalBackup(email, { tasks: [] });
      assert.equal(saved.verified, true);
      assert.equal(saved.attachments.complete, false);
    } finally {
      if (priorToken === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
      else process.env.BLOB_READ_WRITE_TOKEN = priorToken;
    }
    let healthSigned = false,
      healthReads = 0;
    const healthRoute = loader({
      "next/server": { NextResponse: { json: (data, options) => Response.json(data, options) } },
      "@/lib/auth": { auth: async () => (healthSigned ? { user: { email } } : null) },
      "@/lib/db": {
        getUserWorkspace: async () => {
          healthReads++;
          return {
            tasks: [],
            subscriptions: [],
            assetDocuments: {
              a: [
                {
                  id: "file",
                  name: "Receipt",
                  pathname: path,
                  uploadedAt: new Date().toISOString(),
                },
              ],
            },
          };
        },
      },
      "@vercel/blob": {
        head: async () => {
          throw new Error("Network unavailable");
        },
      },
      "@/lib/attachmentBackups": { readAttachmentBackup: async () => null },
    })("app/api/data-health/route.ts");
    assert.equal((await healthRoute.GET()).status, 401);
    assert.equal(healthReads, 0);
    healthSigned = true;
    const healthResult = await (await healthRoute.GET()).json();
    assert.equal(healthResult.readOnly, true);
    assert.equal(healthResult.files.unavailable, 1);
    assert(healthResult.issues.some((i) => i.detail.includes("does not mean the file is missing")));
    console.log(
      "Passed: unified reminders, expiry alerts, skip/completion exclusions, selective Undo, read-only health suggestions, encrypted attachment verification, tamper/account isolation, missing-original recovery and no TTL. All storage mocked.",
    );
  } finally {
    if (old === undefined) delete process.env.WORKSPACE_BACKUP_KEY;
    else process.env.WORKSPACE_BACKUP_KEY = old;
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
