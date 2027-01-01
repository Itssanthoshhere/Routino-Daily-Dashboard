const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
const cache = {};
function load(file) {
  if (cache[file]) return cache[file].exports;
  const loadedModule = { exports: {} };
  cache[file] = loadedModule;
  new Function(
    "require",
    "module",
    "exports",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
  )(
    (name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
    loadedModule,
    loadedModule.exports,
  );
  return loadedModule.exports;
}
const { parsePortableBackup } = load("lib/portableBackup.ts");
const source = {
  version: "1.0.0",
  appName: "Routino",
  exportedAt: "2027-01-01T12:00:00.000Z",
  data: { focusMinutes: 30, soundEnabled: true, providerCredentials: "ignored" },
};
const untouched = JSON.stringify(source);
const result = parsePortableBackup(JSON.stringify(source));
assert.deepEqual(result, {
  data: { focusMinutes: 30, soundEnabled: true },
  appName: "Routino",
  exportedAt: source.exportedAt,
});
assert.equal(JSON.stringify(source), untouched);
assert.throws(() => parsePortableBackup("not json"));
assert.throws(() => parsePortableBackup("{}"), /Routino workspace JSON/);
assert.throws(() => parsePortableBackup('{"data":{"unrelated":true}}'), /No supported/);
assert.throws(() => parsePortableBackup('{"data":{"focusMinutes":1441}}'), /Invalid focusMinutes/);
assert.throws(() => parsePortableBackup('{"data":{"airtel":{}}}'), /Invalid Airtel records/);
const { buildRestorePreview } = load("lib/restorePreview.ts");
const preview = buildRestorePreview(
  { focusMinutes: 25, soundEnabled: false },
  { focusMinutes: 25, soundEnabled: false, ...result.data },
);
assert.equal(preview.counts.change, 2);
assert.equal(preview.counts.add, 0);
console.log(
  "Passed: local backup parsing uses the restore import allowlist and validators; malformed, unsupported and invalid files are rejected; preview does not mutate data.",
);
