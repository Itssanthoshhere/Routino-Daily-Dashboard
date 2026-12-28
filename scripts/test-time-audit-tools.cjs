process.env.TZ = "Asia/Kolkata";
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
const tools = load("lib/timeAuditTools.ts"),
  { processEventForAudit } = load("lib/timeAudit.ts"),
  { validWorkspacePreference } = load("lib/workspacePreferences.ts");
const categories = [
  { id: "work", name: "Work", color: "#123456", keys: ["project"] },
  { id: "food", name: "Food", color: "#abcdef", keys: ["chicken"] },
  { id: "other", name: "Other", color: "#000000", keys: [] },
];
const now = new Date("2026-12-09T12:00:00+05:30");
const event = (id, title, start, end, extra = {}) => ({
  id,
  summary: title,
  source: "google",
  calendarId: "primary",
  start: { dateTime: start },
  end: { dateTime: end },
  ...extra,
});
const a = event(
    "a",
    "Chicken discussion",
    "2026-12-09T10:00:00+05:30",
    "2026-12-09T11:00:00+05:30",
  ),
  b = { ...a, source: "outlook" },
  c = { ...a, id: "recurrence-2" },
  d = event("d", "Unknown", "2026-12-06T23:00:00+05:30", "2026-12-07T01:00:00+05:30");
const events = [a, b, c, d],
  before = JSON.stringify(events),
  pref = tools.setAuditCorrection(tools.emptyAuditTools, a, "work");
assert(validWorkspacePreference(pref));
const corrected = tools.correctedAuditEvents(events, pref, categories);
assert.equal(processEventForAudit(corrected[0], categories).category.id, "work");
assert.equal(processEventForAudit(corrected[1], categories).category.id, "food");
assert.equal(processEventForAudit(corrected[2], categories).category.id, "food");
assert.equal(JSON.stringify(events), before);
assert.equal(tools.setAuditCorrection(pref, a, null).corrections.length, 0);
assert.equal(
  tools.correctedAuditEvents(
    events,
    pref,
    categories.filter((c) => c.id !== "work"),
  )[0].auditCategoryId,
  undefined,
);
const draft = categories.map((c) =>
  c.id === "work" ? { ...c, keys: [...c.keys, "discussion"] } : c,
);
const impact = tools.auditRuleImpact(corrected, categories, draft, now);
assert.equal(impact.changed.length, 2);
assert.equal(impact.minutes, 120);
assert.equal(tools.auditReviewRows([a, a], categories, now).length, 1);
assert.equal(tools.auditWeekProgress([d], categories, now).minutes.get("other"), 60);
const future = event("future", "Chicken", "2026-12-10T10:00:00+05:30", "2026-12-10T11:00:00+05:30"),
  running = event("run", "Chicken", "2026-12-09T11:30:00+05:30", "2026-12-09T13:00:00+05:30");
assert.equal(tools.auditReviewRows([future, running], categories, now)[0].minutes, 30);
assert(
  validWorkspacePreference({
    ...pref,
    goals: [{ categoryId: "work", minutes: 120, kind: "minimum" }],
  }),
);
for (const minutes of [0, -1, 10081, 1.5, NaN])
  assert(
    !tools.validTimeAuditTools({
      ...pref,
      goals: [{ categoryId: "work", minutes, kind: "maximum" }],
    }),
  );
assert(
  !tools.validTimeAuditTools({ ...pref, corrections: [...pref.corrections, ...pref.corrections] }),
);
assert(
  !tools.validTimeAuditTools({
    ...pref,
    corrections: [{ eventKey: "not-json", categoryId: "work" }],
  }),
);
console.log(
  "Passed: provider/occurrence-specific correction isolation, source immutability, reset/fallback, impact respecting corrections, duplicate exclusion, local Monday clipping, future exclusion, ongoing clipping and workspace schema bounds.",
);

const tracked = tools.setAuditCorrection(tools.emptyAuditTools, a, "work", now);
assert.equal(tracked.history.length, 1);
assert.equal(tracked.history[0].before, null);
assert.equal(tracked.history[0].at, now.toISOString());
assert.equal(tools.setAuditCorrection(tracked, a, "work", now), tracked);
const undone = tools.undoAuditCorrection(tracked, tracked.history[0].id, now);
assert.equal(undone.corrections.length, 0);
assert.equal(undone.history.length, 2);
assert.equal(undone.history[1].undoOf, tracked.history[0].id);
assert.throws(() => tools.undoAuditCorrection(undone, tracked.history[0].id), /changed later/);
const changed = tools.setAuditCorrection(tracked, a, "food", now);
assert(!tools.canUndoAuditCorrection(changed, tracked.history[0]));
assert.throws(() => tools.undoAuditCorrection(changed, tracked.history[0].id));
assert.equal(tools.emptyAuditTools.history, undefined);
assert(!tools.validTimeAuditTools({ ...tracked, history: [{ ...tracked.history[0], at: "bad" }] }));
assert(
  !tools.validTimeAuditTools({ ...tracked, history: [tracked.history[0], tracked.history[0]] }),
);
assert.match(tools.explainAuditMatch(a, categories), /Keyword.*chicken/);
assert.match(
  tools.explainAuditMatch({ ...a, auditCategoryId: "work" }, categories),
  /One-event correction/,
);
assert.match(tools.explainAuditMatch(d, categories), /fallback/);
const coverage = {
  enrolled: true,
  loaded: true,
  error: "",
  count: 3,
  coverage: { complete: true, catalogComplete: true, count: 3 },
  supplemental: false,
};
assert.equal(tools.auditCoverageConfidence(coverage).partial, false);
assert.equal(tools.auditCoverageConfidence({ ...coverage, count: 2 }).state, "partial");
assert.equal(tools.auditCoverageConfidence({ ...coverage, error: "outage" }).state, "partial");
assert.equal(tools.auditCoverageConfidence({ ...coverage, coverage: null }).state, "unknown");
assert(tools.auditCoverageConfidence({ ...coverage, supplemental: true }).partial);
const last = event("prior", "Chicken", "2026-12-01T10:00:00+05:30", "2026-12-01T10:30:00+05:30"),
  late = event("later", "Chicken", "2026-12-03T10:00:00+05:30", "2026-12-03T11:00:00+05:30");
