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
const {
  defaultQuickCapture,
  validQuickCapturePreference,
  quickCapturePreference,
  visibleQuickCaptureActions,
  reorderQuickCapture,
  guestQuickCaptureRecords,
} = load("lib/quickCapturePreferences.ts");
const { validWorkspacePreference } = load("lib/workspacePreferences.ts");
const { workspaceValidationError } = load("lib/workspaceValidation.ts");
const before = JSON.stringify(defaultQuickCapture);
assert(validQuickCapturePreference(defaultQuickCapture));
assert(validWorkspacePreference(defaultQuickCapture));
assert.equal(workspaceValidationError({ workspacePreferences: [defaultQuickCapture] }), null);
const order = reorderQuickCapture(defaultQuickCapture.order, "note", -1);
assert.deepEqual(order, ["note", "task", "scratchpad", "focus", "link"]);
assert.equal(JSON.stringify(defaultQuickCapture), before);
const chosen = { id: "quick-capture", order, hidden: ["task", "scratchpad"] };
assert.deepEqual(visibleQuickCaptureActions(chosen), ["note", "focus", "link"]);
assert.strictEqual(quickCapturePreference([{ id: "display" }, chosen]), chosen);
assert.strictEqual(quickCapturePreference([]), defaultQuickCapture);
assert.strictEqual(
  quickCapturePreference([{ id: "quick-capture", order: ["bad"], hidden: [] }]),
  defaultQuickCapture,
);
for (const value of [
  { ...chosen, hidden: ["task", "note", "scratchpad", "focus", "link"] },
  { ...chosen, order: ["note", "note", "task", "focus"] },
  { ...chosen, order: ["note"] },
  { ...chosen, hidden: ["unknown"] },
  { ...chosen, hidden: ["task", "task"] },
  { ...chosen, order: "task" },
  null,
])
  assert(!validQuickCapturePreference(value));
assert.strictEqual(reorderQuickCapture(order, "note", -1), order);
assert.strictEqual(reorderQuickCapture(order, "link", 1), order);
assert(
  validQuickCapturePreference({ ...chosen, hidden: ["task", "note", "scratchpad"] }),
  "focus-only layout is supported",
);
assert.deepEqual(
  guestQuickCaptureRecords(
    JSON.stringify([
      { id: "display", textSize: "large" },
      { ...chosen, extra: "discard" },
    ]),
  ),
  [chosen],
);
assert.deepEqual(guestQuickCaptureRecords("bad"), []);
assert.deepEqual(guestQuickCaptureRecords("{}"), []);
console.log(
  "Passed: layout defaults, immutable ordering, visibility, at-least-one action, duplicate/unknown rejection and shared workspace-sync validation.",
);

const legacy = {
  id: "quick-capture",
  order: ["note", "task", "focus", "scratchpad"],
  hidden: ["scratchpad"],
};
assert(validQuickCapturePreference(legacy));
assert.deepEqual(quickCapturePreference([legacy]), { ...legacy, order: [...legacy.order, "link"] });
assert.deepEqual(legacy.order, ["note", "task", "focus", "scratchpad"]);
const { savedLinkUrl, savedLinkKey, duplicateSavedLink } = load("lib/savedLinks.ts");
assert.equal(savedLinkUrl("javascript:alert(1)"), null);
assert.equal(savedLinkUrl("https://user:password@example.test"), null);
assert.equal(
  savedLinkKey("https://www.instagram.com/reel/example/?igsh=abc&utm_source=share"),
  "https://www.instagram.com/reel/example",
);
assert(
  duplicateSavedLink(
    [{ id: "keep", url: "https://www.instagram.com/reel/example/" }],
    "https://www.instagram.com/reel/example/?igsh=xyz",
  ),
);
console.log(
  "Passed: legacy layout preserves ordering/visibility, safe URLs and shared-link duplicate detection.",
);

const { savedLinkPlatform } = load("lib/savedLinks.ts");
for (const [url, platform] of [
  ["https://m.youtube.com/shorts/demo", "YouTube"],
  ["https://youtu.be/demo", "YouTube"],
  ["https://www.instagram.com/reel/demo", "Instagram"],
  ["https://www.linkedin.com/posts/demo", "LinkedIn"],
  ["https://lnkd.in/demo", "LinkedIn"],
  ["https://github.com/example/repo", "GitHub"],
  ["https://gist.github.com/example/demo", "GitHub"],
  ["https://github.com.evil.test/repo", "Other links"],
  ["https://example.test/youtube.com", "Other links"],
  ["javascript:alert(1)", "Other links"],
])
  assert.equal(savedLinkPlatform(url), platform);
