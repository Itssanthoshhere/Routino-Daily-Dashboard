const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const cache = {};
function load(file) {
  if (cache[file]) return cache[file].exports;
  const loaded = { exports: {} };
  cache[file] = loaded;
  new Function(
    "require",
    "module",
    "exports",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
  )(
    (name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
    loaded,
    loaded.exports,
  );
  return loaded.exports;
}
const audit = load("lib/timeAudit.ts");
const original = structuredClone(audit.DEFAULT_TIME_AUDIT_CATEGORIES);
const categories = audit.withReviewSuggestedCategories(original);
for (const [title, id] of [
  ["Communication assessment test", "career_search"],
  ["Interview preparation", "career_search"],
  ["Balcony cleaning", "household"],
  ["Dish washing", "household"],
  ["Grinding rice", "household"],
  ["Household appointment at hospital", "health_medical"],
  ["Family member met an accident", "health_medical"],
  ["Implementing codex access", "technology"],
  ["Mac storage reviewing", "technology"],
  ["On the way to a house", "commutes_errands"],
  ["To the mall", "commutes_errands"],
  ["Visiting home", "family_social"],
  ["Meet an akka", "family_social"],
  ["Christmas party", "family_social"],
  ["Shawarma", "food"],
  ["Sample screening (UA13+)", "entertainment"],
  ["Review renewal: Music", "renewal_admin"],
])
  assert.equal(audit.previewCategoryMatch(title, categories).category.id, id, title);
assert.deepEqual(original, audit.DEFAULT_TIME_AUDIT_CATEGORIES);
assert.strictEqual(audit.withReviewSuggestedCategories(categories), categories);
const edited = categories.map((c) =>
  c.id === "household" ? { ...c, keys: ["my custom chore"] } : c,
);
assert.strictEqual(audit.withReviewSuggestedCategories(edited), edited);
const custom = [
  { id: "custom", name: "My rule", color: "#123456", keys: ["interview"] },
  ...original,
];
assert.equal(
  audit.previewCategoryMatch("Interview", audit.withReviewSuggestedCategories(custom)).category.id,
  "custom",
);
const prefs = load("lib/timeAuditPreferences.ts");
const legacy = prefs.nextTimeAuditPreference(undefined, original);
const migrated = prefs.nextTimeAuditPreference(legacy, categories, false, true);
assert.equal(migrated.reviewSuggestionsApplied, true);
assert(prefs.validTimeAuditPreference(migrated));
assert(!prefs.validTimeAuditPreference({ ...migrated, reviewSuggestionsApplied: "yes" }));
const restored = prefs.nextTimeAuditPreference(migrated, migrated.previousCategories, true);
assert.equal(restored.reviewSuggestionsApplied, true);
assert.deepEqual(restored.categories, original);
const customized = prefs.nextTimeAuditPreference(
  migrated,
  categories.filter((c) => c.id !== "household"),
);
assert.equal(customized.reviewSuggestionsApplied, true);
const extended = audit.withExtendedReviewSuggestions(original);
for (const [title, id] of [
  ["Discharged", "health_medical"],
  ["Ward shifted", "health_medical"],
  ["Dandruff care", "health_medical"],
  ["Car washing", "household"],
  ["Clothes draining", "household"],
  ["Room self cleaning", "household"],
  ["PC cleaning & resetting", "technology"],
  ["Macbook, airpods cleaning", "technology"],
  ["Claude Code basics", "technology"],
  ["Generative AI and large language models", "study_work"],
  ["Green computing", "study_work"],
  ["QA test help", "study_work"],
  ["School pickup", "commutes_errands"],
  ["Wedding photos review", "family_social"],
  ["Provision items from a store", "food"],
  ["Chat chit", "social"],
  ["Intro reel edit", "social"],
  ["Reviewing & reverting back replies", "renewal_admin"],
  ["Untitled Event", "other"],
  ["Met someone", "other"],
  ["Cocunut rice w egg", "food"],
  ["Rose Milk", "food"],
  ["Wow momos", "food"],
  ["Chocos", "food"],
  ["Jagi na ppt help", "study_work"],
  ["Ayush QA Exam help", "study_work"],
  ["Afford Med shortlisted", "career_search"],
  ["Car driving", "commutes_errands"],
  ["Car service return", "commutes_errands"],
  ["Went to shop w thatha", "commutes_errands"],
  ["DSA office for courier", "commutes_errands"],
  ["Old camera & SD card cleanup", "technology"],
  ["Na video edit", "technology"],
  ["Drawer cleaning help", "household"],
  ["Ram Anna engagement", "family_social"],
  ["Chit chit", "social"],
  ["India’s got latent Epi -1", "entertainment"],
  ["Na transfer help", "other"],
  ["Met Kaviya", "other"],
])
  assert.equal(audit.previewCategoryMatch(title, extended).category.id, id, title);
assert.deepEqual(audit.withExtendedReviewSuggestions(extended), extended);
const upgraded = prefs.nextTimeAuditPreference(migrated, extended, false, true);
assert.equal(upgraded.reviewSuggestionsV2Applied, true);
assert.equal(
  prefs.nextTimeAuditPreference(upgraded, upgraded.previousCategories, true)
    .reviewSuggestionsV2Applied,
  true,
);
assert(!prefs.validTimeAuditPreference({ ...upgraded, reviewSuggestionsV2Applied: "yes" }));
const customExisting = [
  { id: "meal-bucket", name: "Food & meals", color: "#E89B45", keys: ["meal"] },
  { id: "wellbeing", name: "Health & fitness", color: "#DC5263", keys: ["gym"] },
  { id: "family-errands", name: "Family & errands", color: "#B7791F", keys: ["family"] },
  { id: "social-custom", name: "Social Media", color: "#D85A30", keys: ["instagram"] },
  ...original,
];
const aliasUpgraded = audit.withExtendedReviewSuggestions(customExisting);
for (const [title, id] of [
  ["Cocunut rice w egg", "meal-bucket"],
  ["Discharged", "wellbeing"],
  ["Car driving", "family-errands"],
  ["Chit chit", "social-custom"],
])
  assert.equal(audit.previewCategoryMatch(title, aliasUpgraded).category.id, id, title);
assert.equal(aliasUpgraded.filter((c) => c.name === "Health / Medical").length, 0);
assert.equal(aliasUpgraded.filter((c) => c.name === "Career / Job Search").length, 1);
const aliasSaved = prefs.nextTimeAuditPreference(upgraded, aliasUpgraded, false, true);
assert.equal(aliasSaved.reviewSuggestionsV3Applied, true);
assert.equal(
  prefs.nextTimeAuditPreference(aliasSaved, aliasSaved.previousCategories, true)
    .reviewSuggestionsV3Applied,
  true,
);
console.log(
  "Passed: editable review suggestions, contextual priorities, idempotence and existing-rule preservation.",
);
