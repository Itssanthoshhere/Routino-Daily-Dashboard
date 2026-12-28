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
const { isAirtelData } = load("lib/airtelValidation.ts"),
  { saveFamilyMember, familyRecordedTotals, addFamilyObservation } = load("lib/airtelFamily.ts"),
  { airtelTotals, airtelRecharges } = load("lib/airtelRecharges.ts");
const own = {
  plan: null,
  records: [
    {
      id: "own",
      date: "2026-11-10",
      amount: 1729,
      kind: "plan",
      notes: "Personal payment",
      source: "Saved",
      paidByOther: false,
      status: "success",
    },
  ],
  deletedIds: [],
};
const original = JSON.stringify(own);
const member = {
  id: "family",
  name: "Family member",
  relationship: "mother",
  phone: "9000000001",
  observations: [
    {
      id: "snapshot",
      recordedOn: "2026-11-19",
      source: "screenshot",
      planAmount: 2249,
      planLabel: "Unlimited",
      remainingDataGB: 40.3,
      reportedDaysLeft: 261,
      notes: "Capture date not shown",
    },
  ],
  recharge: { plan: null, records: [], deletedIds: [] },
};
assert(isAirtelData(own));
let saved = saveFamilyMember(own, member);
assert(isAirtelData(saved));
assert.equal(JSON.stringify(own), original);
assert.equal(airtelTotals(airtelRecharges({}, saved)).total, 1729);
assert.equal(familyRecordedTotals(saved.familyMembers), 0, "Screenshot prices are not payments");
assert.equal(
  saved.familyMembers[0].recharge.plan,
  null,
  "Screenshot days left must not fabricate validity",
);
assert(!isAirtelData({ ...saved, familyMembers: [member, { ...member, id: "duplicate" }] }));
assert(!isAirtelData({ ...saved, familyMembers: [{ ...member, phone: "bad" }] }));
assert(
  !isAirtelData({
    ...saved,
    familyMembers: [{ ...member, recharge: { ...member.recharge, familyMembers: [] } }],
  }),
);
assert(
  !isAirtelData({
    ...saved,
    familyMembers: [
      { ...member, observations: [{ ...member.observations[0], remainingDataGB: NaN }] },
    ],
  }),
);
const payment = { ...own.records[0], id: "family-payment", amount: 199 };
const updated = {
  ...member,
  recharge: {
    ...member.recharge,
    records: [payment, { ...payment, id: "failed", status: "failed" }],
  },
};
saved = saveFamilyMember(saved, updated);
assert.equal(familyRecordedTotals(saved.familyMembers), 199);
assert.deepEqual(saved.records, own.records);
assert.deepEqual(saved.deletedIds, own.deletedIds);
const observation = { ...member.observations[0], id: "next", remainingDataGB: 39 };
const observed = addFamilyObservation(updated, observation);
assert.equal(observed.observations.length, 2);
assert.deepEqual(observed.recharge, updated.recharge);
assert.equal(member.observations.length, 1);
assert(isAirtelData(saveFamilyMember(saved, { ...observed, archived: true })));
assert.equal(
  familyRecordedTotals([{ ...updated, archived: true }]),
  199,
  "Archiving retains recorded spending",
);
console.log(
  "Passed: optional family schema, duplicate phones/IDs, legacy data, isolated payments, failed-attempt exclusions, preserved personal ledger, non-fabricated screenshot history, observation updates and archival retention. No database calls.",
);

const verifiedObservation = {
  ...member.observations[0],
  expiresOn: "2027-08-07",
  source: "airtel-website",
};
assert(isAirtelData(saveFamilyMember(own, { ...member, observations: [verifiedObservation] })));
assert(
  !isAirtelData(
    saveFamilyMember(own, {
      ...member,
      observations: [{ ...verifiedObservation, expiresOn: "2027-02-30" }],
    }),
  ),
);
