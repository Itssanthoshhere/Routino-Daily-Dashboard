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
const { subscriptionRateReview, applySubscriptionRateReview } = load(
  "lib/subscriptionRateUpdate.ts",
);
const { isSubscription } = load("lib/subscriptionValidation.ts");
const today = "2026-12-01";
const payment = (date, amount) => ({
  date,
  amount,
  journal: "Synthetic journal",
  rowId: date,
  notes: "Receipt preserved",
});
const source = {
  id: "example",
  name: "Example Music",
  amount: 59,
  currency: "INR",
  cycle: "monthly",
  status: "active",
  category: "Music",
  notes: "Keep these notes",
  renewalDate: "2026-12-23",
  startDate: "2025-01-01",
  lastPaidDate: "2026-11-23",
  payments: [payment("2026-11-23", 69)],
  priceHistory: [{ date: "2026-01-01", amount: 59, currency: "INR", cycle: "monthly" }],
  documents: [],
  lastUsedDate: "2026-11-24",
};
const other = { ...source, id: "other", name: "Other plan", amount: 9 };
const original = JSON.stringify([source, other]);
const preview = subscriptionRateReview(source, today);
assert(preview, "one unambiguous monthly payment can be reviewed");
assert.equal(preview.before, 59);
assert.equal(preview.after, 69);
assert.equal(preview.annualBefore, 708);
assert.equal(preview.annualAfter, 828);
assert.equal(preview.paymentDate, "2026-11-23");
assert.equal(
  JSON.stringify([source, other]),
  original,
  "preview alone must not change any records",
);
const result = applySubscriptionRateReview([source, other], preview, today);
assert.equal(result[0].amount, 69);
assert.strictEqual(result[1], other);
for (const key of Object.keys(source).filter((key) => !["amount", "priceHistory"].includes(key)))
  assert.deepEqual(result[0][key], source[key], `preserve ${key}`);
assert.deepEqual(result[0].priceHistory, [
  ...source.priceHistory,
  { date: today, amount: 69, currency: "INR", cycle: "monthly" },
]);
assert(isSubscription(result[0]));
assert.equal(JSON.stringify([source, other]), original);
assert.equal(
  subscriptionRateReview(result[0], today),
  null,
  "matching rates must not offer another update",
);
assert.throws(
  () => applySubscriptionRateReview(result, preview, today),
  /changed/,
  "double confirmation must not append a second history entry",
);
for (const patch of [
  { amount: 60 },
  { notes: "Edited elsewhere" },
  { status: "paused" },
  { payments: [...source.payments, payment("2026-12-01", 79)] },
  { priceHistory: [] },
])
  assert.throws(
    () => applySubscriptionRateReview([{ ...source, ...patch }, other], preview, today),
    /changed/,
  );
assert.throws(() => applySubscriptionRateReview([other], preview, today), /changed/);
assert.throws(
  () => applySubscriptionRateReview([source, other], { ...preview, after: 999 }, today),
  /changed/,
  "tampered preview must be rejected",
);
assert.throws(() => applySubscriptionRateReview([source, other], preview, "invalid"), /changed/);
const changedOther = { ...other, notes: "New unrelated edit" };
assert.strictEqual(
  applySubscriptionRateReview([source, changedOther], preview, today)[1],
  changedOther,
  "confirm must preserve latest unrelated edits",
);
for (const cycle of ["bundled", "unknown", "yearly", "quarterly", "one-time"])
  assert.equal(subscriptionRateReview({ ...source, cycle }, today), null);
for (const status of ["paused", "cancelled", "completed", "unconfirmed"])
  assert.equal(subscriptionRateReview({ ...source, status }, today), null);
assert.equal(subscriptionRateReview({ ...source, payments: [] }, today), null);
assert.equal(
  subscriptionRateReview(
    { ...source, payments: [...source.payments, payment("2026-11-24", 49)] },
    today,
  ),
  null,
  "mixed amounts in the latest month need manual review",
);
assert.equal(
  subscriptionRateReview(
    {
      ...source,
      priceHistory: [{ date: "2026-01-01", amount: 5, currency: "USD", cycle: "monthly" }],
    },
    today,
  ),
  null,
);
assert.equal(
  subscriptionRateReview({ ...source, payments: [payment("2027-01-01", 99)] }, today),
  null,
);
const free = { ...source, amount: 0, priceHistory: [] };
assert.equal(subscriptionRateReview(free, today).before, 0);
const decrease = { ...source, amount: 79 };
assert.equal(
  applySubscriptionRateReview([decrease], subscriptionRateReview(decrease, today), today)[0].amount,
  69,
);
console.log(
  "Passed: preview-only immutability, explicit guarded confirmation, rate history, preserved payments/metadata/unrelated edits, duplicate/stale/tampered review rejection, cycle/currency/status guards and increases/decreases/free baselines.",
);
