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
const { routineCompletions, morningPriorityReview } = load("lib/routineReview.ts");
const now = new Date(2026, 11, 4, 18),
  at = new Date(2026, 11, 4, 8).getTime(),
  task = {
    id: "today",
    title: "Build example project",
    checked: true,
    activity: [{ action: "Completed", at }],
  };
const tasks = [
  task,
  {
    ...task,
    id: "old",
    activity: [{ action: "Completed", at: new Date(2026, 11, 3, 8).getTime() }],
  },
  { ...task, id: "undated", activity: [] },
  { ...task, id: "skipped", skipped: true },
  { ...task, id: "reopened", checked: false },
  { ...task, id: "future", activity: [{ action: "Completed", at: now.getTime() + 1000 }] },
];
assert.deepEqual(
  routineCompletions(tasks, now).map((t) => t.id),
  ["today"],
);
const priorities = morningPriorityReview(
  ["Build example project", "  build example project! ", "New task"],
  [{ ...task, checked: false }],
);
assert.equal(priorities.length, 2);
assert.equal(priorities[0].matches.length, 1);
assert.equal(priorities[1].matches.length, 0);
const { savedLinksCsv, savedLinksMarkdown } = load("lib/savedLinkExport.ts");
const link = {
  title: "Demo",
  url: "https://example.test",
  subtitle: "Note",
  readingCollection: "=SUM(1,2)",
  readingStatus: "read",
};
assert(savedLinksCsv([link]).includes('"Collection"'));
assert(savedLinksCsv([link]).includes("'=SUM(1,2)"));
assert(
  savedLinksMarkdown([{ ...link, readingCollection: "Learning" }]).includes("Collection: Learning"),
);
assert(
  savedLinksMarkdown([{ ...link, readingCollection: undefined }]).includes("Collection: Unfiled"),
);
const { weeklyReviewMarkdown, monthlyReviewMarkdown } = load("lib/reviewExport.ts");
const { weeklyReview } = load("lib/weeklyReview.ts");
const { monthlyReview } = load("lib/monthlyReview.ts");
const weekly = weeklyReview(tasks, [], [], [], now);
const markdown = weeklyReviewMarkdown(weekly, false, null);
assert(markdown.includes("Renewals · next 7 days: Unavailable"));
assert(markdown.includes("Counting notes"));
const monthly = monthlyReview(
  tasks,
  [],
  [],
  {
    one: {
      year: 2026,
      title: "Demo *journal*",
      expenses: [{ month: 12, amount: 20 }],
      sheetSummary: { months: [{ month: 12, amount: 15 }] },
      journalSync: "stale",
      summarySync: "fresh",
    },
  },
  "2026-12",
  now,
);
const report = monthlyReviewMarkdown(monthly, "2026-12");
assert(report.includes("Ledger: INR 20.00"));
assert(report.includes("Summary sheet month: INR 15.00"));
assert(report.includes("stale"));
assert(report.includes(String.raw`Demo \*journal\*`));
const { searchWorkspace } = load("lib/workspaceSearch.ts");
const asset = {
  product: "Demo Laptop",
  model: "Book",
  brand: "Demo",
  seller: "Example store",
  orderDate: "2026-12-01",
  deliveryDate: "2026-12-02",
  identifiers: [{ value: "PRIVATE-SERIAL" }],
  notes: "PRIVATE-NOTE",
};
assert.equal(searchWorkspace("Book", [], [], [], undefined, [], {}, [], [asset])[0].kind, "asset");
assert.equal(
  searchWorkspace("PRIVATE-SERIAL", [], [], [], undefined, [], {}, [], [asset]).length,
  0,
);
assert.equal(searchWorkspace("PRIVATE-NOTE", [], [], [], undefined, [], {}, [], [asset]).length, 0);
console.log(
  "Passed: dated routine completions, duplicate priority preview, collection-safe exports, report source/counting labels and allowlisted asset search.",
);
const { isSavedLinkRecord, isReadingLink } = load("lib/noteOrganization.ts");
const { overviewQuickLinks, replaceQuickLinkShortcuts } = load("lib/quickLinkVisibility.ts");
const shortcut = {
    id: "quick",
    title: "GitHub docs",
    url: "https://github.com/example",
    subtitle: "Read repo",
    available: true,
  },
  saved = {
    id: "saved",
    title: "Article",
    url: "https://github.com/example",
    available: true,
    readLater: true,
    readingStatus: "unread",
    readingHistory: [{ at: 1, status: "read" }],
  };
assert(!isReadingLink(shortcut));
assert(isReadingLink(saved));
assert(isSavedLinkRecord({ ...saved, available: false }));
assert(!isSavedLinkRecord({ ...saved, readLater: false }));
for (const status of ["unread", "reading", "read"])
  assert.deepEqual(
    overviewQuickLinks([shortcut, { ...saved, readingStatus: status }]).map((l) => l.id),
    ["quick"],
  );
const all = [shortcut, saved, { ...shortcut, id: "other" }];
const removed = replaceQuickLinkShortcuts(all, [{ ...all[2], title: "Edited" }]);
assert.strictEqual(
  removed.find((l) => l.id === "saved"),
  saved,
);
assert.equal(removed.find((l) => l.id === "other").title, "Edited");
assert(!removed.some((l) => l.id === "quick"));
assert.equal(all[0].title, "GitHub docs");
const { previewSavedLinkImport } = load("lib/savedLinks.ts");
assert(
  !previewSavedLinkImport("https://github.com/example", [shortcut].filter(isSavedLinkRecord))[0]
    .duplicate,
);
assert(
  previewSavedLinkImport("https://github.com/example", [saved].filter(isSavedLinkRecord))[0]
    .duplicate,
);
console.log(
  "Passed: explicit saved ownership, URL keyword exclusion, all review states separated, immutable shortcut replacement, unavailable records retained and independent duplicate scopes.",
);

const { quickLinkIconName } = load("lib/quickLinkIcons.ts");
assert.equal(
  quickLinkIconName({ url: "https://www.linkedin.com/in/example/", iconName: "link" }),
  "linkedin",
);
assert.equal(quickLinkIconName({ url: "https://lnkd.in/example", iconName: "link" }), "linkedin");
assert.equal(
  quickLinkIconName({ url: "https://example.test/linkedin.com", iconName: "link" }),
  "link",
);
assert.equal(quickLinkIconName({ url: "https://notlinkedin.com", iconName: "link" }), "link");
console.log("Passed: hostname-scoped LinkedIn icon compatibility without record changes.");
