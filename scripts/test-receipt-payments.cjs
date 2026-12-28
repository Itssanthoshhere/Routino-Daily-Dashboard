const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
function loader(mocks = {}) {
  const cache = {};
  return function load(file) {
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
    )(
      (name) =>
        name in mocks
          ? mocks[name]
          : name.startsWith("@/")
            ? load(name.slice(2) + ".ts")
            : require(name),
      m,
      m.exports,
    );
    return m.exports;
  };
}
const load = loader(),
  { receiptRecharge, receiptSubscription } = load("lib/receiptPayments.ts"),
  { recordedPayments } = load("lib/monthlySpending.ts");
const receipt = {
  id: "abc123",
  subject: "Payment received",
  from: "sender",
  receivedOn: "2026-11-20",
  snippet: "Receipt preview",
};
const review = { receipt, date: "2026-11-19", amount: 199, kind: "plan", subscriptionId: "s" };
const recharge = receiptRecharge(review, [], []);
assert.equal(recharge.date, "2026-11-19");
assert.equal(recharge.id, "gmail:abc123");
assert.equal(recharge.status, "success");
assert.equal(recharge.paidByOther, false);
assert.throws(() => receiptRecharge(review, [recharge], []));
assert.throws(() => receiptRecharge(review, [{ ...recharge, id: "existing" }], []));
assert.throws(() => receiptRecharge(review, [], [recharge.id]));
for (const patch of [
  { date: "2026-02-30" },
  { amount: 0 },
  { amount: NaN },
  { amount: 1.001 },
  { receipt: { ...receipt, id: "../../bad" } },
])
  assert.throws(() => receiptRecharge({ ...review, ...patch }, [], []));
