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
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
  )(
    (name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
    module,
    module.exports,
  );
  return module.exports;
}
const audit = load("lib/timeAudit.ts"),
  { DEFAULT_TIME_AUDIT_CATEGORIES: required, combineTimeAuditCategories: combine } = audit;
const snapshot = JSON.stringify(required);
for (const [title, category, keyword] of [
  ["Building Routino", "study_work", "routino"],
  ["BGMI with friends", "social", "bgmi"],
  ["An unmatched activity", "other", null],
]) {
  const preview = audit.previewCategoryMatch(title, required);
  assert.equal(preview.category.id, category);
  assert.equal(preview.keyword, keyword);
  assert.equal(audit.categorizeEventTitle(title, required).id, category);
}
const draft = required.map((c) => ({
  ...c,
  keys: c.id === "other" ? c.keys : ["custom activity", ...c.keys],
}));
assert.equal(audit.previewCategoryMatch("Custom activity", draft).category.id, "mf360");
assert.equal(JSON.stringify(required), snapshot, "Previews never mutate rules");
assert.deepEqual(
  required.map((c) => [c.name, c.keys.length]),
  [
    ["MF360", 1],
    ["INSTAA", 1],
    ["Projects", 19],
    ["Sleep", 3],
    ["Typing / Journaling", 3],
    ["Social Media", 15],
    ["Study / Work", 27],
    ["Entertainment", 7],
    ["Daily Routine", 15],
    ["Food & meals", 14],
    ["Travel / Outings", 15],
    ["Games / Gaming", 18],
    ["Josh Talks", 4],
    ["ISAC", 1],
    ["Other", 0],
  ],
);
const local = required.map((c) => ({
  ...c,
  keys: c.keys.filter((k) => !["routino", "building", "candy crush"].includes(k)),
}));
local[0].keys.push("my custom sleep");
local[0].color = "#123456";
local.splice(2, 0, { id: "custom", name: "Custom", color: "#fff", keys: ["keep me"] });
const before = JSON.stringify(local),
  merged = combine(local);
assert.equal(JSON.stringify(local), before);
assert.deepEqual(
  merged.map((c) => c.id),
  local.map((c) => c.id),
);
assert.equal(merged[0].color, "#123456");
assert(merged[0].keys.includes("my custom sleep"));
assert.deepEqual(merged.find((c) => c.id === "custom").keys, ["keep me"]);
for (const category of required)
  for (const keyword of category.keys)
    assert(
      merged.find((c) => c.id === category.id).keys.includes(keyword),
      `${category.name}: ${keyword}`,
    );
assert(merged.find((c) => c.id === "social").keys.includes("candy crush"));
assert(merged.find((c) => c.id === "gaming").keys.includes("candy crush"));
assert.deepEqual(combine(merged), merged);
for (const keyword of ["c++", "[", "a.b"]) {
  const literalRules = [
    { id: "literal", name: "Literal", color: "#fff", keys: [keyword] },
    { id: "other", name: "Other", color: "#000", keys: [] },
  ];
  assert.equal(audit.categorizeEventTitle(`Learn ${keyword} today`, literalRules).id, "literal");
  assert.equal(audit.categorizeEventTitle("Unrelated acb today", literalRules).id, "other");
}
const descriptors = {
  window: Object.getOwnPropertyDescriptor(global, "window"),
  localStorage: Object.getOwnPropertyDescriptor(global, "localStorage"),
};
try {
  const values = new Map();
  Object.defineProperty(global, "window", { configurable: true, value: new EventTarget() });
  Object.defineProperty(global, "localStorage", {
    configurable: true,
    value: { getItem: (k) => values.get(k) || null, setItem: (k, v) => values.set(k, v) },
  });
  const key = "routino_time_audit_categories_v2:account:owner@test";
  values.set(key, before);
  const loaded = audit.loadSavedCategories("owner@test");
  assert.deepEqual(loaded, merged);
  assert.equal(values.get(`${key}:combined-lists-v1:original`), before);
  assert.equal(values.get(key), JSON.stringify(merged));
  const edited = merged.map((c) => ({ ...c, keys: c.keys.filter((k) => k !== "building") }));
  audit.saveCategories(edited, "owner@test");
  assert.deepEqual(
    audit.loadSavedCategories("owner@test"),
    edited,
    "Explicit later edits are not forcibly overwritten",
  );
  assert.equal(values.get(`${key}:combined-lists-v1:original`), before);
  values.delete(`${key}:combined-lists-v1`);
  values.set(key, before);
  global.localStorage.setItem = () => {
    throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
  };
  assert.deepEqual(audit.loadSavedCategories("owner@test"), merged);
  assert.equal(values.get(key), before, "Failed migration retains original storage");
} finally {
  for (const [key, descriptor] of Object.entries(descriptors))
    if (descriptor) Object.defineProperty(global, key, descriptor);
    else delete global[key];
}
console.log(
  "Passed: exact combined list counts, cross-category duplicates, custom keys/colours/order, immutable idempotent union, original backup retention, one-time migration and explicit later edits. Browser storage mocked.",
);

