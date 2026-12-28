const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
function loader(mocks) {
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
  const prior = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "postgres://fictional.invalid/db";
  let version = "2026-12-07 10:00:00+00",
    queries = 0,
    offline = false,
    empty = false,
    knownSeen = "";
  const data = {
    tasks: [],
    notes: [],
    habits: [{ id: "typing", name: "Typing", streak: 1, completedDates: ["2026-12-07"] }],
    coreRevision: 8,
  };
  const sql = async (parts, ...values) => {
    queries++;
    if (parts.join("").includes("jsonb_object_agg")) {
      assert(!parts.join("").includes("data->'habits'"));
      return [{ data: { subscriptions: [], trackerRevision: 3, manualTrackerRecords: null } }];
    }
    assert(parts.join("").includes("CASE WHEN"));
    assert.equal(values.at(-1), "owner@example.test");
    knownSeen = values[0];
    if (offline) throw Error("private DB details");
    if (empty) return [];
    return [
      {
        version,
        unchanged: values[0] === version,
        data: values[0] === version ? null : structuredClone(data),
      },
    ];
  };
  try {
    const db = loader({
      "@neondatabase/serverless": { neon: () => sql },
      "@/lib/recycleBinStore": {},
      "@/lib/workspaceBackups": {},
    })("lib/db.ts");
    const trackers = await db.getTrackersForSync("owner@example.test");
    assert.deepEqual(trackers, {
      subscriptions: [],
      trackerRevision: 3,
      manualTrackerRecords: null,
    });
    queries = 0;
    const full = await db.getWorkspaceForSync("OWNER@example.test");
    assert.deepEqual(full.data, data);
    assert(full.etag);
    assert.equal(full.unchanged, false);
    const same = await db.getWorkspaceForSync("owner@example.test", full.etag);
    assert.equal(same.unchanged, true);
    assert.equal(same.data, null);
    assert.equal(knownSeen, version);
    assert.equal(queries, 2, "One SELECT per check, no CREATE or full read on unchanged checks");
    version = "2026-12-07 10:01:00+00";
    const changed = await db.getWorkspaceForSync("owner@example.test", full.etag);
    assert.equal(changed.unchanged, false);
    assert.deepEqual(changed.data, data);
    assert.notEqual(changed.etag, full.etag);
    const wrong = full.etag.replace(/rw-[a-f0-9]{16}-/, "rw-0000000000000000-");
    await db.getWorkspaceForSync("owner@example.test", wrong);
    assert.equal(knownSeen, "", "Another account’s token cannot yield 304");
    empty = true;
    assert.deepEqual(await db.getWorkspaceForSync("owner@example.test"), {
      data: null,
      unchanged: false,
    });
    empty = false;
    offline = true;
    await assert.rejects(db.getWorkspaceForSync("owner@example.test"), /temporarily unavailable/);
    let email = "owner@example.test",
      reads = 0,
      unchanged = false;
    class NextResponse extends Response {
      static json(body, options) {
        return Response.json(body, options);
      }
    }
    const route = loader({
      "next/server": { NextResponse },
      "@/lib/auth": { auth: async () => ({ user: { email } }) },
      "@/lib/db": {
        getDatabaseStatus: () => ({ configured: true }),
        getWorkspaceForSync: async (account, token) => {
          reads++;
          assert.equal(account, email);
          if (unchanged) assert.equal(token, full.etag);
          return { data, unchanged, etag: full.etag };
        },
      },
    })("app/api/user-data/route.ts");
    let response = await route.GET(new Request("http://localhost/api/user-data"));
    assert.equal(response.status, 200);
    assert.match(
      response.headers.get("Server-Timing"),
      /auth;dur=[\d.]+, database;dur=[\d.]+, total;dur=[\d.]+/,
    );
    assert.equal(response.headers.get("ETag"), full.etag);
    assert.deepEqual((await response.json()).data, data);
    unchanged = true;
    response = await route.GET(
      new Request("http://localhost/api/user-data", { headers: { "If-None-Match": full.etag } }),
    );
    assert.equal(response.status, 304);
    assert.match(response.headers.get("Server-Timing"), /database;dur=/);
    assert.equal(await response.text(), "");
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    email = null;
    response = await route.GET(new Request("http://localhost/api/user-data"));
    assert.equal(response.status, 401);
    assert.equal(reads, 2);
    console.log(
      "Passed: account-bound conditional reads, one lightweight SELECT per unchanged check, changed-data delivery, missing records, outage preservation and authenticated 304 responses.",
    );
  } finally {
    if (prior === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prior;
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
