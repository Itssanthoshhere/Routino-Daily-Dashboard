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
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          esModuleInterop: true,
        },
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
(async () => {
  const load = loader(),
    q = load("lib/databaseQuota.ts"),
    { pendingSaveSnapshot } = load("lib/pendingSaveExport.ts");
  for (const e of [
    "Your project has exceeded its data transfer quota",
    "Monthly network transfer quota exhausted",
    new Error("network transfer limit reached"),
    { code: "DATABASE_QUOTA" },
  ])
    assert(q.databaseQuotaDetected(e));
  for (const e of [
    "timeout",
    "connection refused",
    "disk full",
    "invalid records",
    null,
    { code: "53000" },
  ])
    assert(!q.databaseQuotaDetected(e));
  assert.deepEqual(
    q.databaseFailure(
      new Error("secret postgres://user:password@host network transfer quota exceeded"),
      "fallback",
    ),
    { error: q.quotaMessage, code: "DATABASE_QUOTA" },
  );
  assert.deepEqual(
    q.databaseFailure(new Error("secret postgres://user:password@host"), "fallback"),
    { error: "fallback" },
  );
  const map = new Map(),
    reads = [];
  const storage = {
    getItem: (k) => {
      reads.push(k);
      return map.get(k) || null;
    },
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
  q.setQuotaPaused(storage, "OWNER@example.test", true);
  assert(q.quotaPaused(storage, "owner@example.test"));
  assert(!q.quotaPaused(storage, "other@example.test"));
  q.setQuotaPaused(storage, "owner@example.test", false);
  assert(!q.quotaPaused(storage, "owner@example.test"));
  global.window = { dispatchEvent: () => {} };
  global.localStorage = {
    ...storage,
    setItem: () => {
      throw Error("full");
    },
  };
  q.pauseBrowserQuota("owner@example.test");
  assert(
    q.quotaPaused(storage, "owner@example.test"),
    "Same-session pause survives a failed storage write",
  );
  q.resumeBrowserQuota("owner@example.test");
  assert(!q.quotaPaused(storage, "owner@example.test"));
  delete global.localStorage;
  Object.defineProperty(global, "localStorage", {
    configurable: true,
    get() {
      throw Error("disabled");
    },
  });
  q.pauseBrowserQuota("blocked@example.test");
  assert(q.browserQuotaPaused("blocked@example.test"));
  delete global.localStorage;
  global.localStorage = storage;
  q.resumeBrowserQuota("blocked@example.test");
  delete global.window;
  delete global.localStorage;
  map.set(
    "routino_workspace_pending:owner@example.test",
    JSON.stringify({ notes: [{ id: "n", content: "private draft" }], expectedCoreRevision: 5 }),
  );
  map.set(
    "routino_trackers_v2:owner@example.test",
    JSON.stringify({ data: { subscriptions: [] }, revision: 2, pending: true }),
  );
  map.set("session-token", "DO NOT EXPORT");
  map.set("routino_workspace_pending:other@example.test", "DO NOT EXPORT");
  reads.length = 0;
  const before = Array.from(map),
    snapshot = pendingSaveSnapshot(storage, "OWNER@example.test", new Date("2026-12-09T00:00:00Z"));
  assert.equal(snapshot.core.notes[0].content, "private draft");
  assert.equal(snapshot.trackers.revision, 2);
  assert.equal(snapshot.account, "owner@example.test");
  assert(!JSON.stringify(snapshot).includes("DO NOT EXPORT"));
  assert.equal(reads.length, 2);
  assert.deepEqual(Array.from(map), before);
  map.set("routino_workspace_pending:owner@example.test", "{broken");
  assert.equal(pendingSaveSnapshot(storage, "owner@example.test").core.unreadableRaw, "{broken");
  assert.throws(() => pendingSaveSnapshot(storage, ""));
  map.set(
    "routino_workspace_pending:owner@example.test",
    JSON.stringify({ expectedCoreRevision: 5 }),
  );
  assert.equal(
    pendingSaveSnapshot(storage, "owner@example.test").core,
    null,
    "Revision metadata is not an unsaved user change",
  );
  class NextResponse extends Response {
    static json(body, init) {
      return Response.json(body, init);
    }
  }
  let email = "owner@example.test",
    writes = 0;
  const fail = async () => {
    throw Object.assign(new Error("provider secret quota exceeded"), { code: "DATABASE_QUOTA" });
  };
  const routes = loader({
    "next/server": { NextResponse },
    "@/lib/auth": { auth: async () => ({ user: { email } }) },
    "@/lib/db": {
      getDatabaseStatus: () => ({ configured: true }),
      getWorkspaceForSync: fail,
      getTrackerWorkspaceForSync: fail,
      getUserWorkspace: fail,
      saveTrackerWorkspace: async () => {
        writes++;
        return fail();
      },
    },
  });
  for (const file of ["app/api/user-data/route.ts", "app/api/tracker-workspace/route.ts"]) {
    const api = routes(file),
      res = await api.GET(new Request("http://localhost/api/test"));
    assert(res.status >= 500);
    const body = await res.json();
    assert.equal(body.code, "DATABASE_QUOTA");
    assert(!body.error.includes("provider secret"));
    assert.equal(res.headers.get("Cache-Control"), "private, no-store");
    email = null;
    assert.equal((await api.GET(new Request("http://localhost/api/test"))).status, 401);
    email = "owner@example.test";
  }
  const api = routes("app/api/tracker-workspace/route.ts");
  const request = (expectedAccount) => ({
    json: async () => ({ revision: 1, expectedAccount, patch: { subscriptions: [] } }),
  });
  assert.equal((await api.PATCH(request("other@example.test"))).status, 409);
  assert.equal(writes, 0);
  const res = await api.PATCH(request(email));
  assert.equal(res.status, 503);
  assert.equal((await res.json()).code, "DATABASE_QUOTA");
  console.log(
    "Passed: quota classification and redaction; account isolation; failed-storage pause; non-destructive private pending export; corrupt outbox recovery; authenticated mocked API quota errors and account guards. No database/network calls.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