console.log("Passed: platform hostnames, subdomains, short links and lookalike rejection.");
const { searchWorkspace } = load("lib/workspaceSearch.ts");
const searchable = {
  id: "saved-search",
  title: "Recipe idea",
  subtitle: "Try this weekend",
  url: "https://instagram.com/reel/example",
  available: true,
  iconName: "link",
  readLater: true,
  readingTags: ["cooking"],
};
for (const query of ["recipe", "weekend", "cooking", "instagram.com"])
  assert.equal(searchWorkspace(query, [], [], [], undefined, [searchable])[0].id, searchable.id);
assert.equal(
  searchWorkspace("recipe", [], [], [], undefined, [{ ...searchable, available: false }]).length,
  0,
);
console.log("Passed: saved-link global title, note, tag and URL search.");

const { previewSavedLinkImport } = load("lib/savedLinks.ts");
const imported = previewSavedLinkImport(
  "Message: https://instagram.com/reel/new/?igsh=a https://instagram.com/reel/new/?igsh=b https://example.test/a. javascript:alert(1)",
  [],
);
assert.equal(imported.length, 3);
assert.equal(imported[1].duplicate, true);
assert.equal(imported[2].url, "https://example.test/a");
assert.equal(
  previewSavedLinkImport("https://example.test/a", [{ url: "https://example.test/a" }])[0]
    .duplicate,
  true,
);
assert.equal(
  previewSavedLinkImport(Array(110).fill("https://example.test").join(" "), []).length,
  100,
);
console.log(
  "Passed: bulk import extraction, repeated and existing duplicate detection, and bounded preview.",
);

const { compareSavedLinks } = load("lib/savedLinks.ts");
const dated = [
  { id: "legacy" },
  { id: "old", savedAt: 10 },
  { id: "new", savedAt: 20 },
  { id: "pin", pinned: true, savedAt: 1 },
];
assert.deepEqual(
  [...dated].sort((a, b) => compareSavedLinks(a, b, "newest")).map((x) => x.id),
  ["pin", "new", "old", "legacy"],
);
assert.deepEqual(
  [...dated].sort((a, b) => compareSavedLinks(a, b, "oldest")).map((x) => x.id),
  ["pin", "old", "new", "legacy"],
);
assert.equal(dated[0].savedAt, undefined);
console.log("Passed: date sorting, pinned priority and undated legacy preservation.");
const { withSavedLinkStatus, validSavedLinkHistory } = load("lib/savedLinkHistory.ts");
const historical = { id: "history", readingStatus: "unread" };
const reviewed = withSavedLinkStatus(historical, "read", 100);
assert.deepEqual(reviewed.readingHistory, [{ at: 100, status: "read" }]);
assert.strictEqual(withSavedLinkStatus(reviewed, "read", 200), reviewed);
assert.equal(withSavedLinkStatus(reviewed, "unread", 300).readingHistory.length, 2);
assert.equal(historical.readingHistory, undefined);
assert(!validSavedLinkHistory([{ at: -1, status: "read" }]));
assert.equal(
  withSavedLinkStatus(
    { ...historical, readingHistory: Array(200).fill({ at: 1, status: "unread" }) },
    "read",
    500,
  ).readingHistory.length,
  200,
);
console.log(
  "Passed: review history, no-op preservation, reopening, bounds and no invented legacy dates.",
);

const { weeklySavedLinks } = load("lib/savedLinkHistory.ts");
const weekNow = new Date("2026-12-03T12:00:00");
const weekAt = new Date("2026-12-02T10:00:00").getTime();
assert.deepEqual(
  weeklySavedLinks(
    [
      {
        ...reviewed,
        available: true,
        readLater: true,
        savedAt: weekAt,
        readingHistory: [{ at: weekAt, status: "read" }],
      },
      { id: "legacy", available: true, readLater: true },
      { id: "overdue", available: true, readLater: true, readingReminderDate: "2026-12-01" },
    ],
    weekNow,
  ),
  { saved: 1, reviewed: 1, overdue: 1 },
);
assert.equal(
  weeklySavedLinks(
    [
      {
        ...reviewed,
        available: true,
        readLater: true,
        readingStatus: "unread",
        readingHistory: [{ at: weekAt, status: "read" }],
      },
    ],
    weekNow,
  ).reviewed,
  0,
);
console.log(
  "Passed: weekly saved-link dates, overdue reminders, reopened exclusion and legacy records.",
);

