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
const { buildAuditRuleBatch, setAuditWholeWordRule } = load("lib/auditRuleDrafts.ts"),
  { previewCategoryMatch } = load("lib/timeAudit.ts"),
  prefs = load("lib/timeAuditPreferences.ts"),
  tools = load("lib/timeAuditTools.ts");
const cats = [
  { id: "exact", name: "INSTAA", color: "#123456", keys: ["INSTAA"], matchMode: "exact-case" },
  { id: "social", name: "Social", color: "#123456", keys: ["insta", "c++", "hi"] },
  { id: "routine", name: "Routine", color: "#abcdef", keys: ["installation"] },
  { id: "other", name: "Other", color: "#000000", keys: [] },
];
const before = JSON.stringify(cats);
const draft = buildAuditRuleBatch(cats, [
  { categoryId: "routine", keyword: "Cupboard cleaning" },
  { categoryId: "routine", keyword: "cupboard cleaning" },
]);
assert.deepEqual(
  draft.map((c) => c.id),
  cats.map((c) => c.id),
);
assert.equal(draft[2].keys.length, 2);
assert.equal(JSON.stringify(cats), before);
assert.throws(() => buildAuditRuleBatch(cats, [{ categoryId: "other", keyword: "x" }]));
assert.throws(() =>
  buildAuditRuleBatch(
    cats,
    Array.from({ length: 101 }, () => ({ categoryId: "social", keyword: "x" })),
  ),
);
assert.throws(() =>
  buildAuditRuleBatch(cats, [
    { categoryId: "social", keyword: "shared" },
    { categoryId: "routine", keyword: "SHARED" },
  ]),
);
assert.equal(
  buildAuditRuleBatch(cats, [{ categoryId: "exact", keyword: "Instaa" }])[0].keys[1],
  "Instaa",
);
const word = setAuditWholeWordRule(cats, "social", "insta", true);
assert(prefs.validTimeAuditCategories(word));
assert.equal(JSON.stringify(cats), before);
assert.equal(previewCategoryMatch("Table installation", cats).category.id, "social");
assert.equal(previewCategoryMatch("Table installation", word).category.id, "routine");
assert.equal(previewCategoryMatch("Insta scrolling", word).category.id, "social");
assert.equal(previewCategoryMatch("INSTAA", word).category.id, "exact");
assert.equal(previewCategoryMatch("something", word).category.id, "other");
assert.equal(previewCategoryMatch("hi!", word).category.id, "social");
assert.equal(previewCategoryMatch("c++ coding", word).category.id, "social");
assert.equal(
  previewCategoryMatch("Table installation", setAuditWholeWordRule(word, "social", "insta", false))
    .category.id,
  "social",
);
assert.throws(() => setAuditWholeWordRule(cats, "exact", "INSTAA", true));
assert(!prefs.validTimeAuditCategories([{ ...cats[0], wholeWordKeys: [null] }]));
assert.match(prefs.summarizeTimeAuditChanges(cats, word), /matching rule/);
const overlap = prefs.timeAuditKeywordOverlaps([
  ...word,
  { id: "second", name: "Second", color: "#ffffff", keys: ["insta"] },
]);
assert.equal(
  overlap.find((r) => r.keyword === "insta").categories.length,
  2,
  "Different matching modes can still overlap",
);
const event = {
  id: "e",
  summary: "Table installation",
  source: "google",
  calendarId: "primary",
  start: { dateTime: "2026-12-08T10:00:00Z" },
  end: { dateTime: "2026-12-08T11:00:00Z" },
};
const corrected = tools.correctedAuditEvents(
  [event],
  tools.setAuditCorrection(tools.emptyAuditTools, event, "social"),
  cats,
);
assert.equal(
  tools.auditRuleImpact(corrected, cats, word, new Date("2026-12-09")).changed.length,
  0,
  "One-event corrections keep priority",
);
console.log(
  "Passed: immutable bounded bulk drafts, duplicate/conflicting targets, unchanged category order and legacy matching, opt-in literal whole-word matching, exact-case preservation, overlap visibility, schema bounds and correction priority.",
);
