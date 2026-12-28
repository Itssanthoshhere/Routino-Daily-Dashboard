const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript"),
  zlib = require("node:zlib");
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
        mocks[name] || (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
      m,
      m.exports,
    );
    return m.exports;
  };
}
const load = loader(),
  r = load("lib/reminderSnooze.ts"),
  { validWorkspacePreference } = load("lib/workspacePreferences.ts"),
  { spendingForecast } = load("lib/spendingForecast.ts"),
  { unifiedReminders } = load("lib/unifiedReminders.ts"),
  { browserReminderCandidates } = load("lib/browserReminderCandidates.ts");
const now = Date.parse("2026-11-19T10:00:00Z"),
  task = {
    id: "t",
    title: "Due task",
    meta: "",
    checked: false,
    priority: false,
    createdAt: 1,
    dueDate: "2026-11-19T09:00:00Z",
  },
  airtel = { records: [], deletedIds: [], plan: null };
const snoozes = r.snoozeReminder(
  [],
  `task:${task.id}`,
  task.dueDate,
  "2026-11-19T11:00:00.000Z",
  now,
);
assert(r.isReminderSnoozed(snoozes, "task:t", task.dueDate, now));
assert(!r.isReminderSnoozed(snoozes, "task:t", "2026-11-19T10:30:00Z", now));
assert(!r.isReminderSnoozed(snoozes, "task:t", task.dueDate, now + 3600000));
assert.equal(
  browserReminderCandidates([task], [], airtel, "2026-11-19", now, {}, snoozes).length,
  0,
);
assert.equal(task.dueDate, "2026-11-19T09:00:00Z");
assert(validWorkspacePreference({ id: "reminder-snoozes", entries: snoozes }));
assert(!validWorkspacePreference({ id: "reminder-snoozes", entries: [...snoozes, ...snoozes] }));
assert(
  !validWorkspacePreference({
    id: "reminder-snoozes",
    entries: [{ key: "x", until: "2026-02-30T00:00:00.000Z" }],
  }),
);
assert.throws(() => r.snoozeReminder([], task.id, task.dueDate, "invalid", now));
const originalAlert = browserReminderCandidates([task], [], airtel, "2026-11-19", now)[0];
const resumedAlert = browserReminderCandidates(
  [task],
  [],
  airtel,
  "2026-11-19",
  now + 3600000,
  {},
  snoozes,
)[0];
assert.notEqual(
  resumedAlert.id,
  originalAlert.id,
  "Expired snoozes must bypass the already-delivered original ID",
);
assert.equal(
  browserReminderCandidates([task], [], airtel, "2026-11-19", now + 3601000, {}, snoozes)[0].id,
  resumedAlert.id,
  "Repeated checks must deduplicate the resumed alert",
);
const withAnother = r.snoozeReminder(
  snoozes,
  "task:another",
  "2026-11-19",
  "2026-11-19T13:00:00.000Z",
  now + 3601000,
);
assert.equal(
  browserReminderCandidates([task], [], airtel, "2026-11-19", now + 3602000, {}, withAnother)[0].id,
  resumedAlert.id,
  "Unrelated snoozes retain recent delivery identity",
);
const base = {
  id: "s",
  name: "Service",
  amount: 100,
  currency: "INR",
  cycle: "monthly",
  renewalDate: "2026-01-31",
  status: "active",
  category: "Tools",
  notes: "",
};
const renewalSnooze = r.snoozeReminder(
  [],
  "renewal:s",
  "2026-11-19",
  "2026-11-19T11:00:00.000Z",
  now,
);
assert(
  browserReminderCandidates(
    [],
    [{ ...base, renewalDate: "2026-11-19" }],
    airtel,
    "2026-11-19",
    now + 3600000,
    {},
    renewalSnooze,
  )[0].id.includes(":after-snooze:"),
);
const warrantyAssets = { '["Laptop"]': { warrantyEnd: "2026-11-19" } };
const warranty = unifiedReminders([], [], airtel, warrantyAssets, "2026-11-19")[0];
const warrantySnooze = r.snoozeReminder(
  [],
  warranty.id,
  warranty.date,
  "2026-11-19T11:00:00.000Z",
  now,
);
assert(
  browserReminderCandidates(
    [],
    [],
    airtel,
    "2026-11-19",
    now + 3600000,
    warrantyAssets,
    warrantySnooze,
  )[0].id.includes(":after-snooze:"),
);
const before = JSON.stringify(base);
const forecast = spendingForecast(
  [
    base,
    { ...base, id: "usd", currency: "USD", cycle: "yearly", amount: 50, renewalDate: "2026-02-28" },
    { ...base, id: "bundle", cycle: "bundled" },
  ],
  airtel,
  "2026-01-31",
  3,
);
assert.deepEqual(forecast.totals, [
  { currency: "INR", amount: 300 },
  { currency: "USD", amount: 50 },
]);
assert(forecast.monthRows[1].events.some((e) => e.date === "2026-02-28"));
assert.equal(forecast.excluded.length, 1);
assert.equal(JSON.stringify(base), before);
const rolling = spendingForecast([{ ...base, renewalDate: "2026-11-10" }], airtel, "2026-11-19", 3);
assert.equal(rolling.totals[0].amount, 300);
assert(rolling.monthRows.some((row) => row.events.some((e) => e.date === "2027-02-10")));
assert.equal(rolling.through, "2027-02-18");
const exact = unifiedReminders(
  [],
  [
    {
      ...base,
      expiryRecords: [
        {
          id: "d",
          kind: "domain",
          name: "example.test",
          expiryDate: "2026-11-20",
          provider: "",
          notes: "",
        },
      ],
    },
  ],
  airtel,
  {
    '["Asset"]': {
      maintenance: [
        { id: "m", title: "Clean", nextDue: "2026-11-21", notes: "", completedDates: [] },
      ],
    },
  },
  "2026-11-19",
);
assert(exact.some((e) => e.expiryId === "d" && e.subscriptionId === "s"));
assert(exact.some((e) => e.maintenanceId === "m" && e.assetKey === '["Asset"]'));
(async () => {
  const { documentPath } = load("lib/subscriptionDocuments.ts"),
    email = "test@example.test",
    path = documentPath(email),
    bytes = Buffer.from("%PDF-1.7\nDisposable export");
  const data = {
    tasks: [],
    subscriptions: [],
    assetDocuments: {
      asset: [
        { id: "doc", name: "../../Bill.pdf", pathname: path, uploadedAt: "2026-11-19T00:00:00Z" },
        {
          id: "link",
          name: "External invoice",
          url: "https://example.test/invoice",
          uploadedAt: "2026-11-19T00:00:00Z",
        },
      ],
    },
  };
  const { documentInventory } = load("lib/documentInventory.ts");
  const inventory = documentInventory(data);
  assert.equal(inventory.files.length, 2);
  assert.equal(documentInventory(data).inventoryId, inventory.inventoryId);
  let reads = 0;
  const mockBlob = {
    get: async (p) => {
      reads++;
      assert.equal(p, path);
      return { statusCode: 200, blob: { size: bytes.length }, stream: new Blob([bytes]).stream() };
    },
    head: async () => ({ size: bytes.length }),
  };
  const backups = { readAttachmentBackup: async () => null };
  const bundleModule = loader({ "@vercel/blob": mockBlob, "@/lib/attachmentBackups": backups })(
    "lib/documentBundle.ts",
  );
  const bundle = await bundleModule.createDocumentBundle(email, inventory.files);
  assert.equal(reads, 1, "External references must never be fetched");
  assert.equal(bundle.included, 1);
  assert.equal(bundle.warnings, 1);
  const tar = zlib.gunzipSync(bundle.bytes),
    files = new Map();
  for (let offset = 0; offset + 512 <= tar.length;) {
    const h = tar.subarray(offset, offset + 512);
    if (h.every((b) => b === 0)) break;
    const name = h.subarray(0, 100).toString().replace(/\0.*$/s, ""),
      size = parseInt(h.subarray(124, 136).toString(), 8);
    const expected = parseInt(h.subarray(148, 156).toString(), 8);
    const checksum = h.reduce((sum, n, i) => sum + (i >= 148 && i < 156 ? 32 : n), 0);
    assert.equal(checksum, expected);
    assert(!name.includes(".."));
    files.set(name, tar.subarray(offset + 512, offset + 512 + size));
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  const index = JSON.parse(files.get("index.json"));
  assert.equal(index.documents.length, 2);
  const actual = index.documents.find((d) => d.file);
  assert.deepEqual(files.get(actual.file), bytes);
  assert.equal(
    actual.sha256,
    require("node:crypto").createHash("sha256").update(bytes).digest("hex"),
  );
  let signed = false;
  const mocks = {
    "next/server": { NextResponse: { json: (body, options) => Response.json(body, options) } },
    "@/lib/auth": { auth: async () => (signed ? { user: { email } } : null) },
    "@/lib/db": { getUserWorkspace: async () => data },
    "@vercel/blob": mockBlob,
    "@/lib/attachmentBackups": backups,
    "@/lib/externalBackups": { externalBackupConfigured: () => true },
  };
  const routes = loader(mocks),
    coverage = routes("app/api/document-coverage/route.ts"),
    exportRoute = routes("app/api/document-bundle/route.ts");
  assert.equal(
    (await coverage.GET(new Request("http://localhost/api/document-coverage"))).status,
    401,
  );
  assert.equal(
    (
      await exportRoute.POST(
        new Request("http://localhost/api/document-bundle", { method: "POST", body: "{}" }),
      )
    ).status,
    401,
  );
  signed = true;
  const checked = await (
    await coverage.GET(new Request("http://localhost/api/document-coverage"))
  ).json();
  assert(checked.rows.some((row) => row.status === "pending"));
  assert(checked.rows.some((row) => row.status === "external"));
  const request = (body) =>
    new Request("http://localhost/api/document-bundle", {
      method: "POST",
      body: JSON.stringify(body),
    });
  assert.equal(
    (await exportRoute.POST(request({ ids: [inventory.files[0].id], inventoryId: "stale" })))
      .status,
    409,
  );
  assert.equal(
    (await exportRoute.POST(request({ ids: ["a".repeat(64)], inventoryId: inventory.inventoryId })))
      .status,
    400,
  );
  const exported = await exportRoute.POST(
    request({ ids: inventory.files.map((f) => f.id), inventoryId: inventory.inventoryId }),
  );
  assert.equal(exported.status, 200);
  assert.equal(exported.headers.get("Cache-Control"), "private, no-store");
  assert.equal(
    zlib
      .gunzipSync(Buffer.from(await exported.arrayBuffer()))
      .subarray(257, 262)
      .toString(),
    "ustar",
  );
  console.log(
    "Passed: deadline-preserving occurrence snoozes, expiry resumption, preference validation, currency-separated month-end forecasts, exact source identifiers, authenticated coverage/export, safe USTAR bundles, file hashes, stale inventory rejection and no external fetches. Storage and database calls mocked.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
