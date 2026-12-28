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
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          jsx: ts.JsxEmit.ReactJSX,
        },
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
const load = loader({ "server-only": {} }),
  { discoverJournalSources, primaryJournalKey, journalYears } = load("lib/journalCatalog.ts");
const catalog = discoverJournalSources(
  `<li id="sheet-button-1"><a>2027 Expense Journal</a></li><li id="sheet-button-2"><a>2027 Summary</a></li><li id="sheet-button-3"><a>2028 Fam Pay Expense Journal</a></li><li id="sheet-button-4"><a>2028 Fam Pay Summary </a></li><li id="sheet-button-5"><a>Unrelated 2029</a></li>`,
);
assert.deepEqual(
  catalog.map((x) => x.key),
  ["2028-fampay", "2027"],
);
assert.equal(catalog[0].summary, "2028 Fam Pay Summary ");
assert.equal(
  discoverJournalSources(`items.push({name: '2032 Expense Journal',pageUrl:'x'});`)[0].year,
  2032,
);
assert.deepEqual(discoverJournalSources("<html>Sign in</html>"), []);
const journal = (year) => ({
  key: String(year),
  year,
  title: `${year} Journal`,
  totalSpent: 10,
  totalIncome: 0,
  expenses: [
    {
      id: `sheet-${year}`,
      year,
      item: "Source",
      amount: 10,
      dateStr: `${year}-01-01`,
      category: "Food",
    },
  ],
  journalSync: "fresh",
});
const journals = { 2026: journal(2026), 2027: journal(2027) };
assert.equal(primaryJournalKey(journals, 2026), "2026");
assert.equal(primaryJournalKey(journals, 2027), "2027");
assert.equal(primaryJournalKey(journals, 2029), "2027");
assert.deepEqual(journalYears(journals), [2026, 2027]);
const { withManualTrackers, isManualTrackerRecords } = load("lib/manualTrackers.ts"),
  seed = load("lib/trackersSeed.ts").SEED_TRACKERS_DATA;
const records = {
  expenses: [
    {
      id: "manual-exp",
      journalKey: "2027",
      year: 2027,
      month: 1,
      day: 1,
      item: "Lunch",
      amount: 50,
      dateStr: "2027-01-01",
      category: "Food",
      notes: "",
      balance: null,
    },
  ],
  readings: [
    {
      id: "manual-read",
      takenAt: "2027-01-01T10:00:00Z",
      meterReading: 100,
      previousReading: 90,
      unitRate: 12,
      billingCycle: "Jan",
    },
  ],
};
assert(isManualTrackerRecords(records));
assert(!isManualTrackerRecords({ ...records, expenses: [{ ...records.expenses[0], amount: -1 }] }));
assert(
  !isManualTrackerRecords({ ...records, readings: [records.readings[0], records.readings[0]] }),
);
const source = {
  ...seed,
  isLive: true,
  syncAccount: "owner@test",
  spreadsheetId: "test",
  journals,
};
const before = JSON.stringify(source);
const composed = withManualTrackers(source, records);
assert.equal(composed.journals["2027"].totalSpent, 60);
assert.equal(composed.journals["2027"].expenses.length, 2);
assert.equal(composed.ebMeta.latestReading, 100);
assert.equal(composed.ebReadings[0].unitsUsed, 10);
assert.equal(composed.ebReadings[0].cost, 120);
assert.equal(JSON.stringify(source), before);
assert.equal(withManualTrackers(composed, records).journals["2027"].expenses.length, 2);
const merge = load("lib/trackerSyncState.ts").mergeTrackerSync;
const retained = merge(source, { ...source, journals: { 2026: journal(2026) } });
assert.equal(retained.journals["2027"].journalSync, "stale");
assert.equal(
  merge(source, { ...source, syncAccount: "other", journals: {} }).journals["2027"],
  undefined,
);
const budgetUsage = load("lib/journalBudget.ts").journalBudgetUsage;
const withSummary = {
  ...composed.journals["2027"],
  sheetSummary: {
    sheetName: "2027 Summary",
    totalSpent: 10,
    months: [{ month: 1, amount: 10 }],
    categoryTotals: [],
  },
};
assert.equal(budgetUsage(withSummary, 1, 100).spent, 60);
assert.equal(budgetUsage(withSummary, 1, 100).source, "Summary sheet + manual records");
const classify = load("lib/email-classifier.ts").classifyEmail;
for (const subject of [
  "riverbank walk",
  "Application performance report",
  "bankroll",
  "reapplication performance",
  "revival",
  "flaws",
])
  assert.equal(classify({ subject }), null, subject);
for (const [subject, variant] of [
  ["Bank statement", "finance"],
  ["Your job application", "career"],
  ["Application received", "career"],
  ["Internship interview", "career"],
  ["AWS service alert", "infra"],
  ["Security verification code", "security"],
])
  assert.equal(classify({ subject }).variant, variant, subject);
const { eventOverlapsLocalDay, findScheduleConflicts } = load("lib/meeting.ts");
process.env.TZ = "Asia/Kolkata";
const a = {
    id: "a",
    start: { dateTime: "2026-11-20T23:30:00+05:30" },
    end: { dateTime: "2026-11-21T02:00:00+05:30" },
  },
  b = {
    id: "b",
    start: { dateTime: "2026-11-20T19:00:00Z" },
    end: { dateTime: "2026-11-20T19:30:00Z" },
  };
assert(eventOverlapsLocalDay(a, "2026-11-21"));
assert(eventOverlapsLocalDay(b, "2026-11-21"));
assert.equal(
  findScheduleConflicts(
    [a, b].filter((x) => eventOverlapsLocalDay(x, "2026-11-21")),
    "2026-11-21",
  ).length,
  1,
);
assert(
  !eventOverlapsLocalDay({ ...a, end: { dateTime: "2026-11-21T00:00:00+05:30" } }, "2026-11-21"),
);
(async () => {
  const originalFetch = global.fetch;
  process.env.TRACKERS_SPREADSHEET_ID = "sheet-test";
  try {
    global.fetch = async (url) => {
      const u = new URL(url);
      if (u.pathname.endsWith("/htmlview"))
        return {
          ok: true,
          text: async () =>
            `<li id="sheet-button-1"><a>2027 Expense Journal</a></li><li id="sheet-button-2"><a>2027 Summary</a></li>`,
        };
      const name = u.searchParams.get("sheet");
      const vals =
        name === "2027 Expense Journal"
          ? [[2027, "Lunch", 50, null, null, 1, 1, "2027-01-01", "Food", "", 100]]
          : name === "2027 Summary"
            ? [
                ["Category", "Item", 1, "Grand Total"],
                ["Grand Total", null, 50, 50],
              ]
            : [];
      return {
        ok: true,
        text: async () =>
          `callback(${JSON.stringify({ table: { cols: [], rows: vals.map((row) => ({ c: row.map((v) => ({ v })) })) } })})`,
      };
    };
    const sync = loader({ "server-only": {} })("lib/trackersSync.ts").syncSpreadsheetTrackers;
    const result = await sync();
    assert(result.isLive);
    assert.equal(result.journals["2027"].expenses[0].year, 2027);
    assert.equal(result.journals["2027"].sheetSummary.totalSpent, 50);
    assert.equal(result.journals["2026"].expenses.length, 0);
  } finally {
    global.fetch = originalFetch;
  }
  console.log(
    "Passed: future tab discovery, dynamic years, stale-source retention/isolation, immutable manual-record overlays, validation/idempotency, contextual email matching, and UTC/overnight UI filtering. Sheet responses mocked; no account writes.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
