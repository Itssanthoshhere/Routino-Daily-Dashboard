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
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
  )(
    (name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
    module,
    module.exports,
  );
  return module.exports;
}
const {
  validSubscriptionFollowUp: v,
  duplicateServicePairs: p,
  expiryCountdown: c,
} = load("lib/subscriptionFollowUp.ts");
const { isSubscription } = load("lib/subscriptionValidation.ts");
const base = {
  id: "a",
  name: "Netflix",
  amount: 199,
  currency: "INR",
  cycle: "monthly",
  renewalDate: "2026-11-25",
  status: "active",
  category: "Streaming",
  notes: "saved",
  payments: [{ date: "2026-10-25", amount: 199, journal: "original", rowId: "1", notes: "" }],
};
const original = JSON.stringify(base);
assert(v({}));
assert(isSubscription(base));
const entry = {
  id: "e",
  kind: "refund",
  date: "2026-11-19",
  amount: 199,
  currency: "INR",
  reference: "R1",
  notes: "",
};
assert(v({ cancellationFollowUp: [entry] }));
assert(!v({ cancellationFollowUp: [{ ...entry, amount: NaN }] }));
assert(!v({ cancellationFollowUp: [entry, entry] }));
assert(!v({ cancellationFollowUp: [{ ...entry, kind: "request" }] }));
assert(
  !v({
    expiryRecords: [
      {
        id: "d",
        kind: "domain",
        name: "example.com",
        expiryDate: "2026-02-30",
        provider: "",
        notes: "",
      },
    ],
  }),
);
const updated = {
  ...base,
  cancellationFollowUp: [entry],
  expiryRecords: [
    {
      id: "d",
      kind: "domain",
      name: "example.com",
      expiryDate: "2027-11-19",
      provider: "Registrar",
      notes: "",
    },
  ],
};
assert(isSubscription(updated));
assert.deepEqual(updated.payments, base.payments);
assert.equal(updated.status, "active");
assert.equal(p([base, { ...base, id: "b", name: "Hotstar" }]).length, 1);
assert.equal(p([base, { ...base, id: "b", status: "cancelled" }]).length, 0);
assert.equal(
  p([
    { ...base, category: "Other" },
    { ...base, id: "b", name: "Different", category: "Other" },
  ]).length,
  0,
);
assert.equal(c("2026-11-19", "2026-11-19"), "Expires today");
assert.equal(c("2026-11-18", "2026-11-19"), "Expired 1 days ago");
assert.equal(JSON.stringify(base), original);
console.log(
  "Passed: legacy records, follow-up validation, expiry dates, duplicate advisory, currency integrity, unchanged payment history and plan status.",
);
