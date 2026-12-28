const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
const cache = {};
function load(file) {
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
  )((name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)), m, m.exports);
  return m.exports;
}
const { webcrypto } = require("node:crypto");
Object.defineProperty(global, "crypto", { value: webcrypto, configurable: true });
const {
  backupFreshnessKey,
  parseBackupFreshness,
  serializeBackupData,
  backupFingerprint,
  backupFreshness,
  requestWorkspaceExport,
} = load("lib/backupFreshness.ts");
const { estimateWorkspaceExportBytes, formatWorkspaceExportSize } = load("lib/backupFreshness.ts");
assert.equal(
  estimateWorkspaceExportBytes(serializeBackupData({ text: "नमस्ते" }), "Routino"),
  Buffer.byteLength(
    JSON.stringify(
      {
        version: "1.0.0",
        exportedAt: "2000-01-01T00:00:00.000Z",
        appName: "Routino",
        data: { text: "नमस्ते" },
      },
      null,
      2,
    ),
  ),
);
assert.equal(formatWorkspaceExportSize(1024), "1.0 KiB");
(async () => {
  const store = new Map();
  let failWrite = false,
    failClick = false,
    downloads = 0,
    blob;
  global.localStorage = {
    getItem: (key) => store.get(key) || null,
    setItem: (key, value) => {
      if (failWrite) throw Object.assign(new Error("quota"), { name: "QuotaExceededError" });
      store.set(key, value);
    },
  };
  global.window = { dispatchEvent: () => {} };
  global.document = {
    body: { appendChild: () => {} },
    createElement: () => ({
      click: () => {
        if (failClick) throw new Error("download blocked");
        downloads++;
      },
      remove: () => {},
    }),
  };
  global.URL = {
    createObjectURL: (value) => {
      blob = value;
      return "blob:synthetic";
    },
    revokeObjectURL: () => {},
  };
  const data = {
    tasks: [{ id: "example", title: "Private synthetic task" }],
    notes: [],
    focusMinutes: 25,
    soundEnabled: true,
  };
  const before = JSON.stringify(data),
    key = backupFreshnessKey(" Example@TEST.invalid ");
  assert.equal(key, "routino_export_freshness:example@test.invalid");
  assert.notEqual(key, backupFreshnessKey(null));
  assert.deepEqual(parseBackupFreshness(null), { version: 1, reminderDays: 7 });
  for (const raw of [
    "bad",
    "null",
    "{}",
    '{"version":1,"reminderDays":2}',
    '{"version":1,"reminderDays":7,"lastExport":false}',
  ])
    assert.throws(() => parseBackupFreshness(raw));
  const fingerprint = await backupFingerprint(serializeBackupData(data));
  assert.match(fingerprint, /^[a-f0-9]{64}$/);
  assert.equal(
    fingerprint,
    await backupFingerprint(
      serializeBackupData({
        soundEnabled: true,
        focusMinutes: 25,
        notes: [],
        tasks: data.tasks,
        ignored: undefined,
      }),
    ),
  );
  assert.notEqual(
    fingerprint,
    await backupFingerprint(serializeBackupData({ ...data, focusMinutes: 30 })),
  );
  assert.equal(
    await requestWorkspaceExport(data, "Example@TEST.invalid", "Routino", () => true),
    true,
  );
  assert.equal(downloads, 1);
  const recorded = parseBackupFreshness(store.get(key));
  assert.equal(recorded.lastExport.fingerprint, fingerprint);
  assert(!store.get(key).includes("Private synthetic task"));
  const exported = JSON.parse(await blob.text());
  assert.deepEqual(exported.data, data);
  assert.equal(JSON.stringify(data), before);
  const at = Date.parse(recorded.lastExport.requestedAt);
  assert.deepEqual(backupFreshness(recorded, fingerprint, at), {
    changed: false,
    due: false,
    requestedAt: recorded.lastExport.requestedAt,
  });
  assert(backupFreshness(recorded, "different", at).changed);
  assert(backupFreshness(recorded, fingerprint, at + 7 * 86400000).due);
  assert(!backupFreshness({ ...recorded, reminderDays: 0 }, fingerprint, at + 90 * 86400000).due);
  assert.equal(backupFreshness(recorded, fingerprint, at - 1).requestedAt, null);
  const saved = store.get(key);
  failClick = true;
  await assert.rejects(
    () =>
      requestWorkspaceExport(
        { ...data, focusMinutes: 30 },
        "example@test.invalid",
        "Routino",
        () => true,
      ),
    /download blocked/,
  );
  assert.equal(store.get(key), saved);
  failClick = false;
  failWrite = true;
  assert.equal(
    await requestWorkspaceExport(
      { ...data, focusMinutes: 30 },
      "example@test.invalid",
      "Routino",
      () => true,
    ),
    false,
  );
  assert.equal(downloads, 2);
  assert.equal(store.get(key), saved);
  failWrite = false;
  await assert.rejects(
    () => requestWorkspaceExport(data, "example@test.invalid", "Routino", () => false),
    /Account changed/,
  );
  assert.equal(downloads, 2);
  await requestWorkspaceExport(data, "other@test.invalid", "Routino", () => true);
  assert.equal(store.get(key), saved);
  assert(store.has(backupFreshnessKey("other@test.invalid")));
  Object.defineProperty(global, "crypto", {
    value: {
      subtle: {
        digest: async () => {
          throw new Error("unavailable");
        },
      },
    },
    configurable: true,
  });
  assert.equal(
    await requestWorkspaceExport(data, "example@test.invalid", "Routino", () => true),
    false,
  );
  assert.equal(downloads, 4);
  assert.equal(store.get(key), saved);
  console.log(
    "Passed: account-local metadata, canonical SHA-256 comparison, due/off/future states, unchanged export payloads, no stored plaintext, failed download/storage/hash handling and account-switch protection.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