const legacy = required.filter((c) => c.id !== "food").map((c) => ({ ...c, keys: [...c.keys] }));
const legacySnapshot = JSON.stringify(legacy),
  withFood = audit.withFoodCategory(legacy);
assert.equal(JSON.stringify(legacy), legacySnapshot);
assert.deepEqual(
  withFood.filter((c) => c.id !== "food"),
  legacy,
);
assert.strictEqual(audit.withFoodCategory(withFood), withFood);
for (const title of ["Fish fry", "Chicken soup", "Soup"])
  assert.equal(audit.categorizeEventTitle(title, withFood).id, "food");
assert.equal(audit.categorizeEventTitle("Lunch", withFood).id, "food");
assert.equal(audit.categorizeEventTitle("Grocery shopping", withFood).id, "other");
assert.equal(audit.categorizeEventTitle("Study chicken project", withFood).id, "study_work");
console.log(
  "Passed: Food category is additive and idempotent, preserves every existing rule and priority, and matches food titles without claiming grocery shopping.",
);

const oldRules = [
  {
    id: "routine",
    name: "Daily Routine",
    color: "#123456",
    keys: ["bath", "lunch", "coffee", "cooking", "utensil"],
  },
  { id: "custom", name: "Custom", color: "#654321", keys: ["CHICKEN", "keep me"] },
  { id: "other", name: "Other", color: "#000000", keys: [] },
];
const oldCopy = JSON.stringify(oldRules),
  organized = audit.withFoodCategory(oldRules);
assert.equal(JSON.stringify(oldRules), oldCopy);
assert.deepEqual(organized.find((c) => c.id === "routine").keys, ["bath", "utensil"]);
assert.deepEqual(organized.find((c) => c.id === "custom").keys, ["keep me"]);
assert.equal(organized.find((c) => c.id === "routine").color, "#123456");
for (const title of ["Lunch", "Coffee", "Cooking chicken", "Fish fry", "Chai"])
  assert.equal(audit.categorizeEventTitle(title, organized).id, "food");
assert.strictEqual(audit.withFoodCategory(organized), organized);
console.log(
  "Passed: legacy food keywords move from routine/custom categories without deleting unrelated keywords or mutating saved inputs.",
);

const preJosh = required.filter((c) => c.id !== "josh_talks");
const preJoshCopy = JSON.stringify(preJosh),
  josh = audit.withJoshTalksCategory(preJosh);
assert.equal(JSON.stringify(preJosh), preJoshCopy);
assert.deepEqual(
  josh.filter((c) => c.id !== "josh_talks"),
  preJosh,
);
assert.strictEqual(audit.withJoshTalksCategory(josh), josh);
for (const title of ["Joshtalks", "Josh Talks practice", "Josh Talk", "Josh-Talks session"])
  assert.equal(audit.categorizeEventTitle(title, josh).id, "josh_talks");
const editedJosh = josh.map((c) =>
  c.id === "josh_talks"
    ? { ...c, name: "Joshtalks", keys: ["my own phrase"], color: "#123456" }
    : c,
);
assert.strictEqual(audit.withJoshTalksCategory(editedJosh), editedJosh);
console.log(
  "Passed: additive Josh Talks category, matching variants, immutable existing rules and preserved explicit edits.",
);

const legacyProjects = required.filter((c) => c.id !== "projects"),
  projectsSnapshot = JSON.stringify(legacyProjects);
const projects = audit.withProjectsCategory(legacyProjects);
assert.equal(JSON.stringify(legacyProjects), projectsSnapshot);
assert.deepEqual(
  projects.filter((c) => c.id !== "projects"),
  legacyProjects,
);
assert.strictEqual(audit.withProjectsCategory(projects), projects);
for (const title of [
  "Chaptapp React Native",
  "Flutter - Expense Tracker",
  "Real-Time Stock Market App",
  "Subscription-Management-App React Native",
  "LMS SaaS App",
  "Full Stack Systems Architecture WebApp",
  "Sweet Bite (HTML, CSS & JavaScript",
  "GO - CLI",
  "Feasto App",
  "Real Estate App",
  "Zonomo Designing",
  "drivora — production-grade self-drive car rental platformsvg",
  "expo ecommerce app",
  "mfapi fetch",
])
  assert.equal(audit.categorizeEventTitle(title, projects).id, "projects", title);
