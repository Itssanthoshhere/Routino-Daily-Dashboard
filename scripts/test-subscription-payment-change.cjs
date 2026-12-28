const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const m = { exports: {} };
new Function(
  "module",
  "exports",
  ts.transpileModule(fs.readFileSync("lib/subscriptionPaymentChange.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText,
)(m, m.exports);
const { subscriptionPaymentChange: compare } = m.exports;
const row = (date, amount, rowId = date) => ({
  date,
  amount,
  rowId,
  journal: "synthetic",
  notes: "",
});
const base = {
  id: "synthetic-music",
  name: "Example Music",
  amount: 59,
  currency: "INR",
  cycle: "monthly",
  status: "active",
  category: "Music",
  notes: "",
  renewalDate: "",
};
const today = "2026-12-01";
const plan = {
  ...base,
  payments: [
    row("2026-11-15", 69),
    row("2026-08-15", 59),
    row("2026-10-15", 69),
    row("2026-09-15", 59),
  ],
};
const original = JSON.stringify(plan);
const change = compare(plan, today);
assert.equal(change.current.amount, 69);
assert.equal(change.previous.amount, 59);
assert.equal(change.difference, 10);
assert.equal(change.firstRecordedDate, "2026-10-15");
assert.equal(change.current.date, "2026-11-15");
assert.equal(change.previous.date, "2026-09-15");
assert.equal(JSON.stringify(plan), original, "saved plan and payment order must remain unchanged");
assert.equal(
  compare({ ...base, payments: [row("2026-09-01", 69), row("2026-10-01", 59)] }, today).difference,
  -10,
);
assert.equal(
  compare(
    { ...plan, payments: [...plan.payments, row("2026-11-15", 69, "duplicate-source")] },
    today,
  ).difference,
  10,
);
assert.equal(
  compare({ ...plan, payments: [...plan.payments, row("2026-11-20", 29)] }, today),
  null,
  "ambiguous latest month must not invent a single rate",
);
assert.equal(
  compare({ ...base, payments: [row("2026-10-01", 59), row("2026-11-01", 59)] }, today),
  null,
);
assert.equal(compare({ ...base, payments: [row("2026-11-01", 59)] }, today), null);
for (const cycle of ["unknown", "yearly", "quarterly", "bundled", "one-time"])
  assert.equal(compare({ ...plan, cycle }, today), null);
assert.equal(
  compare(
    {
      ...plan,
      priceHistory: [{ date: "2026-01-01", amount: 5, currency: "USD", cycle: "monthly" }],
    },
    today,
  ),
  null,
);
assert.equal(
  compare(
    {
      ...plan,
      priceHistory: [{ date: "2026-01-01", amount: 599, currency: "INR", cycle: "yearly" }],
    },
    today,
  ),
  null,
);
const invalid = [
  row("2026-02-30", 99),
  row("2027-01-01", 99),
  row("2026-12-01", NaN),
  row("2026-11-20", -10),
  row("2026-11-20", 0),
  row("2026-11-20", 0.004),
];
assert.equal(compare({ ...plan, payments: [...plan.payments, ...invalid] }, today).difference, 10);
assert.equal(
  compare({ ...base, payments: [], billingHistory: plan.payments }, today).difference,
  10,
);
assert.equal(
  compare({ ...base, payments: [row("2026-10-01", 10.1), row("2026-11-01", 10.2)] }, today)
    .difference,
  0.1,
);
assert.equal(
  compare({ ...base, payments: [row("2026-10-01", 0), row("2026-11-01", 10)] }, today),
  null,
  "zero receipts do not establish a previous paid rate",
);
console.log(
  "Passed: monthly payment increases/decreases, retained rate runs, duplicate-source observations, ambiguous months, cycle/currency guards, invalid/future/refund filtering, cents and immutable source data.",
);