const { savedLinksCsv, savedLinksMarkdown } = load("lib/savedLinkExport.ts");
const exportLink = {
  ...searchable,
  title: "=SUM(1,2)",
  subtitle: "Line one\nLine two",
  savedAt: undefined,
};
assert(savedLinksCsv([exportLink]).includes('"\'=SUM(1,2)"'));
assert(savedLinksCsv([exportLink]).includes("Line one\nLine two"));
assert(savedLinksMarkdown([exportLink]).includes("Saved: Unknown"));
assert.equal(exportLink.savedAt, undefined);
console.log("Passed: literal CSV formulas, multiline notes, Markdown and unknown dates.");
const expenseJournal = {
  key: "2027",
  title: "2027 Expense Journal",
  year: 2027,
  totalSpent: 123,
  totalIncome: 0,
  expenses: [
    {
      id: "same-row",
      year: 2027,
      month: 1,
      day: 2,
      dateStr: "2027-01-02",
      item: "Train ticket",
      category: "Travel",
      amount: 123,
      notes: "Weekend journey",
    },
  ],
};
const otherJournal = {
  ...expenseJournal,
  key: "2026",
  title: "2026 Journal",
  year: 2026,
  expenses: [{ ...expenseJournal.expenses[0], year: 2026, dateStr: "2026-01-02" }],
};
for (const query of ["train", "weekend", "travel", "123", "2027-01-02"])
  assert(
    searchWorkspace(query, [], [], [], undefined, [], { 2027: expenseJournal }).some(
      (row) => row.kind === "expense" && row.journalKey === "2027",
    ),
  );
assert.equal(
  new Set(
    searchWorkspace("ticket", [], [], [], undefined, [], {
      2027: expenseJournal,
      2026: otherJournal,
    }).map((row) => row.id),
  ).size,
  2,
);
assert.equal(
  searchWorkspace(
    "ticket",
    [],
    [],
    [],
    {
      kind: "expense",
      from: "2027-01-01",
      to: "2027-01-31",
      tag: "",
      status: "",
      attachment: "all",
    },
    [],
    { 2027: expenseJournal, 2026: otherJournal },
  ).length,
  1,
);
console.log(
  "Passed: expense item, note, category, amount/date search, cross-journal IDs and date filters.",
);

const grouped = [
  { id: "done", readingStatus: "read", pinned: true, savedAt: 999 },
  { id: "open", readingStatus: "unread", savedAt: 1 },
  { id: "legacy-done", pinned: true, savedAt: 1000 },
  { id: "active", readingStatus: "reading", pinned: true, savedAt: 2 },
];
for (const order of ["priority", "newest", "oldest"]) {
  const sorted = [...grouped].sort((a, b) => compareSavedLinks(a, b, order, ["legacy-done"]));
  assert.deepEqual(new Set(sorted.slice(0, 2).map((x) => x.id)), new Set(["open", "active"]));
  assert.equal(sorted[0].id, "active");
  assert.deepEqual(new Set(sorted.slice(2).map((x) => x.id)), new Set(["done", "legacy-done"]));
}
assert.equal(
  compareSavedLinks(
    { id: "a", readingStatus: "unread" },
    { id: "b", readingStatus: "read", pinned: true },
    "priority",
  ),
  -1,
);
console.log(
  "Passed: reviewed links follow active links for every sort, including legacy review state and pinned reviewed records.",
);

const { parseSavedLinkView, defaultSavedLinkView } = load("lib/savedLinkView.ts");
const chosenView = {
  ...defaultSavedLinkView,
  platform: "YouTube",
  status: "reading",
  tag: "learning",
  sortOrder: "oldest",
  needsReview: true,
  favouritesOnly: true,
};
assert.deepEqual(parseSavedLinkView(JSON.stringify(chosenView)), chosenView);
for (const raw of [
  null,
  "bad",
  "[]",
  JSON.stringify({ ...chosenView, platform: "fake" }),
  JSON.stringify({ ...chosenView, sortOrder: "fake" }),
  JSON.stringify({ ...chosenView, tag: "x".repeat(201) }),
  JSON.stringify({ ...chosenView, favouritesOnly: "true" }),
])
  assert.deepEqual(parseSavedLinkView(raw), defaultSavedLinkView);
assert(
  !(
    "search" in
    parseSavedLinkView(
      JSON.stringify({ ...chosenView, search: "private query", selected: ["private-id"] }),
    )
  ),
);
const { accountStorageKey } = load("lib/accountStorage.ts");
assert.notEqual(
  accountStorageKey("routino_saved_link_view", "one@example.test"),
  accountStorageKey("routino_saved_link_view", "two@example.test"),
);
assert.notEqual(
  accountStorageKey("routino_saved_link_view", null),
  accountStorageKey("routino_saved_link_view", "one@example.test"),
);
console.log(
  "Passed: saved-view validation, private transient-field exclusion, corrupt-cache fallback and guest/account isolation.",
);