assert.equal(audit.categorizeEventTitle("Project Chaptapp React Native", projects).id, "projects");
assert.equal(audit.categorizeEventTitle("Unlisted project", projects).id, "study_work");
assert.equal(audit.categorizeEventTitle("GO for a walk", projects).id, "other");
const customProject = projects.map((c) =>
  c.id === "projects" ? { ...c, name: "Project", keys: ["mine"], color: "#123456" } : c,
);
assert.strictEqual(audit.withProjectsCategory(customProject), customProject);
console.log(
  "Passed: all 14 project names, explicit-name priority, no generic GO/project capture, idempotent additive migration and preserved existing edits.",
);

assert.equal(
  combine(legacyProjects)[0].id,
  "projects",
  "First local migration keeps specific named projects ahead of general rules",
);

const withoutInstaa = required.filter((c) => c.id !== "instaa"),
  instaa = audit.withInstaaCategory(withoutInstaa);
assert.deepEqual(
  instaa.filter((c) => c.id !== "instaa"),
  withoutInstaa,
);
assert.strictEqual(audit.withInstaaCategory(instaa), instaa);
assert.equal(audit.categorizeEventTitle("INSTAA", instaa).id, "instaa");
for (const title of ["Instaa", "instaa", "INSTAA scrolling", "my INSTAA"])
  assert.equal(audit.categorizeEventTitle(title, instaa).id, "social");
assert.equal(audit.categorizeEventTitle(" INSTAA ", instaa).id, "instaa");
console.log(
  "Passed uppercase exact INSTAA title matching without changing lowercase/mixed-case or longer title rules.",
);

const { timeAuditKeywordOverlaps, validTimeAuditCategories } = load("lib/timeAuditPreferences.ts");
assert.equal(
  timeAuditKeywordOverlaps(instaa).some((row) => row.keyword.toLowerCase() === "instaa"),
  false,
);
assert(validTimeAuditCategories(instaa));
assert(!validTimeAuditCategories([{ ...instaa[0], matchMode: "invalid" }]));
assert.equal(
  timeAuditKeywordOverlaps([
    { ...instaa[0], id: "one" },
    { ...instaa[0], id: "two" },
  ]).length,
  1,
);
console.log(
  "Passed: exact-case rules do not produce false shared-keyword warnings with normal keywords; same-mode duplicates remain visible.",
);

const beforeIsac = required.filter((c) => c.id !== "isac"),
  isacCopy = JSON.stringify(beforeIsac),
  isac = audit.withIsacCategory(beforeIsac);
assert.equal(JSON.stringify(beforeIsac), isacCopy);
assert.deepEqual(
  isac.filter((c) => c.id !== "isac"),
  beforeIsac,
);
assert.strictEqual(audit.withIsacCategory(isac), isac);
for (const title of ["ISAC", "Isac", "isac session"])
  assert.equal(audit.categorizeEventTitle(title, isac).id, "isac");
const customIsac = isac.map((c) =>
  c.id === "isac" ? { ...c, keys: ["my session"], color: "#123456" } : c,
);
assert.strictEqual(audit.withIsacCategory(customIsac), customIsac);
console.log(
  "Passed additive ISAC category, case-insensitive keyword matching and preserved custom rules.",
);

const beforeMf = required.filter((c) => c.id !== "mf360"),
  mfSnapshot = JSON.stringify(beforeMf),
  mf = audit.withMf360Category(beforeMf);
assert.equal(JSON.stringify(beforeMf), mfSnapshot);
assert.deepEqual(
  mf.filter((c) => c.id !== "mf360"),
  beforeMf,
);
assert.strictEqual(audit.withMf360Category(mf), mf);
for (const title of ["MF360", "mf360 task", "Building MF360 project"])
  assert.equal(audit.categorizeEventTitle(title, mf).id, "mf360");
assert(
  mf.find((c) => c.id === "study_work").keys.includes("mf360"),
  "Existing Study / Work keywords preserved",
);
const editedMf = mf.map((c) =>
  c.id === "mf360" ? { ...c, keys: ["custom mf"], color: "#123456" } : c,
);
assert.strictEqual(audit.withMf360Category(editedMf), editedMf);
console.log(
  "Passed MF360-specific priority, case-insensitive matching, immutable existing rules and preserved explicit edits.",
);
