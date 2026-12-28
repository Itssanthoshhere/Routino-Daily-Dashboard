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
  budgetUsage,
  validSubscriptionBudget,
  validSharedExpense,
  outstandingShares,
  renewalQueue,
  parsePaymentCsv,
  matchingPlan,
  reconcilePayments,
  paymentAlreadyRecorded,
} = load("lib/subscriptionPlanning.ts");
const { isSubscription } = load("lib/subscriptionValidation.ts");
const { workspaceValidationError } = load("lib/workspaceValidation.ts");
const { subscriptionBudgetStatus } = load("lib/subscriptionPlanning.ts");
assert.deepEqual(subscriptionBudgetStatus(80, 100), {
  state: "within",
  remaining: 20,
  percent: 80,
  barPercent: 80,
});
assert.equal(subscriptionBudgetStatus(89.99, 100).state, "within");
assert.equal(subscriptionBudgetStatus(90, 100).state, "near");
assert.deepEqual(subscriptionBudgetStatus(100, 100), {
  state: "at-limit",
  remaining: 0,
  percent: 100,
  barPercent: 100,
});
assert.deepEqual(subscriptionBudgetStatus(125, 100), {
  state: "over",
  remaining: -25,
  percent: 125,
  barPercent: 100,
});
assert.deepEqual(subscriptionBudgetStatus(0, 0), {
  state: "at-limit",
  remaining: 0,
  percent: null,
  barPercent: 0,
});
assert.deepEqual(subscriptionBudgetStatus(1, 0), {
  state: "over",
  remaining: -1,
  percent: null,
  barPercent: 100,
});
assert.deepEqual(subscriptionBudgetStatus(10, undefined), {
  state: "unset",
  remaining: null,
  percent: null,
  barPercent: 0,
});
assert.equal(
  subscriptionBudgetStatus(0.1 + 0.2, 0.3).state,
  "at-limit",
  "floating-point residue must not show an overage",
);
assert.equal(
  subscriptionBudgetStatus(100 / 12, 10).remaining,
  1.67,
  "round the combined monthly estimate to displayed cents",
);
assert.equal(
  subscriptionBudgetStatus(10.075, 10.08).state,
  "at-limit",
  "fractional monthly estimates must agree with displayed money rounding",
);
const plan = {
  id: "p",
  name: "Netflix",
  amount: 199,
  currency: "INR",
  cycle: "monthly",
  renewalDate: "2026-11-25",
  status: "active",
  category: "Video",
  notes: "Existing notes",
  documents: [],
};
const usd = { ...plan, id: "usd", name: "USD plan", amount: 12, currency: "USD", cycle: "yearly" };
const original = JSON.stringify([plan, usd]);
const estimatePlans = [
  {
    ...plan,
    amount: 120,
    cycle: "yearly",
    payments: [
      { date: "2026-11-01", amount: 9999, journal: "synthetic", rowId: "paid", notes: "" },
    ],
  },
  { ...plan, id: "quarterly", amount: 30, cycle: "quarterly" },
  { ...plan, id: "paused", amount: 999, status: "paused" },
];
const estimateBefore = JSON.stringify(estimatePlans);
assert.equal(
  budgetUsage(estimatePlans, []).find((row) => row.currency === "INR").monthly,
  20,
  "monthly equivalents use active plan rates, not actual receipts or paused plans",
);
assert.equal(
  JSON.stringify(estimatePlans),
  estimateBefore,
  "budget estimates must not rewrite saved plans or payments",
);
const usage = budgetUsage(
  [
    plan,
    usd,
    { ...plan, id: "bundle", cycle: "bundled", amount: 1729 },
    { ...plan, id: "cancel", status: "cancelled" },
  ],
  [{ id: "INR", monthlyLimit: 150 }],
);
assert.equal(usage.find((r) => r.currency === "INR").monthly, 199);
assert.equal(usage.find((r) => r.currency === "USD").monthly, 1);
assert.equal(usage.find((r) => r.currency === "INR").limit, 150);
assert(validSubscriptionBudget({ id: "USD", monthlyLimit: 19.99 }));
assert(validSubscriptionBudget({ id: "INR", monthlyLimit: 0 }));
for (const limit of [-1, NaN, 1.001])
  assert(!validSubscriptionBudget({ id: "USD", monthlyLimit: limit }));
