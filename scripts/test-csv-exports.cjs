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
const { journalExpensesCsv } = load("lib/journalCsv.ts"),
  { csvTextCell } = load("lib/csv.ts"),
  { paymentCsv } = load("lib/paymentCsv.ts");
const rows = [
  {
    id: "one",
    dateStr: "2026-12-02",
    item: 'Example #tag, "quoted" தமிழ்',
    category: "=1+1",
    amount: 12,
    income: 0,
    balance: 100,
    notes: "First line\nSecond line",
  },
  {
    id: "two",
    dateStr: "2026-12-03",
    item: "+SUM(1,2)",
    category: "General",
    amount: -2,
    income: 5,
    balance: 103,
    notes: "Last row after #tag",
  },
];
const before = JSON.stringify(rows),
  csv = journalExpensesCsv(rows);
assert(csv.startsWith("\uFEFFDate,Item Description,"));
assert(csv.includes('Example #tag, ""quoted"" தமிழ்'));
assert(csv.includes("Last row after #tag"));
assert(csv.includes('"\'=1+1"'));
assert(csv.includes('"\'+SUM(1,2)"'));
assert(csv.includes(",-2,5,103,"));
assert(csv.includes('"First line\nSecond line"'));
assert(csv.endsWith("\r\n"));
assert.equal(JSON.stringify(rows), before);
for (const prefix of ["=", "+", "-", "@", "\t", "\r", "  ="])
  assert(csvTextCell(prefix + "example").startsWith("\"'"));
assert.equal(csvTextCell("ordinary #tag"), '"ordinary #tag"');
assert.equal(csvTextCell('a,"b"'), '"a,""b"""');
const payments = paymentCsv([
  { date: "2026-12-02", name: "=SUM(1,2)", amount: 12, currency: "INR" },
]);
assert(payments.includes('"\'=SUM(1,2)"'));
assert(payments.includes('"12.00"'));
console.log(
  "Passed: complete journal text/hashtags, Unicode, quotes/newlines, formula neutralisation, numeric values, immutable rows and payment CSV compatibility.",
);
