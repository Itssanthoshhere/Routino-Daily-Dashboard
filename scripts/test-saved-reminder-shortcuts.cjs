const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
function loader() {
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
      (name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
      m,
      m.exports,
    );
    return m.exports;
  };
}
const { savedReminderShortcut: next } = loader()("lib/savedReminderShortcuts.ts");
assert.equal(next("2026-12-31", "tomorrow"), "2027-01-01");
assert.equal(next("2028-02-28", "tomorrow"), "2028-02-29");
assert.equal(next("2026-12-04", "weekend"), "2026-12-05");
assert.equal(next("2026-12-05", "weekend"), "2026-12-06");
assert.equal(next("2026-12-06", "weekend"), "2026-12-12");
assert.equal(next("2026-03-07", "tomorrow"), "2026-03-08");
assert.throws(() => next("2026-02-30", "tomorrow"));
console.log(
  "Passed: local-day reminder shortcuts across weekends, leap days, year boundaries and DST dates.",
);
