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
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
  )((name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)), m, m.exports);
  return m.exports;
}
const { habitTrendRows, habitTrendsCsv } = load("lib/habitTrends.ts");
const habit = {
  id: "a",
  name: "=Formula",
  completedDates: ["2026-12-02", "2026-12-02", "2026-12-04"],
  target: { frequency: "weekdays", count: 1, days: [3] },
  pauses: [{ start: "2026-12-02", end: "2026-12-02" }],
};
const before = JSON.stringify(habit);
const rows = habitTrendRows(
  [habit, { ...habit, id: "counter", trackingMode: "days-since" }],
  30,
  "2026-12-03",
);
assert.equal(rows.length, 30);
assert.equal(rows.filter((r) => r.completed).length, 1);
assert.equal(rows.find((r) => r.day === "2026-12-02").active, false);
assert.equal(JSON.stringify(habit), before);
assert(habitTrendsCsv(rows).includes("'=Formula"));
assert.equal(habitTrendRows([habit], 90, "2026-03-02")[0].day, "2025-12-03");
const { journalCategoryTotals } = load("lib/journalComparison.ts");
const journal = {
  expenses: [
    { category: "Food", month: 12, amount: 5, income: 50 },
    { category: "Food", month: 12, amount: 2 },
    { category: "Food", month: 11, amount: 90 },
    { category: "Other", amount: 10 },
    { category: "Invalid", month: 12, amount: NaN },
  ],
  sheetSummary: { totalSpent: 999 },
};
assert.equal(journalCategoryTotals(journal, 12).get("Food"), 7);
assert.equal(journalCategoryTotals(journal, 12).size, 1);
assert.equal(journalCategoryTotals({ ...journal, journalSync: "unavailable" }, 12), null);
const { validTaskTemplates } = load("lib/taskTemplates.ts");
const template = {
  id: "a",
  name: "Name",
  title: "Title",
  category: "work",
  priority: false,
  steps: [],
};
assert(validTaskTemplates([template]));
assert(validTaskTemplates([{ ...template, estimatedMinutes: 360 }]));
for (const value of [0, -1, 361, 1.5, "30", null])
  assert(!validTaskTemplates([{ ...template, estimatedMinutes: value }]));
console.log(
  "Passed long-term trends/date boundaries/CSV, ledger comparisons, and backward-compatible effort-template validation",
);
