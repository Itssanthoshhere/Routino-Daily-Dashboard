const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
const cache = {};
function load(file) {
  if (cache[file]) return cache[file].exports;
  const module = { exports: {} };
  cache[file] = module;
  new Function(
    "require",
    "module",
    "exports",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
  )(
    (name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
    module,
    module.exports,
  );
  return module.exports;
}
const { emptySearchFilters: f, matchesSearchFilters: m } = load("lib/searchFilters.ts");
const { searchWorkspace: s } = load("lib/workspaceSearch.ts");
const row = {
  kind: "task",
  date: "2026-11-19",
  tags: ["Finance"],
  status: "open",
  attachment: true,
};
assert(
  m(row, { ...f, from: row.date, to: row.date, tag: "finance", status: "OPEN", attachment: "yes" }),
);
assert(!m(row, { ...f, kind: "note" }));
assert(!m({ ...row, date: undefined }, { ...f, from: "2026-01-01" }));
assert(!m(row, { ...f, attachment: "no" }));
const notes = [
  { id: "n", title: "Invoice", content: "private", updatedAt: Date.now(), isEncrypted: true },
];
assert.deepEqual(s("", notes, [], [], { ...f, kind: "note" }), []);
assert.deepEqual(s("private", notes, [], []), []);
assert.equal(notes[0].content, "private");
console.log(
  "Passed: conjunctive filters, inclusive dates, undated exclusion, case-insensitive tags/status, attachments and encrypted-note exclusion.",
);

assert(m({ kind: "expense", amount: 500 }, { ...f, minAmount: "500", maxAmount: "2000" }));
assert(m({ kind: "expense", amount: 2000 }, { ...f, minAmount: "500", maxAmount: "2000" }));
assert(!m({ kind: "expense", amount: 499 }, { ...f, minAmount: "500" }));
assert(!m({ kind: "note" }, { ...f, minAmount: "0" }));
for (const range of [
  { minAmount: "NaN" },
  { maxAmount: "-1" },
  { minAmount: "200", maxAmount: "100" },
])
  assert(!m({ kind: "expense", amount: 150 }, { ...f, ...range }));
console.log(
  "Passed: inclusive expense ranges, invalid bounds and exclusion of other record types.",
);

const { validSavedSearchPreference } = load("lib/savedSearches.ts");
const saved = {
  id: "saved-searches",
  entries: [
    {
      id: "one",
      name: "Travel",
      query: "train",
      filters: { ...f, kind: "expense", minAmount: "500" },
    },
  ],
};
assert(validSavedSearchPreference(saved));
assert(
  !validSavedSearchPreference({
    ...saved,
    entries: [...saved.entries, { ...saved.entries[0], id: "two", name: "TRAVEL" }],
  }),
);
assert(
  !validSavedSearchPreference({
    ...saved,
    entries: [{ ...saved.entries[0], filters: { ...f, from: "bad" } }],
  }),
);
assert(!validSavedSearchPreference({ ...saved, entries: Array(21).fill(saved.entries[0]) }));
console.log(
  "Passed: opt-in search preference validation, duplicate names, invalid dates and limits.",
);

const { matchingExpenseTotals } = load("lib/workspaceSearch.ts");
const results = Array.from({ length: 35 }, (_, i) => ({
  id: String(i),
  kind: "expense",
  title: "Example",
  detail: "",
  amount: 0.1,
}));
assert.deepEqual(
  matchingExpenseTotals([
    ...results,
    { id: "s", kind: "subscription", amount: 100 },
    { id: "bad", kind: "expense", amount: NaN },
  ]),
  { count: 36, total: 3.5, missingAmounts: 1 },
);
assert.deepEqual(matchingExpenseTotals([]), { count: 0, total: 0, missingAmounts: 0 });
console.log(
  "Passed: complete expense match totals, decimal rounding, other-kind exclusion and unavailable amounts.",
);

const { resolveSearchDates: r } = load("lib/searchFilters.ts");
assert.deepEqual(
  [
    r({ ...f, datePreset: "last-month" }, new Date(2027, 0, 15)).from,
    r({ ...f, datePreset: "last-month" }, new Date(2027, 0, 15)).to,
  ],
  ["2026-12-01", "2026-12-31"],
);
assert.equal(r({ ...f, datePreset: "last-month" }, new Date(2028, 2, 1)).to, "2028-02-29");
assert.equal(r({ ...f, datePreset: "this-month" }, new Date(2026, 11, 31)).to, "2026-12-31");
assert.equal(r({ ...f, datePreset: "this-year" }, new Date(2027, 0, 1)).from, "2027-01-01");
const fixed = { ...f, from: "2020-01-01", to: "2020-01-02" };
assert.deepEqual(r(fixed, new Date(2027, 0, 1)), fixed);
const relative = { ...f, datePreset: "this-month" };
assert.equal(r(relative, new Date(2026, 10, 1)).from, "2026-11-01");
assert.equal(r(relative, new Date(2026, 11, 1)).from, "2026-12-01");
assert.equal(relative.from, "");
assert(
  validSavedSearchPreference({ ...saved, entries: [{ ...saved.entries[0], filters: relative }] }),
);
assert(
  !validSavedSearchPreference({
    ...saved,
    entries: [{ ...saved.entries[0], filters: { ...f, datePreset: "unknown" } }],
  }),
);
assert(!m({ kind: "expense" }, { ...f, datePreset: "this-month" }));
console.log(
  "Passed: relative month/year ranges, January rollover, leap years, fixed-date compatibility, dynamic resolution and preset validation.",
);

const { expenseSearchCsv } = load("lib/expenseSearchCsv.ts");
const noteText = "=SUM(A1:A2)\n" + 'Full notes, "quoted" ₹ '.repeat(50);
const sourceRow = {
  id: "shared",
  year: 2025,
  dateStr: "03/02/2025",
  item: "@Example",
  category: "+Travel",
  amount: 0,
  income: 42,
  notes: noteText,
};
const exportJournals = {
  2025: { title: "2025 Journal", expenses: [sourceRow] },
  2026: {
    title: "2026 Journal",
    expenses: [{ ...sourceRow, year: 2026, amount: -5, notes: "Another year" }],
  },
};
const exportMatches = [
  { kind: "expense", journalKey: "2025", expenseId: "shared" },
  { kind: "expense", journalKey: "2026", expenseId: "shared" },
  { kind: "note", title: "secret unrelated text" },
];
const snapshot = JSON.stringify(exportJournals);
const csv = expenseSearchCsv(exportMatches, exportJournals);
assert(csv.startsWith("\uFEFF"));
assert(csv.includes('"2025 Journal"'));
assert(csv.includes('"2026 Journal"'));
assert(csv.includes('"03/02/2025"'));
assert(csv.includes('"\'@Example"'));
assert(csv.includes('"\'+Travel"'));
assert(csv.includes("\"'=" + noteText.slice(1).replace(/"/g, '""') + '"'));
assert(csv.includes(",0,42,"));
assert(csv.includes(",-5,42,"));
assert(!csv.includes("secret unrelated text"));
assert.equal(JSON.stringify(exportJournals), snapshot);
assert.throws(
  () =>
    expenseSearchCsv(
      [{ kind: "expense", journalKey: "missing", expenseId: "shared" }],
      exportJournals,
    ),
  /Search again/,
);
assert(
  !expenseSearchCsv([{ kind: "expense", journalKey: "2025", expenseId: "shared" }], {
    2025: { title: "Example", expenses: [{ ...sourceRow, amount: NaN, income: Infinity }] },
  }).includes("NaN"),
);
console.log(
  "Passed: cross-journal CSV source identity, full multiline Unicode text, formula protection, separate numeric amounts, invalid-number blanks, unrelated-record exclusion and source preservation.",
);
