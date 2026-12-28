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
const { renewalEvidenceRows, reviewJournalEvidence, linkRenewalJournalEvidence } = load(
  "lib/renewalPaymentEvidence.ts",
);
const { isSubscription } = load("lib/subscriptionValidation.ts");
const { subscriptionExpenses } = load("lib/subscriptionExpenses.ts");
const today = "2026-12-01";
const payment = {
  date: "2026-11-23",
  amount: 69,
  journal: "Recorded payment",
  rowId: "manual",
  notes: "Renewal recorded by you",
};
const source = {
  id: "example",
  name: "Example Music",
  amount: 69,
  currency: "INR",
  cycle: "monthly",
  status: "active",
  category: "Music",
  notes: "Keep",
  renewalDate: "2026-12-23",
  lastPaidDate: payment.date,
  payments: [payment],
};
const other = { ...source, id: "other", name: "Other", payments: [] };
const row = {
  id: "row1",
  item: " Example  Music ",
  year: 2026,
  month: 11,
  day: 23,
  dateStr: "23-Nov-2026",
  amount: 69,
  category: "Entertainment",
  notes: "Verified successful payment",
};
const journals = {
  2026: {
    key: "2026",
    title: "2026 Journal",
    year: 2026,
    totalSpent: 69,
    totalIncome: 0,
    expenses: [row],
    journalSync: "fresh",
  },
};
const original = JSON.stringify([source, other, journals]);
const rows = renewalEvidenceRows(source, [source, other], journals, today);
assert.equal(rows.length, 1);
assert(rows[0].needsReview);
assert.equal(rows[0].candidates.length, 1);
const review = reviewJournalEvidence(source, payment.rowId, rows[0].candidates[0]);
assert.equal(JSON.stringify([source, other, journals]), original, "preview is immutable");
const linked = linkRenewalJournalEvidence([source, other], journals, review, today);
assert.deepEqual(linked[0].payments[0], {
  ...payment,
  journalEvidence: { journal: "2026", rowId: "row1" },
});
assert.strictEqual(linked[1], other);
assert.deepEqual(subscriptionExpenses(linked), subscriptionExpenses([source, other]));
assert(isSubscription(linked[0]));
assert.equal(JSON.stringify([source, other, journals]), original);
assert.equal(renewalEvidenceRows(linked[0], linked, journals, today)[0].needsReview, false);
assert.throws(() => linkRenewalJournalEvidence(linked, journals, review, today), /changed/);
assert.throws(
  () =>
    linkRenewalJournalEvidence([{ ...source, notes: "changed" }, other], journals, review, today),
  /changed/,
);
assert.throws(() => linkRenewalJournalEvidence([source, other], {}, review, today), /unavailable/);
for (const patch of [{ amount: 99 }, { item: "Other service" }, { day: 24 }]) {
  const changed = { 2026: { ...journals["2026"], expenses: [{ ...row, ...patch }] } };
  assert.throws(
    () => linkRenewalJournalEvidence([source, other], changed, review, today),
    /changed/,
  );
}
assert.throws(
  () =>
    linkRenewalJournalEvidence(
      [source, other],
      journals,
      { ...review, candidate: { ...review.candidate, amount: 999 } },
      today,
    ),
  /changed/,
);
const used = { ...other, payments: [{ ...payment, journal: "2026", rowId: "row1" }] };
assert.equal(renewalEvidenceRows(source, [source, used], journals, today)[0].candidates.length, 0);
assert.throws(
  () => linkRenewalJournalEvidence([source, used], journals, review, today),
  /already linked/,
);
for (const journalSync of ["stale", "unavailable"])
  assert.equal(
    renewalEvidenceRows(source, [source], { 2026: { ...journals["2026"], journalSync } }, today)[0]
      .candidates.length,
    0,
  );
assert.equal(
  renewalEvidenceRows({ ...source, currency: "USD" }, [source], journals, today)[0].candidates
    .length,
  0,
);
assert.equal(
  renewalEvidenceRows({ ...source, cycle: "bundled" }, [source], journals, today).length,
  0,
);
assert.equal(
  renewalEvidenceRows(
    {
      ...source,
      payments: [{ ...payment, notes: "Receipt: https://mail.google.com/mail/u/0/#all/abc_123" }],
    },
    [source],
    journals,
    today,
  )[0].needsReview,
  false,
);
assert.equal(
  renewalEvidenceRows(
    { ...source, payments: [{ ...payment, date: "2027-01-01" }] },
    [source],
    journals,
    today,
  ).length,
  0,
);
assert.equal(
  renewalEvidenceRows(linked[0], linked, {}, today)[0].needsReview,
  true,
  "unavailable source is recheck, not unlinked",
);
assert.throws(
  () =>
    linkRenewalJournalEvidence(
      [source],
      { 2026: { ...journals["2026"], expenses: [row, row] } },
      review,
      today,
    ),
  /ambiguous/,
);
assert(
  !isSubscription({
    ...source,
    payments: [{ ...payment, journalEvidence: { journal: "bad", rowId: "x" } }],
  }),
);
console.log(
  "Passed: immutable evidence previews, confirmed reference-only linking, unchanged totals, duplicate/stale/tampered/currency/source guards, receipt recognition and validated persistence.",
);
