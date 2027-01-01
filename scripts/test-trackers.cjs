const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
function load(relativePath, mocks = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(path.resolve(relativePath), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  new Function("require", "module", "exports", code)(
    (name) =>
      name in mocks
        ? mocks[name]
        : name.startsWith("@/")
          ? load(`${name.slice(2)}.ts`, mocks)
          : require(name),
    module,
    module.exports,
  );
  return module.exports;
}
const { monthlyCost, nextRenewal } = load("types/subscriptions.ts");
const { parsePurchasePrice } = load("lib/trackersSync.ts", { "server-only": {} });
for (const cell of [
  { v: "₹23,009.00" },
  { v: 23009 },
  { v: "", f: "₹23,009.00" },
  { v: null, f: "₹23,009.00" },
]) {
  assert.deepEqual(parsePurchasePrice(cell), { price: 23009, priceFormatted: "₹23,009.00" });
}
assert.equal(parsePurchasePrice({ v: 0, f: "₹999" }).price, 0);
const { isSubscriptionList, isSubscriptionDate } = load("lib/subscriptionValidation.ts");
const { isAirtelData } = load("lib/airtelValidation.ts");
const { subscriptionExpenses } = load("lib/subscriptionExpenses.ts");
const { subscriptionBundleView } = load("lib/subscriptionBundles.ts");
const { airtelRecharges, airtelTotals } = load("lib/airtelRecharges.ts");
const { subscriptionsFromJournals } = load("lib/subscriptionJournal.ts");
const { nextTaskDueDate, completeRepeatingTask } = load("lib/taskRecurrence.ts");
const { mergeTaskRecords } = load("lib/taskMerge.ts");
const { queueWorkspacePatch } = load("lib/workspacePatch.ts");
const plan = {
  id: "manual",
  name: "Example",
  amount: 1200,
  currency: "INR",
  cycle: "yearly",
  renewalDate: "2024-02-29",
  status: "active",
  category: "Other",
  notes: "",
};
assert.equal(monthlyCost(plan), 100);
assert.equal(nextRenewal(plan, "2026-11-16"), "2027-02-28");
assert.equal(
  nextRenewal({ ...plan, cycle: "monthly", renewalDate: "2026-01-31" }, "2026-02-01"),
  "2026-02-28",
);
for (const cycle of ["bundled", "one-time", "unknown"])
  assert.equal(monthlyCost({ ...plan, cycle }), 0);
assert.equal(isSubscriptionList([plan]), true);
assert.equal(isSubscriptionList([{ ...plan, status: "completed" }]), true);
assert.equal(isSubscriptionList([plan, plan]), false);
assert.equal(isSubscriptionDate("2026-02-30"), false);
for (const invalid of [
  { amount: -1 },
  { payments: [null] },
  { billingHistory: [{}] },
  { bundlePlan: {} },
  { renewalDate: "2026-02-30" },
])
  assert.equal(isSubscriptionList([{ ...plan, ...invalid }]), false);

const journalRow = {
  id: "future",
  item: "Airtel",
  amount: 500,
  year: 2027,
  month: 2,
  day: 3,
  dateStr: "3-Feb-2027",
  notes: "",
};
const journals = { 2027: { expenses: [journalRow] } };
const original = JSON.stringify(journals);
const rechargePlan = {
  id: "saved-plan",
  provider: "Airtel",
  amount: 500,
  paymentDate: "2027-02-03",
  startDate: "2027-02-04",
  endDate: "2027-02-05",
  validityDays: 2,
};
const saved = {
  records: [
    {
      id: "2027:future",
      date: "2027-02-02",
      amount: 500,
      kind: "plan",
      source: "Saved edit",
      notes: "",
      paidByOther: false,
    },
    {
      id: "failed",
      date: "2027-02-01",
      amount: 500,
      kind: "plan",
      source: "Saved",
      notes: "",
      paidByOther: false,
      status: "failed",
    },
  ],
  plan: rechargePlan,
  deletedIds: [],
};
assert.equal(isAirtelData(saved), true);
assert.equal(isAirtelData({ ...saved, plan: { ...rechargePlan, validityDays: 84 } }), false);
assert.equal(isAirtelData({ ...saved, records: [null] }), false);
const history = airtelRecharges(journals, saved);
assert.equal(history.length, 2);
assert.equal(history.find((row) => row.id === "2027:future").date, "2027-02-02");
assert.equal(airtelTotals(history).total, 500);
assert.equal(airtelTotals(history).failedCount, 1);
assert.equal(airtelRecharges(journals, { ...saved, deletedIds: ["2027:future"] }).length, 1);
assert.equal(JSON.stringify(journals), original);
assert.deepEqual(airtelRecharges({}), []); // No personal snapshots are injected.

const payment = { date: "2027-02-01", amount: 10, journal: "2027", rowId: "payment", notes: "" };
const bundled = {
  ...plan,
  cycle: "bundled",
  bundleRechargeId: rechargePlan.id,
  bundlePlan: rechargePlan,
  payments: [payment],
  billingHistory: [{ date: payment.date, amount: 10 }],
};
const view = subscriptionBundleView([bundled], saved, "2027-02-06");
assert.equal(view[0].status, "unconfirmed");
assert.equal(bundled.status, "active");
const expenses = subscriptionExpenses([
  bundled,
  { ...plan, id: "shared", bundlePlan: rechargePlan },
  { ...plan, id: "usd", currency: "USD", payments: [{ ...payment, amount: 5 }] },
]);
assert.equal(expenses.rows.filter((row) => row.kind === "recharge").length, 1);
assert.deepEqual(expenses.totals, [
  { currency: "INR", amount: 510 },
  { currency: "USD", amount: 5 },
]);
const imported = subscriptionsFromJournals(
  {
    2027: {
      expenses: [1, 2, 3].map((month) => ({
        ...journalRow,
        id: `music-${month}`,
        item: "Apple Music",
        amount: 69,
        month,
        day: 23,
      })),
    },
  },
  "2027-03-24",
);
assert.equal(imported[0].cycle, "monthly");
assert.equal(imported[0].startDate, "2027-01-23");

const task = {
  id: "repeat",
  title: "Example",
  checked: false,
  priority: false,
  createdAt: 1,
  meta: "Custom context",
  dueDate: "2026-01-31",
  recurrence: { frequency: "monthly", interval: 1 },
  subtasks: [{ id: "sub", title: "Step", completed: true }],
};
assert.equal(
  load("lib/taskRecurrence.ts").isTaskRecurrence({ frequency: "weekly", interval: NaN }),
  false,
);
assert.equal(
  load("lib/taskRecurrence.ts").isTaskRecurrence({ frequency: "weekdays", interval: 7 }),
  false,
);
assert.equal(nextTaskDueDate(task, "2026-01-31"), "2026-02-28");
const completed = completeRepeatingTask([task], task.id, "2026-01-31", 2);
assert.equal(completed.length, 2);
assert.equal(completed[0].checked, true);
assert.equal(completed[1].subtasks[0].completed, false);
assert.equal(completed[1].meta, "Custom context");
assert.equal(nextTaskDueDate(completed[1], "2026-02-28"), "2026-03-31");
const unchecked = completeRepeatingTask(completed, task.id, "2026-01-31", 3);
assert.equal(completeRepeatingTask(unchecked, task.id, "2026-01-31", 4).length, 2);
assert.equal(
  nextTaskDueDate(
    { ...task, dueDate: "2026-11-13", recurrence: { frequency: "weekdays", interval: 1 } },
    "2026-11-13",
  ),
  "2026-11-16",
);
assert.equal(
  nextTaskDueDate(
    { ...task, recurrence: { frequency: "monthly", interval: 1, until: "2026-02-01" } },
    "2026-01-31",
  ),
  null,
);
const remote = [
  { ...task, id: "remote", title: "New on another device" },
  { ...task, id: "a", title: "Old" },
];
const changed = mergeTaskRecords(remote, [{ ...task, id: "a", title: "Edited" }], ["a"], []);
assert.equal(changed[0].title, "New on another device");
assert.equal(changed[1].title, "Edited");
const queued = queueWorkspacePatch(
  { tasks: [{ ...task, id: "a", title: "First edit" }], replaceTaskIds: ["a"], deletedTaskIds: [] },
  {
    tasks: [
      { ...task, id: "a", title: "Stale" },
      { ...task, id: "b", title: "Second edit" },
    ],
    replaceTaskIds: ["b"],
    deletedTaskIds: [],
  },
);
assert.equal(queued.tasks.find((task) => task.id === "a").title, "First edit");

async function routes() {
  const existing = {
    tasks: [{ ...task, id: "keep" }],
    customEvents: [{ id: "event" }],
    quickLinks: [{ id: "link" }],
    habits: [{ id: "habit" }],
    notes: [{ id: "note" }],
    focusMinutes: 75,
    soundEnabled: false,
    activeNav: "Notes",
    futureField: "preserve",
    subscriptions: [plan],
    airtel: saved,
  };
  let stored;
  const mocks = {
    "next/server": { NextResponse: { json: (body, options) => ({ body, options }) } },
    "@/lib/auth": { auth: async () => ({ user: { email: "example@example.test" } }) },
    "@/lib/db": {
      getUserWorkspace: async () => existing,
      getDatabaseStatus: () => ({ configured: true }),
      saveUserWorkspace: async (_, value) => {
        stored = value;
        return { success: true };
      },
      saveTrackerWorkspace: async () => ({ success: false, conflict: true }),
    },
  };
  const api = load("app/api/user-data/route.ts", mocks);
  await api.POST({
    json: async () => ({
      expectedAccount: "example@example.test",
      expectedCoreRevision: 0,
      subscriptions: [],
    }),
  });
  for (const key of Object.keys(existing).filter((key) => key !== "subscriptions"))
    assert.deepEqual(stored[key], existing[key]);
  assert.deepEqual(stored.subscriptions, []);
  await api.POST({
    json: async () => ({
      expectedAccount: "example@example.test",
      expectedCoreRevision: 0,
      focusMinutes: 90,
    }),
  });
  assert.deepEqual(stored.subscriptions, [plan]);
  const trackerApi = load("app/api/tracker-workspace/route.ts", mocks);
  assert.equal(
    (
      await trackerApi.PATCH({
        json: async () => ({ revision: 0, patch: { subscriptions: [plan] } }),
      })
    ).options.status,
    409,
  );
  assert.equal(
    (
      await trackerApi.PATCH({
        json: async () => ({ revision: 0, patch: { airtel: { records: [null] } } }),
      })
    ).options.status,
    400,
  );
  assert.equal(
    (
      await api.POST({
        json: async () => ({ tasks: [{ id: "invalid", recurrenceTemplate: { title: "Bad" } }] }),
      })
    ).options.status,
    400,
  );
  const externalApi = load("app/api/external-backups/route.ts", {
    ...mocks,
    "@/lib/auth": { auth: async () => null },
  });
  assert.equal(
    (await externalApi.GET({ nextUrl: new URL("https://example.test/api/external-backups") }))
      .options.status,
    401,
  );
  assert.equal((await externalApi.POST()).options.status, 401);
  const backupsApi = load("app/api/workspace-backups/route.ts", {
    ...mocks,
    "@/lib/auth": { auth: async () => null },
  });
  assert.equal(
    (await backupsApi.GET({ nextUrl: new URL("https://example.test/api/workspace-backups") }))
      .options.status,
    401,
  );
  assert.equal(
    (await backupsApi.POST({ json: async () => ({ action: "restore", id: "private" }) })).options
      .status,
    401,
  );
  const cronApi = load("app/api/cron/workspace-backup/route.ts", {
    "@/lib/workspaceBackups": {
      backupAllWorkspaces: async () => {
        throw new Error("Unauthenticated cron must never reach storage");
      },
    },
  });
  const previousSecret = process.env.CRON_SECRET;
  process.env.CRON_SECRET = "test-secret";
  try {
    assert.equal(
      (await cronApi.GET(new Request("https://example.test/api/cron/workspace-backup"))).status,
      401,
    );
    const failedExternal = load("app/api/cron/workspace-backup/route.ts", {
      "@/lib/workspaceBackups": { backupAllWorkspaces: async () => 1 },
      "@/lib/scheduledExternalBackups": {
        backupExternalWorkspaces: async () => ({ failed: 1, verified: 0 }),
      },
    });
    const cronResult = await failedExternal.GET(
      new Request("https://example.test/api/cron/workspace-backup", {
        headers: { authorization: "Bearer test-secret" },
      }),
    );
    assert.equal(cronResult.status, 503);
    assert.equal((await cronResult.json()).success, false);
  } finally {
    if (previousSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previousSecret;
  }
  const unauthenticated = load("app/api/tracker-workspace/route.ts", {
    ...mocks,
    "@/lib/auth": { auth: async () => null },
  });
  assert.equal((await unauthenticated.GET()).options.status, 401);
}
routes().then(
  () =>
    console.log(
      "Passed: tracker validation, imports, editable history, deduplication, bundle expiry, recurring tasks, stale/offline task merging, route authorization and workspace preservation.",
    ),
  (error) => {
    console.error(error);
    process.exitCode = 1;
  },
);

// Import preview must never silently add another number or count failed/duplicate payments.
const { previewAirtelImport } = load("lib/airtelImport.ts");
const csvImport =
  'date,number,amount,status,kind,notes\n2026-11-10,9000000001,1729,success,plan,"84 days, included benefits"\n2026-11-10,9000000001,1729,success,plan,duplicate\n2026-11-09,9000000002,199,success,topup,other\n2026-11-08,9000000001,49,failed,topup,failed';
const importPreview = previewAirtelImport(csvImport, "9000000001", []);
assert.equal(importPreview.filter((row) => !row.excluded).length, 1);
assert.equal(importPreview[0].record.notes, "84 days, included benefits");
assert.match(importPreview[1].excluded, /Duplicate/);
assert.match(importPreview[2].excluded, /Different/);
assert.match(importPreview[3].excluded, /Failed/);
assert.equal(
  previewAirtelImport(csvImport, "9000000001", [importPreview[0].record]).filter(
    (row) => !row.excluded,
  ).length,
  0,
);
assert.throws(() => previewAirtelImport(csvImport, "", []));
const pasted = previewAirtelImport(
  "Recharge · PREPAID\n9000000001\n10 Nov 2026 · 3:53 PM\nPaid via Euronet\nSuccess\n₹1,729.00",
  "9000000001",
  [],
);
assert.equal(pasted[0].record.date, "2026-11-10");
assert.equal(pasted[0].record.method, "Euronet");
assert.equal(pasted[0].record.amount, 1729);
assert.equal(
  previewAirtelImport(
    '[{"date":"31/2/2026","number":"9000000001","amount":49,"status":"success"}]',
    "9000000001",
    [],
  )[0].record,
  undefined,
);

const { editTaskOccurrences } = load("lib/taskRecurrence.ts");
const originalTask = {
  id: "series",
  title: "Original",
  meta: "",
  checked: false,
  createdAt: 1,
  priority: false,
  dueDate: "2026-11-17",
  recurrence: { frequency: "daily", interval: 1 },
};
const originalFuture = {
  ...originalTask,
  id: "future",
  recurrenceSeriesId: "series",
  dueDate: "2026-11-18",
};
const historyTask = {
  ...originalTask,
  id: "history",
  recurrenceSeriesId: "series",
  checked: true,
  dueDate: "2026-11-16",
};
const updates = {
  title: "Changed",
  meta: "",
  priority: true,
  dueDate: "2026-11-17",
  recurrence: originalTask.recurrence,
};
const only = editTaskOccurrences(
  [originalTask, originalFuture, historyTask],
  "series",
  updates,
  "occurrence",
);
assert.equal(only[0].title, "Changed");
assert.deepEqual(only[1], originalFuture);
assert.deepEqual(only[2], historyTask);
const nextOnly = completeRepeatingTask([only[0]], "series", "2026-11-17", 2);
assert.equal(nextOnly[1].title, "Original");
assert.equal(nextOnly[1].recurrenceTemplate, undefined);
const future = editTaskOccurrences(
  [originalTask, originalFuture, historyTask],
  "series",
  updates,
  "future",
);
assert.equal(future[1].title, "Changed");
assert.equal(future[1].dueDate, originalFuture.dueDate);
assert.deepEqual(future[2], historyTask);
const { expiryReminders } = load("lib/expiryReminders.ts");
const reminderPlan = { ...rechargePlan, endDate: "2027-02-05" };
assert.equal(
  expiryReminders([], { records: [], deletedIds: [], plan: reminderPlan }, "2027-02-01").length,
  1,
);
assert.equal(
  expiryReminders(
    [
      {
        ...plan,
        cycle: "bundled",
        bundleRechargeId: reminderPlan.id,
        bundleEndDate: reminderPlan.endDate,
      },
    ],
    { records: [], deletedIds: [], plan: reminderPlan },
    "2027-02-01",
  ).length,
  1,
);
assert.equal(
  expiryReminders([], { records: [], deletedIds: [], plan: reminderPlan }, "2026-11-17").length,
  0,
);
console.log(
  "Passed: Airtel import review, occurrence/future editing, completed-history preservation, and expiry reminder deduplication.",
);

const { workspaceNotifications } = load("lib/workspaceNotifications.ts");
const taskReminder = workspaceNotifications(
  [
    { ...originalTask, dueDate: "2026-11-16" },
    { ...originalTask, id: "done", checked: true, dueDate: "2026-11-16" },
  ],
  [],
  { records: [], plan: null, deletedIds: [] },
  "2026-11-17",
);
assert.equal(taskReminder.length, 1);
assert.equal(taskReminder[0].taskId, originalTask.id);
const { snoozeTask } = load("lib/taskSnooze.ts");
const snoozed = snoozeTask([originalTask], originalTask.id, "2026-11-20", "2026-11-17");
assert.equal(snoozed[0].dueDate, "2026-11-20");
assert.equal(snoozed[0].recurrenceTemplate.dueDate, originalTask.dueDate);
assert.equal(
  completeRepeatingTask(snoozed, originalTask.id, "2026-11-20", 2)[1].dueDate,
  "2026-11-21",
);
assert.equal(snoozeTask(snoozed, originalTask.id, "2026-11-16", "2026-11-17"), snoozed);
const { recordedPayments, monthlySpending } = load("lib/monthlySpending.ts");
const paidService = {
  ...plan,
  payments: [{ date: "2026-11-01", amount: 199, journal: "journal", rowId: "paid", notes: "" }],
  billingHistory: [{ date: "2026-11-01", amount: 199 }],
  bundlePlan: rechargePlan,
};
const report = monthlySpending(
  recordedPayments(
    [
      paidService,
      {
        ...plan,
        id: "usd",
        currency: "USD",
        payments: [{ date: "2026-11-01", amount: 2, journal: "journal", rowId: "usd", notes: "" }],
      },
    ],
    {
      plan: null,
      deletedIds: [],
      records: [
        { id: "paid", date: "2026-11-02", amount: 100, kind: "plan", status: "success" },
        { id: "failed", date: "2026-11-02", amount: 100, kind: "plan", status: "failed" },
        { id: "other", date: "2026-11-02", amount: 100, kind: "plan", paidByOther: true },
      ],
    },
  ),
  "2026-11",
);
assert.equal(
  recordedPayments([paidService, { ...paidService, id: "duplicate-service" }], {
    records: [],
    plan: null,
    deletedIds: [],
  }).length,
  1,
);
assert.equal(report.rows.length, 3);
assert.equal(report.totals.find((item) => item.currency === "INR").amount, 299);
assert.equal(report.totals.find((item) => item.currency === "USD").amount, 2);
const { renewAirtel } = load("lib/airtelRenewal.ts");
const oldPlan = { ...rechargePlan, id: "old" };
const renewalPlan = {
  ...rechargePlan,
  benefits: [{ name: plan.name, planName: "New tier", using: true }],
  id: "new",
  paymentDate: "2027-02-06",
  startDate: "2027-02-06",
  endDate: "2027-02-07",
  validityDays: 2,
};
const bundledService = { ...plan, id: "bundle", cycle: "bundled", bundleRechargeId: oldPlan.id };
const renewal = renewAirtel(
  { plan: oldPlan, records: [], deletedIds: [] },
  [bundledService, paidService],
  renewalPlan,
  ["bundle"],
  "2027-02-06",
);
assert.equal(renewal.subscriptions[0].planName, "New tier");
assert.deepEqual(renewal.airtel.planHistory, [oldPlan]);
assert.equal(renewal.airtel.records.length, 1);
assert.equal(renewal.subscriptions[0].bundleRechargeId, "new");
assert.deepEqual(renewal.subscriptions[1], paidService);
assert.equal(isAirtelData(renewal.airtel), true);
assert.equal(isAirtelData({ ...renewal.airtel, planHistory: [null] }), false);
assert.throws(() =>
  renewAirtel(
    { plan: oldPlan, records: [], deletedIds: [] },
    [bundledService],
    renewalPlan,
    ["bundle"],
    "2027-02-05",
  ),
);
const { encryptBackup, decryptBackup, MAX_BACKUP_BYTES } = load("lib/backupEncryption.ts");
const backupKey = require("node:crypto").randomBytes(32).toString("base64");
const encryptedBackup = encryptBackup(
  "owner@example.test",
  { tasks: [originalTask], privateText: "private fixture" },
  backupKey,
);
assert.equal(encryptedBackup.includes("private fixture"), false);
assert.equal(
  decryptBackup("owner@example.test", encryptedBackup, backupKey).data.tasks[0].title,
  originalTask.title,
);
assert.throws(() => decryptBackup("other@example.test", encryptedBackup, backupKey));
const tampered = JSON.parse(encryptedBackup);
tampered.ciphertext = Buffer.from("tampered").toString("base64");
assert.throws(() => decryptBackup("owner@example.test", JSON.stringify(tampered), backupKey));
assert.throws(() =>
  encryptBackup("owner@example.test", { text: "a".repeat(MAX_BACKUP_BYTES) }, backupKey),
);
console.log(
  "Passed: notification routing, task snooze cadence, monthly actual payments, recharge renewal preservation, and encrypted-backup isolation/tamper/size checks.",
);

const { undoRecords, undoMembership } = load("lib/undoRecords.ts");
const taskAfterCompletion = completeRepeatingTask([originalTask], originalTask.id, "2026-11-17", 3);
const extraTask = { ...originalTask, id: "unrelated", title: "Later addition" };
assert.deepEqual(
  undoRecords([...taskAfterCompletion, extraTask], [originalTask], taskAfterCompletion),
  [originalTask, extraTask],
);
assert.deepEqual(undoRecords([extraTask], [originalTask, extraTask], [extraTask]), [
  originalTask,
  extraTask,
]);
assert.equal(
  undoRecords(
    [{ ...taskAfterCompletion[0], title: "Changed later" }, taskAfterCompletion[1]],
    [originalTask],
    taskAfterCompletion,
  ),
  null,
);
assert.equal(
  undoRecords(
    [taskAfterCompletion[0], { ...taskAfterCompletion[1], checked: true }],
    [originalTask],
    taskAfterCompletion,
  ),
  null,
);
assert.deepEqual(undoMembership(["removed", "later"], [], ["removed"]), ["later"]);
assert.equal(undoMembership([], [], ["removed"]), null);
const { filterPayments, compareMonthlySpending } = load("lib/monthlySpending.ts");
const paymentFixture = [
  { id: "oct", name: "Music", date: "2026-10-01", currency: "INR", amount: 100 },
  { id: "nov", name: "Music", date: "2026-11-01", currency: "INR", amount: 150 },
  { id: "usd-nov", name: "Hosting", date: "2026-11-02", currency: "USD", amount: 2 },
];
assert.deepEqual(
  filterPayments(paymentFixture, {
    query: "music",
    from: "2026-11-01",
    maximum: "150",
    currency: "INR",
  }).map((row) => row.id),
  ["nov"],
);
assert.equal(filterPayments(paymentFixture, { minimum: "200", maximum: "100" }).length, 0);
assert.equal(filterPayments(paymentFixture, { minimum: "bad" }).length, 0);
const comparison = compareMonthlySpending(paymentFixture, "2026-11");
assert.equal(comparison.previousMonth, "2026-10");
assert.equal(comparison.currencies.find((item) => item.currency === "INR").percent, 50);
assert.equal(comparison.currencies.find((item) => item.currency === "USD").percent, null);
assert.equal(compareMonthlySpending(paymentFixture, "2027-01").previousMonth, "2026-12");
assert.deepEqual(compareMonthlySpending(paymentFixture, "").currencies, []);
async function healthRoutes() {
  const denied = load("app/api/sync-health/route.ts", {
    "next/server": { NextResponse: { json: (body, options) => ({ body, options }) } },
    "@/lib/auth": { auth: async () => null },
  });
  assert.equal((await denied.GET()).options.status, 401);
  const health = load("app/api/sync-health/route.ts", {
    "next/server": { NextResponse: { json: (body, options) => ({ body, options }) } },
    "@/lib/auth": { auth: async () => ({ user: { email: "owner@example.test" } }) },
    "@/lib/db": {
      getDatabaseStatus: () => ({ configured: true, provider: "neon-postgres" }),
      getUserWorkspace: async () => {
        throw new Error("Database offline");
      },
    },
    "@/lib/workspaceBackups": {
      listWorkspaceBackups: async (email) => {
        assert.equal(email, "owner@example.test");
        return [{ createdAt: "2026-11-17" }];
      },
    },
    "@/lib/externalBackups": {
      externalBackupConfigured: () => true,
      listExternalBackups: async () => {
        throw new Error("Storage unavailable");
      },
    },
  });
  const result = await health.GET();
  assert.equal(result.body.database.reachable, false);
  assert.equal(result.body.snapshots.latestAt, "2026-11-17");
  assert.equal(result.body.external.reachable, false);
  assert.equal(result.options.headers["Cache-Control"], "private, no-store");
}
healthRoutes().then(
  () =>
    console.log(
      "Passed: selective undo, newer-edit protection, history filters, month comparisons, and isolated sync-health failures.",
    ),
  (error) => {
    console.error(error);
    process.exitCode = 1;
  },
);
const queuedDeletion = queueWorkspacePatch(
  {},
  { tasks: [], replaceTaskIds: [], deletedTaskIds: ["restored-task"] },
);
const queuedRestore = queueWorkspacePatch(queuedDeletion, {
  tasks: [{ ...originalTask, id: "restored-task" }],
  replaceTaskIds: ["restored-task"],
  deletedTaskIds: [],
});
assert.deepEqual(queuedRestore.deletedTaskIds, []);
assert.deepEqual(queuedRestore.replaceTaskIds, ["restored-task"]);
assert.equal(queuedRestore.tasks[0].id, "restored-task");

const { skipTaskOccurrence, setSeriesPaused, isTaskRecurrence } = load("lib/taskRecurrence.ts");
const skippedTasks = skipTaskOccurrence([originalTask], originalTask.id, "2026-11-17", 10);
assert.equal(skippedTasks[0].skipped, true);
assert.equal(skippedTasks[0].checked, true);
assert.equal(skippedTasks[1].skipped, undefined);
assert.equal(skippedTasks[1].dueDate, "2026-11-18");
const pausedTasks = setSeriesPaused(
  [originalTask, historyTask],
  originalTask.id,
  true,
  "2026-11-17",
  10,
);
assert.equal(pausedTasks[0].recurrence.paused, true);
assert.deepEqual(pausedTasks[1], historyTask);
assert.equal(completeRepeatingTask(pausedTasks, originalTask.id, "2026-11-17", 10).length, 2);
assert.equal(skipTaskOccurrence(pausedTasks, originalTask.id, "2026-11-17", 10), pausedTasks);
const completedPaused = completeRepeatingTask([pausedTasks[0]], originalTask.id, "2026-11-17", 10);
const resumed = setSeriesPaused(completedPaused, originalTask.id, false, "2026-11-20", 11);
assert.equal(resumed.length, 2);
assert.equal(resumed[1].dueDate, "2026-11-21");
assert.equal(resumed[1].recurrence.paused, false);
assert.deepEqual(resumed[0], completedPaused[0]);
assert.equal(isTaskRecurrence({ frequency: "daily", interval: 1, paused: "yes" }), false);
const { paymentCsv } = load("lib/paymentCsv.ts");
const csv = paymentCsv([
  { id: "csv", date: "2026-11-17", name: "=SUM(1,2)", amount: 199, currency: "INR" },
  { id: "quotes", date: "2026-11-17", name: 'Music "Family", annual', amount: 2, currency: "USD" },
]);
assert.ok(csv.startsWith('\uFEFF"Date","Service","Amount","Currency"\r\n'));
assert.ok(csv.includes('"\'=SUM(1,2)"'));
assert.ok(csv.includes('"Music ""Family"", annual"'));
assert.ok(csv.includes('"199.00","INR"'));
const { paymentCalendarEvents } = load("lib/paymentCalendar.ts");
const calendarPlan = { ...plan, cycle: "monthly", renewalDate: "2026-01-31" };
assert.equal(
  paymentCalendarEvents([calendarPlan], { records: [], deletedIds: [], plan: null }, "2026-02")[0]
    .date,
  "2026-02-28",
);
assert.equal(
  paymentCalendarEvents(
    [{ ...calendarPlan, cycle: "quarterly" }],
    { records: [], deletedIds: [], plan: null },
    "2026-02",
  ).length,
  0,
);
assert.equal(
  paymentCalendarEvents(
    [{ ...calendarPlan, cycle: "yearly", renewalDate: "2024-02-29" }],
    { records: [], deletedIds: [], plan: null },
    "2025-02",
  )[0].date,
  "2025-02-28",
);
assert.equal(
  paymentCalendarEvents(
    [
      {
        ...plan,
        cycle: "bundled",
        bundleRechargeId: rechargePlan.id,
        bundleEndDate: rechargePlan.endDate,
      },
    ],
    { records: [], deletedIds: [], plan: rechargePlan },
    "2027-02",
  ).length,
  1,
);
const { backupWarnings } = load("lib/backupWarnings.ts");
const clockNow = Date.parse("2026-11-17T12:00:00Z");
const healthFixture = {
  checkedAt: "2026-11-17T12:00:00Z",
  snapshots: { supported: true, reachable: true, latestAt: "2026-11-14T12:00:00Z" },
  external: { configured: true, reachable: true, latestAt: "2026-11-17T12:00:00Z" },
};
assert.equal(backupWarnings(healthFixture, clockNow).length, 1);
assert.match(backupWarnings(healthFixture, clockNow)[0].title, /48 hours/);
assert.equal(
  backupWarnings(
    {
      ...healthFixture,
      snapshots: { ...healthFixture.snapshots, latestAt: "2026-11-15T12:00:00Z" },
    },
    clockNow,
  ).length,
  0,
);
assert.equal(
  backupWarnings(
    {
      ...healthFixture,
      snapshots: { ...healthFixture.snapshots, latestAt: new Date(clockNow).toISOString() },
      external: {
        ...healthFixture.external,
        latestAt: new Date(clockNow - 8 * 86400000).toISOString(),
      },
    },
    clockNow,
  ).length,
  0,
);
const staleExternalWarning = backupWarnings(
  {
    ...healthFixture,
    snapshots: { ...healthFixture.snapshots, latestAt: new Date(clockNow).toISOString() },
    external: {
      ...healthFixture.external,
      latestAt: new Date(clockNow - 8 * 86400000 - 1).toISOString(),
    },
  },
  clockNow,
)[0];
assert.match(staleExternalWarning.title, /8 days/);
assert.match(
  backupWarnings(
    { ...healthFixture, external: { ...healthFixture.external, reachable: false } },
    clockNow,
  ).find((item) => item.id.includes("external")).title,
  /unavailable/,
);
const { restoreDeletedRecord } = load("lib/recycleBin.ts");
const deleted = {
  id: "deleted-entry",
  kind: "tasks",
  record: originalTask,
  deletedAt: "2026-11-17T00:00:00Z",
};
const beforeRestore = {
  tasks: [extraTask],
  notes: [{ id: "cipher", content: "encrypted" }],
  recycleBin: [deleted],
};
const restore = restoreDeletedRecord(beforeRestore, deleted.id);
assert.equal(restore.success, true);
assert.deepEqual(restore.data.tasks, [extraTask, originalTask]);
assert.deepEqual(restore.data.notes, beforeRestore.notes);
assert.equal(beforeRestore.recycleBin.length, 1);
assert.equal(
  restoreDeletedRecord({ tasks: [originalTask], recycleBin: [deleted] }, deleted.id).success,
  false,
);
const journalRestore = restoreDeletedRecord(
  {
    airtel: { records: [], deletedIds: ["journal-id"], plan: rechargePlan },
    recycleBin: [{ ...deleted, kind: "airtel", journalOnly: true, record: { id: "journal-id" } }],
  },
  deleted.id,
);
assert.deepEqual(journalRestore.data.airtel.deletedIds, []);
assert.deepEqual(journalRestore.data.airtel.records, []);
assert.deepEqual(journalRestore.data.airtel.plan, rechargePlan);
async function recycleAuth() {
  const denied = load("app/api/recycle-bin/route.ts", {
    "next/server": { NextResponse: { json: (body, options) => ({ body, options }) } },
    "@/lib/auth": { auth: async () => null },
  });
  assert.equal((await denied.GET()).options.status, 401);
  assert.equal((await denied.POST({})).options.status, 401);
}
recycleAuth().then(
  () =>
    console.log(
      "Passed: skip/pause/resume history, safe CSV export, calendar month-end dates and bundles, backup age warnings, and individual record recovery.",
    ),
  (error) => {
    console.error(error);
    process.exitCode = 1;
  },
);
const standaloneBundle = { ...plan, cycle: "bundled", bundleEndDate: "2026-11-19" };
assert.equal(
  paymentCalendarEvents([standaloneBundle], { records: [], deletedIds: [], plan: null }, "2026-11")
    .length,
  1,
);
assert.equal(
  expiryReminders([standaloneBundle], { records: [], deletedIds: [], plan: null }, "2026-11-17")
    .length,
  1,
);
const { inboxCountLabel, validInboxCount } = load("lib/inboxCount.ts");
assert.equal(inboxCountLabel([{ connected: false, count: 201 }]), null);
assert.equal(inboxCountLabel([{ connected: true, count: 0 }]), "0");
assert.equal(inboxCountLabel([{ connected: true, count: null }]), "—");
assert.equal(
  inboxCountLabel([
    { connected: true, count: 12 },
    { connected: true, count: 3 },
  ]),
  "15",
);
assert.equal(validInboxCount(-1), false);
assert.equal(validInboxCount(NaN), false);
async function inboxRoutes() {
  let recentOk = true;
  const dashboardApi = load("app/api/dashboard/route.ts", {
    "next/server": { NextResponse: { json: (body, options) => ({ body, options }) } },
    "@/lib/auth": { auth: async () => ({ user: { email: "fixture@example.test" } }) },
    "@/lib/google": {
      googleFetch: async (url) => {
        if (url.includes("newer_than") || url.includes("newer_than%3A"))
          return { ok: recentOk, json: async () => ({ messages: [], resultSizeEstimate: 201 }) };
        if (url.includes("/messages?"))
          return { ok: true, json: async () => ({ messages: [], resultSizeEstimate: 201 }) };
        return { ok: true, json: async () => ({ items: [], files: [] }) };
      },
    },
  });
  const result = await dashboardApi.GET();
  assert.equal(result.body.recentUnreadCount, 0);
  assert.equal(result.body.unread48hEstimate, 201);
  recentOk = false;
  assert.equal((await dashboardApi.GET()).body.recentUnreadCount, null);
  console.log(
    "Passed: 48-hour unread counts, zero and unavailable states, and separation from Gmail query estimates.",
  );
}
inboxRoutes().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
async function recentUnreadPagination() {
  const { countRecentGmailUnread } = load("lib/recentUnread.ts");
  const urls = [];
  const counted = await countRecentGmailUnread(async (url) => {
    urls.push(url);
    return {
      ok: true,
      json: async () =>
        url.includes("pageToken=next")
          ? { messages: [{ id: "second" }, { id: "first" }] }
          : { messages: [{ id: "first" }], nextPageToken: "next", resultSizeEstimate: 201 },
    };
  });
  assert.equal(counted.count, 2);
  assert.equal(counted.estimate, 201);
  assert.ok(urls[0].includes("newer_than%3A2d"));
  const bounded = await countRecentGmailUnread(
    async () => ({
      ok: true,
      json: async () => ({ messages: [{ id: "first" }], nextPageToken: "more" }),
    }),
    1,
  );
  assert.equal(bounded.count, null);
  const failed = await countRecentGmailUnread(async () => ({ ok: false, json: async () => ({}) }));
  assert.equal(failed.count, null);
  console.log(
    "Passed: recent unread pagination, ID deduplication, and safe incomplete-count handling.",
  );
}
recentUnreadPagination().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

const endedPausedSeries = [
  {
    ...originalTask,
    checked: true,
    recurrence: { frequency: "daily", interval: 1, paused: true, until: "2026-11-17" },
  },
];
assert.equal(
  setSeriesPaused(endedPausedSeries, originalTask.id, false, "2026-11-20", 11),
  endedPausedSeries,
);

// Monthly recharge reporting merges journal rows with saved edits and deletion markers.
const rechargeJournals = {
  2026: {
    expenses: [
      {
        id: "phone",
        item: "Airtel",
        amount: 199,
        year: 2026,
        month: 11,
        day: 19,
        dateStr: "2026-11-19",
        category: "Recharge",
      },
      {
        id: "removed",
        item: "Airtel",
        amount: 49,
        year: 2026,
        month: 11,
        day: 18,
        dateStr: "2026-11-18",
        category: "Recharge",
      },
    ],
  },
};
const rechargeReportData = {
  plan: null,
  deletedIds: ["2026:removed"],
  records: [
    {
      id: "2026:phone",
      date: "2026-11-20",
      amount: 299,
      kind: "plan",
      status: "success",
      paidByOther: false,
      notes: "",
      source: "Saved edit",
    },
    {
      id: "failed",
      date: "2026-11-20",
      amount: 199,
      kind: "plan",
      status: "failed",
      paidByOther: false,
      notes: "",
      source: "Manual",
    },
    {
      id: "other-payer",
      date: "2026-11-20",
      amount: 49,
      kind: "topup",
      paidByOther: true,
      notes: "",
      source: "Manual",
    },
  ],
  familyMembers: [
    { recharge: { records: [{ id: "family-payment", date: "2026-11-20", amount: 2249 }] } },
  ],
};
const rechargeSnapshot = JSON.stringify({ rechargeJournals, rechargeReportData });
const mergedMonthly = recordedPayments([], rechargeReportData, rechargeJournals);
assert.equal(mergedMonthly.length, 1);
assert.equal(mergedMonthly[0].amount, 299);
assert.equal(mergedMonthly[0].date, "2026-11-20");
assert.equal(monthlySpending(mergedMonthly, "2026-11").totals[0].amount, 299);
assert.equal(monthlySpending(mergedMonthly, "2026-10").rows.length, 0);
assert.equal(JSON.stringify({ rechargeJournals, rechargeReportData }), rechargeSnapshot);
assert.equal(
  recordedPayments([], { ...rechargeReportData, records: [] }, rechargeJournals)[0].amount,
  199,
);
console.log(
  "Passed: monthly recharge journal merging, saved-date/amount precedence, deleted/failed/other-payer/family exclusions, month boundaries and source preservation.",
);
