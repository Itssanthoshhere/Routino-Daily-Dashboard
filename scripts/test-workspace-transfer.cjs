const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript"),
  crypto = require("node:crypto");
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
  const old = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "postgres://synthetic.invalid/db";
  const pick = (data, fields) =>
    Object.fromEntries(Object.entries(data).filter(([key]) => fields.includes(key)));
  const trackerFields = [
    "subscriptions",
    "airtel",
    "subscriptionJournalImported",
    "manualTrackerRecords",
    "assetRecords",
    "assetDocuments",
    "trackerRevision",
  ];
  let stored = {
    coreRevision: 4,
    trackerRevision: 2,
    updatedAt: "fixture",
    tasks: [],
    notes: [{ id: "note", content: "private note" }],
    habits: [],
    workspacePreferences: [
      {
        id: "time-audit",
        categories: [{ id: "other", name: "Other", color: "#123456", keys: [] }],
      },
    ],
    subscriptions: [],
    manualTrackerRecords: { largeHistory: "x".repeat(2_000_000) },
    assetDocuments: { opaque: "preserve" },
    futureField: { keep: true },
  };
  let version = "2026-12-09 12:00:00+00",
    reads = [],
    backup = 0,
    missing = false;
  const sql = async (parts, ...values) => {
    const text = parts.join("");
    if (text.includes("CREATE TABLE") || text.includes("INSERT INTO")) return [];
    if (text.includes("WITH tracker AS")) {
      assert(text.includes("CASE WHEN"));
      if (missing) return [];
      const data = pick(stored, trackerFields),
        hash = crypto.createHash("md5").update(JSON.stringify(data)).digest("hex");
      assert.equal(values[0], "owner@example.test");
      const same = values[1] === hash;
      reads.push({ kind: "trackers", bytes: same ? 0 : JSON.stringify(data).length });
      return [{ data: same ? null : data, version: hash, unchanged: same }];
    }
    if (text.includes("WITH core AS")) {
      if (missing) return [];
      const data = pick(stored, values[0]),
        hash = crypto
          .createHash("sha256")
          .update(
            JSON.stringify(
              Object.fromEntries(Object.entries(data).filter(([key]) => key !== "updatedAt")),
            ),
          )
          .digest("hex"),
        same = values[2] === hash;
      assert.equal(values[1], "owner@example.test");
      reads.push({ kind: "core", bytes: same ? 0 : JSON.stringify(data).length });
      return [
        { data: same ? null : data, version: hash, unchanged: same, updatedAt: data.updatedAt },
      ];
    }
    if (text.includes("SELECT updated_at::text")) {
      if (missing) return [];
      const core = text.includes("jsonb_object_agg"),
        same = values[0] === version;
      const data = core ? pick(stored, values[2]) : structuredClone(stored);
      assert.equal(values.at(-1), "owner@example.test");
      reads.push({ kind: core ? "core" : "full", bytes: same ? 0 : JSON.stringify(data).length });
      return [{ data: same ? null : data, version, unchanged: same }];
    }
    if (text.includes("SELECT")) {
      if (missing) return [];
      if (text.includes("jsonb_object_agg")) {
        assert(Array.isArray(values[0]));
        assert.equal(values[1], "owner@example.test");
        const data = pick(stored, values[0]);
        reads.push({ kind: "projected", fields: values[0], bytes: JSON.stringify(data).length });
        return [{ data }];
      }
      return [{ data: structuredClone(stored) }];
    }
    if (text.includes("UPDATE")) {
      const payload = JSON.parse(values[0]);
      if (text.includes("trackerRevision")) {
        assert(text.includes("RETURNING jsonb_build_object('trackerRevision'"));
        if (values.at(-1) !== stored.trackerRevision) return [];
        stored = { ...stored, ...payload };
        return [{ data: { trackerRevision: stored.trackerRevision, updatedAt: stored.updatedAt } }];
      }
      if (values.at(-1) !== stored.coreRevision) return [];
      stored = { ...stored, ...payload, coreRevision: values[1] };
      return [{ email: "owner@example.test" }];
    }
    throw Error("Unexpected SQL");
  };
  try {
    const load = loader({
      "@neondatabase/serverless": { neon: () => sql },
      "@/lib/recycleBinStore": { ensureRecycleBin: async () => {} },
      "@/lib/workspaceBackups": {
        backupWorkspace: async () => {
          backup++;
        },
      },
    });
    const db = load("lib/db.ts"),
      projection = load("lib/workspaceProjection.ts");
    assert.deepEqual(
      projection.workspaceSaveReadFields({
        workspacePreferences: [],
        expectedAccount: "x",
        expectedCoreRevision: 4,
      }),
      ["coreRevision", "trackerRevision", "workspacePreferences"],
    );
    for (const field of ["tasks", "notes", "habits", "customEvents", "quickLinks"])
      assert(projection.workspaceSaveReadFields({ [field]: [] }).includes(field));
    const narrow = await db.getUserWorkspace("OWNER@example.test", [
      "coreRevision",
      "workspacePreferences",
    ]);
    assert.deepEqual(Object.keys(narrow), ["coreRevision", "workspacePreferences"]);
    assert(reads.at(-1).bytes < 500);
    const full = await db.getWorkspaceForSync("owner@example.test"),
      core = await db.getWorkspaceForSync("owner@example.test", null, "core");
    assert(core.data.notes);
    assert(core.data.workspacePreferences);
    assert(!("manualTrackerRecords" in core.data));
    assert(!("assetDocuments" in core.data));
    assert(JSON.stringify(full.data).length > 2_000_000);
    assert(JSON.stringify(core.data).length < 500);
    assert.equal(
      (await db.getWorkspaceForSync("owner@example.test", core.etag, "core")).unchanged,
      true,
    );
    assert.equal(reads.at(-1).bytes, 0);
    assert.equal(
      (await db.getWorkspaceForSync("owner@example.test", full.etag, "core")).unchanged,
      false,
      "Full ETag cannot suppress a core read",
    );
    assert.equal(
      (await db.getWorkspaceForSync("owner@example.test", core.etag)).unchanged,
      false,
      "Core ETag cannot suppress full export",
    );
    const tracker = await db.getTrackerWorkspaceForSync("owner@example.test");
    const same = await db.getTrackerWorkspaceForSync("owner@example.test", tracker.etag);
    assert.equal(same.unchanged, true);
    assert.equal(same.data, null);
    assert.equal(reads.at(-1).bytes, 0);
    stored.coreRevision++;
    stored.notes.push({ id: "n2", content: "new" });
    version = "2026-12-09 12:01:00+00";
    assert.equal(
      (await db.getTrackerWorkspaceForSync("owner@example.test", tracker.etag)).unchanged,
      true,
      "Core writes do not retransmit tracker history",
    );
    const otherTag = tracker.etag.replace(/rt-[a-f0-9]{16}-/, "rt-0000000000000000-");
    assert.equal(
      (await db.getTrackerWorkspaceForSync("owner@example.test", otherTag)).unchanged,
      false,
    );
    stored.manualTrackerRecords.extra = "new tracker record";
    assert.equal(
      (await db.getTrackerWorkspaceForSync("owner@example.test", tracker.etag)).unchanged,
      false,
    );
    const untouched = structuredClone(stored),
      save = await db.saveTrackerWorkspace("owner@example.test", { subscriptions: [] }, 2);
    assert(save.success);
    assert.deepEqual(Object.keys(save.data).sort(), ["trackerRevision", "updatedAt"]);
    assert(!save.data.manualTrackerRecords);
    assert.deepEqual(stored.notes, untouched.notes);
    assert.deepEqual(stored.manualTrackerRecords, untouched.manualTrackerRecords);
    assert.equal(
      (await db.saveTrackerWorkspace("owner@example.test", { subscriptions: [] }, 2)).conflict,
      true,
    );
    assert(backup >= 2);
    const patch = await db.getUserWorkspace(
      "owner@example.test",
      projection.workspaceSaveReadFields({ workspacePreferences: [] }),
    );
    const before = structuredClone(stored);
    assert(
      (
        await db.saveUserWorkspace(
          "owner@example.test",
          { ...patch, workspacePreferences: [] },
          ["workspacePreferences"],
          undefined,
          stored.coreRevision,
        )
      ).success,
    );
    assert.deepEqual(stored.notes, before.notes);
    assert.deepEqual(stored.manualTrackerRecords, before.manualTrackerRecords);
    assert.deepEqual(stored.futureField, before.futureField);
    class NextResponse extends Response {
      static json(body, init) {
        return Response.json(body, init);
      }
    }
    let account = "owner@example.test";
    const routeLoad = loader({
      "next/server": { NextResponse },
      "@/lib/auth": { auth: async () => ({ user: { email: account } }) },
      "@/lib/db": db,
    });
    const trackerRoute = routeLoad("app/api/tracker-workspace/route.ts");
    let response = await trackerRoute.GET(new Request("http://localhost/api/tracker-workspace"));
    assert.equal(response.status, 200);
    const trackerTag = response.headers.get("ETag");
    assert(trackerTag);
    assert.equal((await response.json()).email, account);
    response = await trackerRoute.GET(
      new Request("http://localhost/api/tracker-workspace", {
        headers: { "If-None-Match": trackerTag },
      }),
    );
    assert.equal(response.status, 304);
    assert.equal(await response.text(), "");
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    account = null;
    response = await trackerRoute.GET(new Request("http://localhost/api/tracker-workspace"));
    assert.equal(response.status, 401);
    account = "owner@example.test";
    const coreRoute = routeLoad("app/api/user-data/route.ts");
    response = await coreRoute.GET(new Request("http://localhost/api/user-data?scope=core"));
    assert.equal(response.status, 200);
    assert(!("manualTrackerRecords" in (await response.json()).data));
    response = await coreRoute.GET(new Request("http://localhost/api/user-data"));
    assert(
      !("manualTrackerRecords" in (await response.json()).data),
      "Default reads must remain core-only",
    );
    response = await coreRoute.GET(new Request("http://localhost/api/user-data?scope=full"));
    assert("manualTrackerRecords" in (await response.json()).data);
    response = await coreRoute.GET(new Request("http://localhost/api/user-data?scope=habits"));
    assert.deepEqual(
      Object.keys((await response.json()).data).sort(),
      ["coreRevision", "habits"].filter((key) => key in stored).sort(),
    );
    missing = true;
    assert.equal(await db.getUserWorkspace("owner@example.test", ["coreRevision"]), null);
    assert.deepEqual(await db.getTrackerWorkspaceForSync("owner@example.test"), {
      data: null,
      unchanged: false,
    });
    console.log(
      "Passed: projected rule/metadata reads; synthetic 2 MB tracker archive excluded from sub-500-byte core response; full export preserved; scope/account-safe ETags; unchanged tracker polls transfer no payload; tracker changes detected; metadata-only tracker acknowledgments; backup and revision guards; unrelated fields preserved. All database calls mocked.",
    );
  } finally {
    if (old === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = old;
  }
  const envKeys = [
    "DATABASE_URL",
    "NODE_ENV",
    "UPSTASH_REDIS_REST_URL",
    "UPSTASH_REDIS_REST_TOKEN",
    "KV_REST_API_URL",
    "KV_REST_API_TOKEN",
  ];
  const env = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));
  try {
    for (const k of envKeys) delete process.env[k];
    process.env.NODE_ENV = "development";
    let file = {
      coreRevision: 5,
      workspacePreferences: [{ id: "display", textSize: "large" }],
      tasks: [],
      subscriptions: [{ id: "s" }],
      notes: [{ id: "private", content: "opaque" }],
      futureField: "keep",
    };
    const local = loader({
      "fs/promises": {
        mkdir: async () => {},
        readFile: async () => JSON.stringify(file),
        writeFile: async (_, data) => {
          file = JSON.parse(data);
        },
      },
      "@/lib/recycleBinStore": {},
      "@/lib/workspaceBackups": {},
    })("lib/db.ts");
    const projected = await local.getUserWorkspace("owner@example.test", [
      "workspacePreferences",
      "coreRevision",
    ]);
    assert.deepEqual(Object.keys(projected).sort(), ["coreRevision", "workspacePreferences"]);
    const before = structuredClone(file);
    assert(
      (
        await local.saveUserWorkspace(
          "owner@example.test",
          { ...projected, workspacePreferences: [] },
          ["workspacePreferences"],
          undefined,
          5,
        )
      ).success,
    );
    assert.deepEqual(file.notes, before.notes);
    assert.deepEqual(file.subscriptions, before.subscriptions);
    assert.equal(file.futureField, "keep");
    assert.equal(file.coreRevision, 6);
    assert.equal(
      (
        await local.saveUserWorkspace(
          "owner@example.test",
          { workspacePreferences: [] },
          ["workspacePreferences"],
          undefined,
          5,
        )
      ).conflict,
      true,
    );
    console.log(
      "Passed: local fallback projections preserve opaque notes, tracker fields and unknown fields on small saves; stale local revisions rejected.",
    );
  } finally {
    for (const k of envKeys)
      if (env[k] === undefined) delete process.env[k];
      else process.env[k] = env[k];
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
