const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
const cache = {};
function load(file, mocks = {}) {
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
      mocks[name] || (name.startsWith("@/") ? load(name.slice(2) + ".ts", mocks) : require(name)),
    m,
    m.exports,
  );
  return m.exports;
}
const { isAssetRecords, completeMaintenance } = load("lib/assetRecords.ts");
const { documentLibrary, searchDocuments } = load("lib/documentLibrary.ts");
const { assetDocumentKey } = load("lib/assetDocuments.ts");
const doc = {
  id: "receipt",
  name: "Desk Invoice.pdf",
  url: "https://example.test/receipt.pdf",
  uploadedAt: "2026-11-19T00:00:00Z",
};
const claim = {
  id: "claim",
  title: "Motor repair",
  status: "submitted",
  contact: "Green Soul support",
  reference: "CASE-123",
  notes: "Existing notes",
  documents: [doc],
  checklist: [{ id: "step", label: "Receipt attached", done: true }],
};
const maintenance = {
  id: "schedule",
  title: "Clean motor",
  nextDue: "2026-11-01",
  repeatDays: 30,
  notes: "Unplug before cleaning",
  completedDates: [],
};
assert(isAssetRecords({ a: {} }));
assert(
  isAssetRecords({ a: { claims: [claim], maintenance: [maintenance], warrantyEnd: "2027-11-01" } }),
);
for (const invalid of [
  { claims: [{ ...claim, status: "fake" }] },
  { claims: [{ ...claim, checklist: [{ id: "s", label: "", done: true }] }] },
  { maintenance: [{ ...maintenance, nextDue: "2026-02-30" }] },
  { maintenance: [{ ...maintenance, repeatDays: 0 }] },
  { maintenance: [{ ...maintenance, repeatDays: NaN }] },
  { maintenance: [{ ...maintenance, completedDates: ["2026-11-01", "2026-11-01"] }] },
  { maintenance: [maintenance, maintenance] },
])
  assert(!isAssetRecords({ a: invalid }));
const done = completeMaintenance(maintenance, "2026-11-19");
assert.equal(done.nextDue, "2026-12-19");
assert.deepEqual(done.completedDates, ["2026-11-19"]);
assert.deepEqual(maintenance.completedDates, []);
assert.strictEqual(completeMaintenance(done, "2026-11-19"), done);
assert.strictEqual(completeMaintenance(done, "bad"), done);
assert.equal(
  completeMaintenance({ ...maintenance, nextDue: "2024-01-31", repeatDays: 1 }, "2024-02-28")
    .nextDue,
  "2024-02-29",
);
const once = completeMaintenance({ ...maintenance, repeatDays: undefined }, "2026-11-19");
assert.equal(once.completed, true);
assert.equal(once.nextDue, maintenance.nextDue);
const purchase = {
  product: "Sit Stand Desk",
  model: "Surface 2.0",
  orderDate: "23-Sep-2026",
  seller: "Amazon",
};
const key = assetDocumentKey(purchase);
const records = {
  [key]: {
    claims: [claim],
    maintenance: [maintenance],
    services: [
      {
        id: "service",
        title: "Motor service",
        provider: "Service centre",
        date: "2026-11-18",
        cost: 0,
        notes: "",
        documents: [{ ...doc, id: "service-doc", name: "Service report.pdf" }],
      },
    ],
  },
};
const subscription = {
  id: "plan",
  name: "Netflix",
  category: "Streaming",
  documents: [{ ...doc, id: "plan-doc", name: "November bill.pdf" }],
};
const snapshot = JSON.stringify(records);
const library = documentLibrary([purchase], { [key]: [doc] }, records, [subscription]);
assert.equal(library.length, 4);
assert.equal(new Set(library.map((row) => row.id)).size, 4);
assert.equal(searchDocuments(library, "desk invoice").length, 2);
assert.equal(searchDocuments(library, "case-123", "claim").length, 1);
assert.equal(searchDocuments(library, "service centre", "service").length, 1);
assert.equal(searchDocuments(library, "netflix bill").length, 1);
assert.equal(searchDocuments(library, "not present").length, 0);
assert.equal(JSON.stringify(records), snapshot);
assert.equal(
  documentLibrary([], { [key]: [doc] }, records, []).length,
  3,
  "Documents remain searchable if a sheet asset disappears",
);
const { documentReferences } = load("lib/documentLifecycle.ts", {
  "@neondatabase/serverless": {},
  "@vercel/blob": {},
  "@/lib/db": {},
});
assert(
  documentReferences({
    assetRecords: {
      a: { claims: [{ documents: [{ pathname: "subscription-documents/test-claim" }] }] },
    },
  }).has("subscription-documents/test-claim"),
);
console.log(
  "Passed: backward-compatible asset records, claim validation, recurring and one-time maintenance, leap days, repeat-completion guards, cross-source document search, orphaned asset references, retained claim-file references and source immutability.",
);
async function checkTrackerRoute() {
  let writes = 0;
  const original = {
    subscriptions: [subscription],
    assetDocuments: { [key]: [doc] },
    assetRecords: {},
    trackerRevision: 0,
  };
  let stored = structuredClone(original);
  const route = load("app/api/tracker-workspace/route.ts", {
    "next/server": {
      NextResponse: { json: (body, options = {}) => ({ body, status: options.status || 200 }) },
    },
    "@/lib/auth": { auth: async () => ({ user: { email: "test@example.test" } }) },
    "@/lib/db": {
      getDatabaseStatus: () => ({}),
      saveTrackerWorkspace: async (email, patch, revision) => {
        assert.equal(email, "test@example.test");
        if (revision !== stored.trackerRevision) return { conflict: true };
        writes++;
        stored = { ...stored, ...structuredClone(patch), trackerRevision: revision + 1 };
        return { success: true, data: stored };
      },
    },
  });
  const patch = (body) =>
    route.PATCH({
      json: async () => ({
        expectedAccount: "test@example.test",
        revision: stored.trackerRevision,
        ...body,
      }),
    });
  assert.equal((await patch({ patch: { assetRecords: records } })).status, 200);
  assert.deepEqual(stored.assetDocuments, original.assetDocuments);
  assert.deepEqual(stored.subscriptions, original.subscriptions);
  assert.deepEqual(stored.assetRecords, records);
  assert.equal(
    (
      await patch({
        patch: { assetRecords: { a: { maintenance: [{ ...maintenance, repeatDays: NaN }] } } },
      })
    ).status,
    400,
  );
  assert.equal(writes, 1);
  console.log(
    "Passed: authenticated tracker API accepts asset care, rejects invalid schedules before writing, and preserves separate receipt and subscription fields. Storage mocked.",
  );
}
checkTrackerRoute().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
