const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
function load(file, mocks = {}) {
  const module = { exports: {} };
  new Function(
    "require",
    "module",
    "exports",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
  )(
    (name) =>
      mocks[name] || (name.startsWith("@/") ? load(name.slice(2) + ".ts", mocks) : require(name)),
    module,
    module.exports,
  );
  return module.exports;
}
async function main() {
  const { applyWorkspaceDelta, createWorkspaceDeltaReader } = load("lib/workspaceDeltaClient.ts");
  const activity = new Map();
  const previousStorage = Object.getOwnPropertyDescriptor(global, "localStorage");
  Object.defineProperty(global, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => activity.get(key) ?? null,
      setItem: (key, value) => activity.set(key, value),
      removeItem: (key) => activity.delete(key),
    },
  });
  const { validDeltaCheckpoint, readWorkspaceDelta } = load("lib/workspaceDelta.ts", {
    "@neondatabase/serverless": {
      neon: () => async () => [{ version: "a".repeat(64), unchanged: true }],
    },
  });
  const hash = (c) => c.repeat(64);
  const first = {
    version: hash("a"),
    fields: { tasks: hash("b"), notes: hash("c"), coreRevision: hash("d") },
    records: { tasks: { a: hash("b"), b: hash("c") } },
  };
  const second = {
    version: hash("e"),
    fields: { tasks: hash("f"), coreRevision: hash("a") },
    records: { tasks: { c: hash("b"), a: hash("d") } },
  };
  assert(validDeltaCheckpoint(first));
  assert(!validDeltaCheckpoint({ ...first, records: { subscriptions: { a: "invalid" } } }));
  const original = {
    tasks: [{ id: "a", title: "old" }, { id: "b" }],
    notes: [{ id: "n" }],
    coreRevision: 1,
  };
  const delta = {
    checkpoint: second,
    set: { coreRevision: 2 },
    collections: { tasks: { items: [{ id: "c" }, { id: "a", title: "new" }], order: ["c", "a"] } },
  };
  assert.deepEqual(applyWorkspaceDelta(original, first, delta), {
    tasks: [{ id: "c" }, { id: "a", title: "new" }],
    coreRevision: 2,
  });
  assert.equal(original.tasks[0].title, "old");
  assert.throws(() =>
    applyWorkspaceDelta(original, first, {
      ...delta,
      collections: { tasks: { items: [], order: ["missing"] } },
    }),
  );
  assert.deepEqual(
    applyWorkspaceDelta(original, first, { checkpoint: second, snapshot: { tasks: [] } }),
    { tasks: [] },
  );
  const trackerOld = {
    version: hash("a"),
    fields: {
      manualTrackerRecords: hash("b"),
      "manualTrackerRecords.expenses": hash("c"),
      "manualTrackerRecords.readings": hash("d"),
    },
    records: {
      "manualTrackerRecords.expenses": { e: hash("c"), f: hash("d") },
      "manualTrackerRecords.readings": {},
    },
  };
  const trackerNew = {
    version: hash("e"),
    fields: {
      manualTrackerRecords: hash("b"),
      "manualTrackerRecords.expenses": hash("f"),
      "manualTrackerRecords.readings": hash("d"),
    },
    records: {
      "manualTrackerRecords.expenses": { e: hash("f") },
      "manualTrackerRecords.readings": {},
    },
  };
  assert(validDeltaCheckpoint(trackerOld));
  assert.deepEqual(
    applyWorkspaceDelta(
      { manualTrackerRecords: { expenses: [{ id: "e", amount: 1 }, { id: "f" }], readings: [] } },
      trackerOld,
      {
        checkpoint: trackerNew,
        collections: {
          "manualTrackerRecords.expenses": { items: [{ id: "e", amount: 2 }], order: ["e"] },
        },
      },
    ),
    { manualTrackerRecords: { expenses: [{ id: "e", amount: 2 }], readings: [] } },
  );
  const reader = createWorkspaceDeltaReader("core", "owner@test"),
    signal = new AbortController().signal;
  const initial = new Response(
    JSON.stringify({
      authenticated: true,
      email: "owner@test",
      data: original,
      workspaceCheckpoint: first,
    }),
    { headers: { "X-Workspace-Delta": "1" } },
  );
  await reader.read(async (enabled) => {
    assert(enabled);
    return initial;
  }, signal);
  const oldFetch = global.fetch;
  try {
    global.fetch = async (_, options) => {
      const request = JSON.parse(options.body);
      if (request.version)
        return Response.json({ email: "owner@test", scope: "core", version: second.version });
      assert.equal(request.expectedAccount, "owner@test");
      assert.deepEqual(request.checkpoint, first);
      return Response.json({ email: "owner@test", scope: "core", delta });
    };
    const result = await reader.read(async () => {
      throw Error("unexpected snapshot");
    }, signal);
    assert.deepEqual((await result.json()).data.tasks, [{ id: "c" }, { id: "a", title: "new" }]);
    global.fetch = async () => Response.json({ email: "other@test", scope: "core", delta });
    await assert.rejects(
      reader.read(async () => initial, signal),
      /account changed/,
    );
    global.fetch = async () => new Response(null, { status: 501 });
    let legacyDelta;
    await reader.read(async (enabled) => {
      legacyDelta = enabled;
      return new Response("{}");
    }, signal);
    assert.equal(legacyDelta, false);
    const [activityKey] = activity.keys();
    assert(activityKey.startsWith("routino_sync_activity:"));
    assert(!activityKey.includes("owner@test"));
    const entries = JSON.parse(activity.get(activityKey));
    assert.deepEqual(
      entries.map(({ kind }) => kind),
      ["full-snapshot", "delta-update", "version-check", "full-snapshot"],
    );
    assert(
      entries.every(
        (entry) => Number.isSafeInteger(entry.responseBytes) && entry.responseBytes > 0,
      ),
    );
    assert(
      entries.every((entry) => Object.keys(entry).sort().join(",") === "at,kind,responseBytes"),
    );
  } finally {
    global.fetch = oldFetch;
    if (previousStorage) Object.defineProperty(global, "localStorage", previousStorage);
    else delete global.localStorage;
  }
  const old = process.env.DATABASE_URL;
  try {
    process.env.DATABASE_URL = "mock-only";
    assert((await readWorkspaceDelta("owner@test", "core", first)).unchanged);
    let account = "owner@test";
    const route = load("app/api/workspace-delta/route.ts", {
      "next/server": { NextResponse: { json: (body, options) => Response.json(body, options) } },
      "@/lib/auth": { auth: async () => (account ? { user: { email: account } } : null) },
      "@/lib/workspaceDelta": {
        validDeltaCheckpoint,
        validDeltaVersion: (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value),
        checkWorkspaceDeltaVersion: async () => ({ version: first.version }),
        readWorkspaceDelta: async () => delta,
      },
    });
    const request = (body) =>
      new Request("http://localhost/api/workspace-delta", {
        method: "POST",
        body: JSON.stringify(body),
      });
    assert.equal(
      (
        await route.POST(
          request({ scope: "core", expectedAccount: "other@test", checkpoint: first }),
        )
      ).status,
      409,
    );
    assert.equal(
      (
        await route.POST(
          request({ scope: "core", expectedAccount: "owner@test", version: first.version }),
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await route.POST(
          new Request("http://localhost/api/workspace-delta", {
            method: "POST",
            headers: { "Content-Length": "9000000" },
            body: "{}",
          }),
        )
      ).status,
      413,
    );
    account = null;
    assert.equal((await route.POST(request({ scope: "core", checkpoint: first }))).status, 401);
  } finally {
    if (old === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = old;
  }
  console.log(
    "Passed: ordered record edits, additions, deletions, missing-record guards, account isolation, snapshot fallback and unchanged checkpoints. No external database.",
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
