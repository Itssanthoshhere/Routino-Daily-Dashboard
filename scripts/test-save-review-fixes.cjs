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
const originalFetch = global.fetch,
  originals = {
    localStorage: Object.getOwnPropertyDescriptor(global, "localStorage"),
    window: Object.getOwnPropertyDescriptor(global, "window"),
  };
(async () => {
  let email = "owner@example.test",
    patch,
    writeCount = 0;
  const manual = {
    expenses: [],
    readings: [
      { id: "manual-1", meterReading: 100, takenAt: "2026-11-21T00:00:00Z", billingCycle: "Nov" },
    ],
  };
  const load = loader({
    "next/server": {
      NextResponse: { json: (data, init = {}) => ({ data, status: init.status || 200 }) },
    },
    "@/lib/auth": { auth: async () => ({ user: email ? { email } : null }) },
    "@/lib/db": {
      getDatabaseStatus: () => ({ configured: true }),
      getUserWorkspace: async () => ({
        manualTrackerRecords: manual,
        trackerRevision: 4,
        subscriptions: [],
      }),
      getTrackerWorkspaceForSync: async () => ({
        data: { manualTrackerRecords: manual, trackerRevision: 4, subscriptions: [] },
        unchanged: false,
      }),
      saveTrackerWorkspace: async (account, next, revision) => {
        writeCount++;
        patch = next;
        assert.equal(account, email);
        assert.equal(revision, 4);
        return { success: true, data: { trackerRevision: 5 } };
      },
    },
  });
  const route = load("app/api/tracker-workspace/route.ts");
  assert.deepEqual((await route.GET()).data.data.manualTrackerRecords, manual);
  const request = (body) => ({ json: async () => body });
  const body = { revision: 4, expectedAccount: email, patch: { manualTrackerRecords: manual } };
  assert.equal((await route.PATCH(request(body))).status, 200);
  assert.deepEqual(patch, { manualTrackerRecords: manual });
  assert.equal(writeCount, 1);
  assert.equal(
    (await route.PATCH(request({ ...body, expectedAccount: "other@test" }))).status,
    409,
  );
  assert.equal(
    (
      await route.PATCH(
        request({
          ...body,
          patch: {
            manualTrackerRecords: {
              ...manual,
              readings: [{ ...manual.readings[0], meterReading: -1 }],
            },
          },
        }),
      )
    ).status,
    400,
  );
  assert.equal(writeCount, 1);
  email = null;
  assert.equal((await route.PATCH(request(body))).status, 401);
  assert.equal(writeCount, 1);
  // Execute the existing persistence function with mocked providers, never real storage.
  process.env.NODE_ENV = "production";
  process.env.AUTH_SECRET = "test-only-secret-for-isolated-tests";
  delete process.env.DATABASE_URL;
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test";
  const dbLoad = loader({
    "@neondatabase/serverless": {
      neon: () => {
        throw Error("unexpected real SQL");
      },
    },
    "@/lib/recycleBinStore": {},
    "@/lib/workspaceBackups": {},
  });
  const db = dbLoad("lib/db.ts");
  const record = {
    accessToken: "test-access",
    refreshToken: "test-refresh",
    expiresAt: 123,
    email: "outlook@example.test",
    name: "Test",
    connectedAt: "2026-01-01",
  };
  for (const response of [
    { ok: false, json: async () => ({ error: "denied" }) },
    { ok: true, json: async () => ({ error: "denied" }) },
    { ok: true, json: async () => ({ result: null }) },
  ]) {
    global.fetch = async () => response;
    await assert.rejects(() => db.saveOutlookAccount("owner@test", record));
  }
  global.fetch = async (_url, init) => {
    const commands = JSON.parse(init.body);
    assert(commands[2].includes("routino:v1:"));
    assert(!commands[2].includes("test-access"));
    return { ok: true, json: async () => ({ result: "OK" }) };
  };
  await db.saveOutlookAccount("owner@test", record);
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  await assert.rejects(() => db.saveOutlookAccount("owner@test", record), /durable storage/);
  const storage = new Map();
  Object.defineProperty(global, "window", { configurable: true, value: new EventTarget() });
  Object.defineProperty(global, "localStorage", {
    configurable: true,
    value: { getItem: (k) => storage.get(k) || null, setItem: (k, v) => storage.set(k, v) },
  });
  const audit = loader()("lib/timeAudit.ts");
  const categories = [
    { id: "private", name: "My category", keys: ["personal-keyword"], color: "#fff" },
    { id: "gaming", name: "Games", keys: ["game"], color: "#000" },
  ];
  storage.set("routino_time_audit_categories_v2", JSON.stringify(categories));
  storage.set("routino_legacy_cache_owner", "owner@test");
  const combined = audit.loadSavedCategories("owner@test");
  assert.deepEqual(
    combined.find((x) => x.id === "private"),
    categories[0],
  );
  assert(combined.find((x) => x.id === "gaming").keys.includes("game"));
  assert(combined.find((x) => x.id === "study_work").keys.includes("routino"));
  assert(!audit.loadSavedCategories("other@test").some((x) => x.id === "private"));
  audit.saveCategories(categories, "owner@test");
  assert(storage.has("routino_time_audit_categories_v2:account:owner@test"));
  assert(storage.has("routino_time_audit_categories_v2"));
  console.log(
    "Passed: authenticated manual tracker saves, validation/account guards, confirmed Outlook persistence/encryption, failed-write propagation and owner-only legacy category adoption. All providers/storage mocked.",
  );
})()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    global.fetch = originalFetch;
    for (const key of ["localStorage", "window"])
      if (originals[key]) Object.defineProperty(global, key, originals[key]);
      else delete global[key];
  });
