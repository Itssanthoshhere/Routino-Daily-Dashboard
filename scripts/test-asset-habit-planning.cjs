const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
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
const a = load("lib/assetPlanning.ts"),
  h = load("lib/habitTargets.ts");
const config = {
  method: "straight-line",
  cost: 1000,
  currency: "INR",
  acquiredDate: "2024-01-01",
  lifeYears: 2,
  residual: 100,
  annualRate: 20,
};
assert.equal(a.depreciationValue(config, "2023-01-01"), 1000);
assert.equal(a.depreciationValue(config, "2030-01-01"), 100);
assert.equal(
  a.depreciationValue({ ...config, method: "declining-balance", annualRate: 100 }, "2026-01-01"),
  100,
);
assert.equal(a.depreciationValue({ ...config, cost: NaN }, "2026-01-01"), null);
assert.equal(a.purchaseIsoDate("23-Sep-2026"), "2026-09-23");
assert.equal(a.purchaseIsoDate("31-Feb-2026"), "");
assert.equal(a.maskedIdentifier("12345678"), "••••5678");
assert.equal(a.maskedIdentifier("123"), "••••");
assert.equal(a.validAssetPlanning({}), true);
assert.equal(
  a.validAssetPlanning({
    identifiers: [{ id: "a", label: "Serial", value: "1234", masked: true }],
  }),
  true,
);
assert.equal(
  a.validAssetPlanning({ identifiers: [{ id: "a", label: "", value: "1234", masked: true }] }),
  false,
);
const habit = {
  id: "h",
  name: "Walk",
  icon: "x",
  streak: 2,
  completedDates: ["2026-11-13", "2026-11-16"],
  pauses: [{ id: "p", start: "2026-11-14", end: "2026-11-15", reason: "Travel" }],
};
const before = JSON.stringify(habit);
assert.equal(h.pauseAwareStreak(habit, "2026-11-17"), 2);
assert.equal(h.habitPaused(habit, "2026-11-15"), true);
assert.equal(h.habitPaused(habit, "2026-11-16"), false);
assert.equal(h.validHabitPlanning({}), true);
assert.equal(h.validHabitPlanning({ target: { frequency: "weekly", count: 8 } }), false);
assert.equal(h.validHabitPlanning({ completionNotes: { "2026-02-30": "note" } }), false);
assert.equal(h.validHabitPlanning({ completionNotes: { "2026-11-16": "Rested" } }), true);
const weekly = {
  ...habit,
  target: { frequency: "weekly", count: 3 },
  completedDates: ["2026-11-16", "2026-11-17", "2026-11-18"],
};
assert.equal(h.habitWeek(weekly, "2026-11-19").start, "2026-11-16");
assert.equal(h.habitWeek(weekly, "2026-11-19").met, true);
assert.equal(h.weeklyHabitStreak(weekly, "2026-11-19"), 1);
assert.equal(
  h.habitWeek({ ...weekly, pauses: [{ id: "p", start: "2026-11-16", reason: "" }] }, "2026-11-19")
    .count,
  0,
);
assert.equal(
  h.habitWeek({ ...weekly, pauses: [{ id: "p", start: "2026-11-16", reason: "" }] }, "2026-11-19")
    .excused,
  true,
);
assert.equal(JSON.stringify(habit), before, "Calculations must preserve saved histories");
(async () => {
  const first = await a.assetLinkId("private asset");
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.equal(first, await a.assetLinkId("private asset"));
  assert.notEqual(first, await a.assetLinkId("another asset"));
  console.log(
    "Passed: private asset links, valuation floors, identifiers, legacy validation, inclusive pauses, weekly targets, notes, and unchanged histories.",
  );
})();