assert.match(
  workspaceValidationError({ subscriptionBudgets: [{ id: "JPY", monthlyLimit: 100 }] }),
  /Invalid subscriptionBudgets/,
);
assert.equal(
  renewalQueue(
    [
      plan,
      { ...plan, id: "overdue", renewalDate: "2026-11-01" },
      { ...plan, id: "far", renewalDate: "2027-01-01" },
      { ...plan, id: "paused", status: "paused" },
      { ...plan, id: "bundle", cycle: "bundled" },
    ],
    "2026-11-19",
  )
    .map((r) => r.subscription.id)
    .join(","),
  "overdue,p",
);
const expense = {
  id: "share",
  date: "2026-11-19",
  currency: "INR",
  total: 199,
  paidBy: "Me",
  shares: [
    { person: "Me", amount: 99, settled: false },
    { person: "Friend", amount: 100, settled: false },
  ],
};
assert(validSharedExpense(expense));
assert.equal(outstandingShares(expense), 100);
assert.equal(
  outstandingShares({ ...expense, shares: expense.shares.map((s) => ({ ...s, settled: true })) }),
  0,
);
assert(isSubscription({ ...plan, sharedExpenses: [expense] }));
for (const change of [
  { total: 200 },
  { paidBy: "Other" },
  { shares: [expense.shares[0], { ...expense.shares[1], person: " me " }] },
  { shares: [{ person: "Me", amount: NaN, settled: false }] },
])
  assert(!validSharedExpense({ ...expense, ...change }));
const rows = parsePaymentCsv(
  'name,date,amount,currency,reference\r\n"Netflix",2026-11-19,199,INR,r1\r\n"Other, with ""quotes""",2026-11-20,2.50,USD,r2',
);
assert.equal(rows[1].name, 'Other, with "quotes"');
assert.equal(matchingPlan(rows[0], [plan]), "p");
assert.equal(matchingPlan(rows[0], [plan, { ...plan, id: "ambiguous" }]), "");
assert.equal(matchingPlan(rows[0], [{ ...plan, currency: "USD" }]), "");
assert.equal(matchingPlan(rows[0], [{ ...plan, cycle: "bundled" }]), "");
for (const csv of [
  "name,date,amount,currency\nNetflix,2026-02-30,199,INR",
  "name,date,amount,currency\nNetflix,2026-11-19,-1,INR",
  "name,date,amount,currency\nNetflix,2026-11-19,1.001,INR",
  "name,date,amount,currency\nNetflix,2026-11-19,,INR",
  "name,date,amount,currency\nNetflix,2026-11-19,199,JPY",
  "name,date\nNetflix,2026-11-19",
  'name,date,amount,currency\n"unclosed',
])
  assert.throws(() => parsePaymentCsv(csv));
const invoice = {
  date: "2026-10-19",
  periodStart: "2026-10-19",
  periodEnd: "2026-11-18",
  amount: 199,
  subtotal: 168.64,
  tax: 30.36,
  source: "Netflix invoice",
};
const before = [{ ...plan, billingHistory: [invoice], sharedExpenses: [expense] }, usd];
const next = reconcilePayments(before, [
  { payment: rows[0], subscriptionId: "p" },
  { payment: rows[0], subscriptionId: "p" },
]);
assert.equal(next[0].payments.length, 2);
assert.equal(
  next[0].payments.reduce((sum, p) => sum + p.amount, 0),
  398,
);
assert.deepEqual(next[0].billingHistory, [invoice]);
assert.deepEqual(next[0].sharedExpenses, [expense]);
assert.strictEqual(next[1], usd);
assert.equal(next[0].notes, plan.notes);
assert.equal(next[0].renewalDate, plan.renewalDate);
assert.equal(before[0].payments, undefined);
assert(isSubscription(next[0]));
assert(paymentAlreadyRecorded(rows[0], next[0]));
assert.strictEqual(reconcilePayments(next, [{ payment: rows[0], subscriptionId: "p" }]), next);
assert.throws(() => reconcilePayments([plan], [{ payment: rows[1], subscriptionId: "p" }]));
assert.equal(JSON.stringify([plan, usd]), original);
console.log(
  "Passed: currency-separated budget limits, renewal review window, valid cent-exact shared splits and reimbursement totals, CSV quoting/validation, explicit unambiguous matching, duplicate/reimport protection, invoice preservation and unchanged unrelated plans.",
);
