const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
const m = { exports: {} };
new Function(
  "require",
  "module",
  "exports",
  ts.transpileModule(fs.readFileSync("lib/journalMonth.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText,
)(require, m, m.exports);
const { journalMonth } = m.exports;
assert.equal(journalMonth({ month: 1, dateStr: "2026" }), 1);
assert.equal(journalMonth({ month: 12, dateStr: "2026" }), 12);
assert.equal(journalMonth({ dateStr: "2026" }), null);
assert.equal(journalMonth({ month: 0, dateStr: "2026" }), null);
assert.equal(journalMonth({ month: 13, dateStr: "2026" }), null);
assert.equal(journalMonth({ dateStr: "2024-02-29" }), 2);
assert.equal(journalMonth({ dateStr: "31-Dec-2023" }), 12);
assert.equal(journalMonth({ dateStr: "1 January 2026" }), 1);
assert.equal(journalMonth({ dateStr: "01/02/2026" }), null);
assert.equal(journalMonth({ dateStr: "not a date" }), null);
const row = { month: 7, dateStr: "2026-08-01" };
assert.equal(journalMonth(row), 7);
assert.deepEqual(row, { month: 7, dateStr: "2026-08-01" });
console.log(
  "Passed: explicit journal months, date fallbacks, year-only/ambiguous-date exclusions, month boundaries and source immutability.",
);
