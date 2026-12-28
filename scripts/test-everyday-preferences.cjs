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
  overviewWidgets,
  defaultDisplay,
  validWorkspacePreference,
  orderedOverview,
  reorderOverview,
  launchShortcut,
} = load("lib/workspacePreferences.ts");
const { workspaceValidationError } = load("lib/workspaceValidation.ts");
const { collectionDiff, mergeCollection } = load("lib/collectionChanges.ts");
assert(validWorkspacePreference(defaultDisplay));
assert(
  validWorkspacePreference({
    ...defaultDisplay,
    textSize: "larger",
    reduceMotion: true,
    contrast: "strong",
  }),
);
assert(!validWorkspacePreference({ ...defaultDisplay, textSize: "gigantic" }));
assert(!validWorkspacePreference({ ...defaultDisplay, reduceMotion: "true" }));
const initial = overviewWidgets.map((w) => w.id);
assert.deepEqual(orderedOverview([]), initial);
const partial = { id: "overview", order: ["scratchpad", "tasks"], hidden: ["mail-count"] };
assert(validWorkspacePreference(partial));
const order = orderedOverview([partial]);
assert.equal(order[0], "scratchpad");
assert.equal(order.length, overviewWidgets.length);
assert.equal(new Set(order).size, order.length);
assert.deepEqual(reorderOverview(order, "scratchpad", -1), order);
const moved = reorderOverview(order, "tasks", -1);
assert.equal(moved[0], "tasks");
assert.equal(order[0], "scratchpad");
assert(!validWorkspacePreference({ ...partial, order: ["tasks", "tasks"] }));
assert(!validWorkspacePreference({ ...partial, hidden: ["unknown"] }));
assert.equal(workspaceValidationError({ workspacePreferences: [defaultDisplay, partial] }), null);
assert.match(
  workspaceValidationError({ workspacePreferences: [defaultDisplay, defaultDisplay] }),
  /Invalid workspacePreferences/,
);
const remote = { ...defaultDisplay, contrast: "strong" };
const merged = mergeCollection([remote], [partial], collectionDiff([], [partial]));
assert.deepEqual(
  merged.find((r) => r.id === "display"),
  remote,
);
assert.equal(merged.length, 2);
assert.equal(launchShortcut("?action=capture"), "capture");
assert.equal(launchShortcut("?action=focus"), "focus");
assert.equal(launchShortcut("?action=delete"), null);
assert.equal(launchShortcut("?tab=tasks"), null);
const manifest = load("app/manifest.ts").default();
assert.equal(manifest.start_url, "/dashboard");
assert.deepEqual(
  manifest.shortcuts.map((item) => item.url),
  [
    "/dashboard?action=capture",
    "/dashboard?tab=tasks",
    "/dashboard?action=focus",
    "/dashboard?tab=saved",
  ],
);
console.log(
  "Passed: backward-compatible display defaults, safe preference validation, complete default widget set, partial-order completion, boundary-safe immutable reordering, hidden widget validation, unrelated preference preservation and non-destructive PWA launch URLs.",
);