const recap = tools.weeklyAuditRecap([a, last, late], categories, now, []);
assert.equal(recap.total, 60);
assert.equal(recap.previousTotal, 30);
assert.equal(recap.changes[0].delta, 30);
process.env.TZ = "America/New_York";
const dst = tools.weeklyAuditRecap([], categories, new Date("2026-11-02T12:00:00-05:00"), []);
assert.equal(dst.previousEnd.getHours(), 12);
assert.equal(dst.previousEnd.getDate(), 26);
assert.equal(dst.previousStart.getHours(), 0);
console.log(
  "Passed: truthful match explanations, future-only bounded history, no-op preservation, guarded one-time undo, coverage states, equal-weekday recap windows and DST wall-clock alignment.",
);

const untitledRules = [
  { id: "unnamed", name: "Unnamed", color: "#123456", keys: ["untitled"] },
  ...categories,
];
assert.match(tools.explainAuditMatch({ ...a, summary: "" }, untitledRules), /Keyword “untitled”/);
let bounded = tools.emptyAuditTools;
for (let i = 0; i < 105; i++)
  bounded = tools.setAuditCorrection(bounded, a, i % 2 ? "work" : "food", now);
assert.equal(bounded.history.length, 100);
assert(tools.validTimeAuditTools(bounded));
process.env.TZ = "Asia/Kolkata";
const view = {
  id: "v1",
  name: "Food this month",
  preset: "thisMonth",
  category: "food",
  search: "chicken",
  order: "newest",
  from: "",
  to: "",
  month: "",
};
assert(tools.validTimeAuditTools({ ...pref, views: [view] }));
for (const bad of [
  { ...view, preset: "bogus" },
  { ...view, order: "random" },
  { ...view, preset: "custom", from: "2026-02-30", to: "2026-03-01" },
  { ...view, preset: "custom", from: "2026-12-10", to: "2026-12-01" },
  { ...view, preset: "insightMonth", month: "" },
  { ...view, name: "x".repeat(101) },
])
  assert(!tools.validTimeAuditTools({ ...pref, views: [bad] }));
assert(!tools.validTimeAuditTools({ ...pref, views: [view, view] }));
assert(
  !tools.validTimeAuditTools({
    ...pref,
    views: Array.from({ length: 21 }, (_, i) => ({ ...view, id: String(i) })),
  }),
);
assert.equal(
  tools.groupedAuditReview(
    tools.auditReviewRows(
      [a, { ...a, id: "group2", summary: " CHICKEN discussion " }],
      categories,
      now,
    ),
  )[0].length,
  2,
);
assert.equal(tools.auditTitleConflicts("Chicken project", categories).length, 2);
assert.equal(
  tools.auditTitleConflicts("bustle", [
    { id: "travel", name: "Travel", color: "#123456", keys: ["bus"] },
  ]).length,
  0,
);
assert.deepEqual(
  tools.auditTargetPacing({ minutes: 120, kind: "minimum", categoryId: "work" }, 60, now),
  { days: 5, remaining: 60, perDay: 12, over: 0 },
);
assert.equal(
  tools.auditTargetPacing(
    { minutes: 120, kind: "maximum", categoryId: "work" },
    140,
    new Date("2026-12-13T12:00:00+05:30"),
  ).over,
  20,
);
assert.equal(JSON.stringify(events), before);
console.log(
  "Passed saved-view schema and limits, exact normalised title grouping, competing title matches, short-keyword boundaries and weekly pacing.",
);

const exactCategories = [
  { id: "instaa", name: "INSTAA", color: "#DB2777", keys: ["INSTAA"], matchMode: "exact-case" },
  ...categories,
];
assert.match(
  tools.explainAuditMatch({ ...a, summary: "INSTAA" }, exactCategories),
  /Exact case-sensitive title/,
);
const mixedRows = tools.auditReviewRows(
  [
    { ...a, summary: "INSTAA" },
    { ...a, id: "mixed", summary: "instaa" },
  ],
  exactCategories,
  now,
);
assert.equal(
  tools.groupedAuditReview(mixedRows).length,
  2,
  "Do not merge uppercase-only activity with lowercase titles assigned elsewhere",
);
