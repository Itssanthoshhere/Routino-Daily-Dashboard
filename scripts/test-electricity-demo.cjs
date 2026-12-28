const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript"),
  m = { exports: {} };
new Function(
  "exports",
  ts.transpileModule(fs.readFileSync("lib/electricityDemo.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText,
)(m.exports);
const calc = m.exports.electricityDemo;
for (const people of [1, 2, 3, 4]) assert.equal(calc("108", people).share, 60 / people);
assert.deepEqual(calc("140", 3, "100", "10", "8"), {
  dailyUnits: 4,
  forecastCost: 960,
  share: 320,
});
assert.equal(calc("101", 3).share, 2.5);
assert.equal(calc("140", 2, "100", "5", "8").forecastCost, 1920);
assert.equal(calc("140", 2, "120", "10", "8").forecastCost, 480);
assert.equal(calc("140", 2, "100", "10", "0").share, 0);
assert.equal(calc("100", 4).share, 0);
for (const args of [
  ["", 2],
  ["99", 2],
  ["108", 0],
  ["140", 2, "100", "0", "8"],
  ["140", 2, "100", "-1", "8"],
  ["140", 2, "100", "10", "-1"],
  ["140", 2, "", "10", "8"],
  ["Infinity", 2],
])
  assert.equal(calc(...args), null);
console.log(
  "Passed: editable readings/days/rate, all equal splits, decimal precision, zero usage/rate and invalid-input rejection.",
);
