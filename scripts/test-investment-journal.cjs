const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
const m = { exports: {} };
new Function(
  "require",
  "module",
  "exports",
  ts.transpileModule(fs.readFileSync("lib/investmentJournal.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText,
)(require, m, m.exports);
const { parseInvestmentJournal } = m.exports;
const row = (...values) => ({ c: values.map((v) => (v === null ? null : { v })) });
const rows = [
  row("For Pre-School"),
  row("Yearly Expense: ₹100"),
  row("Total for 1 Year: ₹100 × 1 = ₹100"),
  row("2010-2011", "LKG", 100, 100),
  row("For Primary School"),
  row("2011-2012", "1st Grade", 50, 200, 200),
  row("One-Time Deposit: ₹20"),
  row("Alumni Contribution: ₹5"),
  row("2020-2021", "1st year", 1000, null, 700, 100, 20, 820, 820),
  row("2021-2022", "2nd Year", 1000, 0, 1000, 100, 20, 1120, 1940),
  row("Updated Overall Summary"),
  row("Pre-School", 100),
  row("Primary (1st to 8th)", 200),
  row("University (1st to 4th Year)", 2000),
  row("Grand Total (School + University)", 2300),
];
const before = JSON.stringify(rows),
  p = parseInvestmentJournal(rows);
assert.deepEqual(p.calculations[0], {
  title: "For Pre-School",
  lines: ["Yearly Expense: ₹100", "Total for 1 Year: ₹100 × 1 = ₹100"],
});
assert.equal(p.schoolYears.length, 2);
assert.equal(p.universityYears.length, 2);
assert.equal(p.scholarshipEarned, 300);
assert.equal(p.schoolTotal, 300);
assert.equal(p.universityTotal, 2000);
assert.equal(p.grandTotal, 2300);
assert.equal(p.detailedUniversityTotal, 1965);
assert.equal(p.depositFee, 20);
assert.equal(p.alumniFee, 5);
assert(p.issues.some((s) => s.includes("differs")));
assert(p.issues.some((s) => s.includes("derived")));
assert.equal(JSON.stringify(rows), before);
assert.equal(parseInvestmentJournal(undefined).sourceStatus, "unavailable");
assert.equal(parseInvestmentJournal([]).levels.length, 0);
assert.equal(parseInvestmentJournal([]).grandTotal, 0);
const source = fs.readFileSync("components/views/TrackersView.tsx", "utf8");
assert(!source.includes("Family & Supporter Contributions"));
assert(!source.includes("|| 2276000"));
console.log(
  "Passed: real journal rows, summary/detail separation, school years, derived scholarship, missing-source notes, immutable inputs and removed supporter section.",
);