const subscription = {
  id: "s",
  name: "Service",
  amount: 99,
  currency: "INR",
  cycle: "monthly",
  renewalDate: "2026-12-01",
  status: "active",
  category: "Other",
  notes: "Keep",
  billingHistory: [
    {
      date: "2026-10-19",
      amount: 99,
      subtotal: 99,
      tax: 0,
      periodStart: "2026-10-19",
      periodEnd: "2026-11-18",
      source: "Invoice",
    },
  ],
};
const unrelated = { ...subscription, id: "other", billingHistory: [] };
const snapshot = JSON.stringify(subscription);
const saved = receiptSubscription(review, [subscription, unrelated]);
assert.equal(saved[0].payments.length, 2);
assert.deepEqual(saved[0].billingHistory, subscription.billingHistory);
assert.equal(
  recordedPayments([saved[0]], { plan: null, records: [], deletedIds: [] }).reduce(
    (sum, p) => sum + p.amount,
    0,
  ),
  298,
);
assert.equal(saved[1], unrelated);
assert.equal(JSON.stringify(subscription), snapshot);
assert.throws(() => receiptSubscription(review, saved));
assert.throws(() =>
  receiptSubscription({ ...review, receipt: { ...receipt, id: "different" } }, saved),
);
assert.throws(() => receiptSubscription({ ...review, subscriptionId: "missing" }, saved));
const legacy = receiptSubscription(review, [
  { ...subscription, billingHistory: [], lastPaidDate: "2026-10-01" },
]);
assert.equal(legacy[0].payments.length, 2);
console.log(
  "Passed: explicit receipt payment dates/amounts, duplicate and removed-receipt guards, input validation, preserved legacy invoice/last-paid totals, untouched subscriptions and immutable sources.",
);
(async () => {
  const json = (body, options = {}) => ({
    body,
    status: options.status || 200,
    headers: options.headers,
  });
  const mocks = {
    "next/server": { NextResponse: { json } },
    "@/lib/auth": { auth: async () => ({ user: { email: "Owner@example.test" } }) },
  };
  let calls = [];
  const route = loader({
    ...mocks,
    "@/lib/google": {
      googleFetch: async (url) => {
        calls.push(url);
        return {
          ok: true,
          json: async () =>
            url.includes("/messages?")
              ? { messages: [{ id: "abc123" }], nextPageToken: "next" }
              : {
                  snippet: "preview",
                  payload: {
                    headers: [
                      { name: "Subject", value: "Receipt" },
                      { name: "From", value: "Sender" },
                    ],
                  },
                },
        };
      },
    },
  })("app/api/mail/receipts/route.ts");
  const result = await route.GET(new Request("https://test/api/mail/receipts?kind=recharge"));
  assert.equal(result.status, 200);
  assert.equal(result.body.account, "owner@example.test");
  assert.equal(result.body.receipts[0].subject, "Receipt");
  assert.equal(result.headers["Cache-Control"], "private, no-store");
  assert(new URL(calls[0]).searchParams.get("q").includes("newer_than:1y airtel"));
  assert(calls[1].includes("format=metadata"));
  assert(!calls.some((url) => url.includes("/attachments")));
  const count = calls.length;
  assert.equal(
    (await route.GET(new Request("https://test/api/mail/receipts?kind=invalid"))).status,
    400,
  );
  assert.equal(calls.length, count);
  const denied = loader({
    ...mocks,
    "@/lib/auth": { auth: async () => null },
    "@/lib/google": {
      googleFetch: () => {
        throw Error("must not call");
      },
    },
  })("app/api/mail/receipts/route.ts");
  assert.equal(
    (await denied.GET(new Request("https://test/api/mail/receipts?kind=recharge"))).status,
    401,
  );
  const failed = loader({
    ...mocks,
    "@/lib/google": { googleFetch: async () => ({ ok: false, status: 403 }) },
  })("app/api/mail/receipts/route.ts");
  assert.equal(
    (await failed.GET(new Request("https://test/api/mail/receipts?kind=subscription"))).status,
    403,
  );
  console.log(
    "Passed: receipt API authentication, fixed bounded Gmail queries, metadata-only reads, private uncached response, invalid-category rejection and provider failures. No live Gmail calls.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

const { receiptQuery, suggestReceipt } = load("lib/receiptSearch.ts");
assert(
  receiptQuery("subscription", {
    service: "Apple Music",
    from: "2026-11-01",
    to: "2026-11-20",
    offset: -330,
  }).includes('"Apple Music"'),
);
const bounded = receiptQuery("recharge", { from: "2026-11-01", to: "2026-11-20", offset: -330 });
assert(bounded.includes(`after:${Date.parse("2026-10-31T18:30:00Z") / 1000 - 1}`));
assert(bounded.includes(`before:${Date.parse("2026-11-20T18:30:00Z") / 1000}`));
assert(!bounded.includes("newer_than"));
for (const filters of [
  { service: 'apple" OR from:evil' },
  { from: "2026-02-30" },
  { from: "2026-11-20", to: "2026-11-01" },
  { offset: 9999 },
])
  assert.throws(() => receiptQuery("subscription", filters));
assert.deepEqual(
  suggestReceipt({
    ...receipt,
    subject: "Receipt for ₹199",
    snippet: "Payment date: 2026-11-19, paid ₹199",
  }),
  { amount: 199, currency: "INR", date: "2026-11-19" },
);
assert.deepEqual(
  suggestReceipt({ ...receipt, subject: "USD 9.99", snippet: "Charged on 19 November 2026" }),
  { amount: 9.99, currency: "USD", date: "2026-11-19" },
);
assert.deepEqual(
  suggestReceipt({
    ...receipt,
    subject: "Invoice ₹199 plus ₹10 tax",
    snippet: "Received 2026-11-20",
  }),
  {},
);
assert.deepEqual(
  suggestReceipt({ ...receipt, subject: "No payment amount", snippet: "Renewal date: 2026-11-20" }),
  {},
);
assert.equal(suggestReceipt({ ...receipt, subject: "₹199.999", snippet: "" }).amount, undefined);
const existingRecharge = { ...recharge, id: "journal-recharge", notes: "Original journal note" };
const linkedRecharge = receiptRecharge(
  { ...review, targetPaymentId: existingRecharge.id },
  [existingRecharge],
  [],
);
assert.equal(linkedRecharge.id, existingRecharge.id);
assert.equal(linkedRecharge.amount, existingRecharge.amount);
assert(linkedRecharge.notes.startsWith(existingRecharge.notes));
assert(linkedRecharge.notes.includes("mail.google.com"));
assert.throws(() =>
  receiptRecharge({ ...review, targetPaymentId: existingRecharge.id }, [linkedRecharge], []),
);
assert.throws(() =>
  receiptRecharge(
    { ...review, targetPaymentId: existingRecharge.id, amount: 1 },
    [existingRecharge],
    [],
  ),
);
assert.throws(() =>
  receiptRecharge(
    { ...review, targetPaymentId: existingRecharge.id },
    [{ ...existingRecharge, status: "failed" }],
    [],
  ),
);
const invoiceReview = {
  ...review,
  date: "2026-10-19",
  amount: 99,
  targetPaymentId: "s:2026-10-19",
};
const linkedInvoice = receiptSubscription(invoiceReview, [subscription])[0];
assert.equal(linkedInvoice.payments, undefined);
assert.equal(
  recordedPayments([linkedInvoice], { plan: null, records: [], deletedIds: [] })[0].amount,
  99,
);
assert(linkedInvoice.billingHistory[0].source.includes("mail.google.com"));
assert.throws(() => receiptSubscription(invoiceReview, [linkedInvoice]));
const explicitService = {
  ...subscription,
  payments: [{ date: "2026-11-19", amount: 199, journal: "2026", rowId: "r1", notes: "Keep me" }],
};
const linkedExplicit = receiptSubscription(
  { ...review, targetPaymentId: "journal:2026:r1:199:INR" },
  [explicitService],
)[0];
assert.equal(linkedExplicit.payments.length, 1);
assert(linkedExplicit.payments[0].notes.startsWith("Keep me"));
assert.equal(linkedExplicit.payments[0].amount, 199);
const legacyService = { ...subscription, billingHistory: [], lastPaidDate: "2026-10-19" };
const linkedLegacy = receiptSubscription(invoiceReview, [legacyService])[0];
assert(linkedLegacy.notes.includes("mail.google.com"));
assert.equal(
  recordedPayments([linkedLegacy], { plan: null, records: [], deletedIds: [] })[0].amount,
  99,
);
const { paymentPriceChanges } = load("lib/paymentPriceChanges.ts");
const priceRows = [
  { ...existingRecharge, id: "before", date: "2026-10-19", amount: 99 },
  existingRecharge,
  { ...existingRecharge, id: "failed-price", date: "2026-11-20", amount: 999, status: "failed" },
];
const priceSnapshot = JSON.stringify(priceRows);
const priceFlag = paymentPriceChanges(priceRows);
assert.equal(priceFlag.length, 1);
assert.equal(priceFlag[0].difference, 100);
assert.equal(JSON.stringify(priceRows), priceSnapshot);
assert.equal(
  paymentPriceChanges([...priceRows, { ...existingRecharge, id: "same-day", amount: 299 }]).length,
  0,
);
assert.equal(
  paymentPriceChanges([
    { ...existingRecharge, amount: 99 },
    { ...existingRecharge, id: "older", date: "2026-10-19", amount: 199 },
  ]).length,
  0,
);
assert.equal(
  paymentPriceChanges(
    [],
    [
      {
        ...explicitService,
        payments: [
          ...explicitService.payments,
          { date: "2026-10-19", amount: 99, journal: "2026", rowId: "older", notes: "" },
        ],
      },
    ],
  )[0].currency,
  "INR",
);
console.log(
  "Passed: service/date search filters, timezone boundaries, conservative suggestions, receipt linking across journal/invoice/legacy payment sources without changing totals, stale/duplicate link rejection and comparable price-change flags.",
);
