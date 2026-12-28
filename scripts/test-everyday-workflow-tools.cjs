const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
function loader() {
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
      (name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
      m,
      m.exports,
    );
    return m.exports;
  };
}
(async () => {
  const load = loader(),
    { sharedLinkDraft } = load("lib/sharedLink.ts");
  assert.equal(
    sharedLinkDraft({ text: "Watch this https://www.youtube.com/watch?v=demo" }).url,
    "https://www.youtube.com/watch?v=demo",
  );
  assert.equal(sharedLinkDraft({ url: "javascript:alert(1)" }), null);
  assert.equal(sharedLinkDraft({ url: "https://user:password@example.test" }), null);
  assert.equal(sharedLinkDraft({ text: "No link" }), null);
  const route = load("app/api/share-link/route.ts");
  const request = (body) =>
    new Request("http://example.test/api/share-link", {
      method: "POST",
      body: new URLSearchParams(body),
    });
  const received = await route.POST(
    request({ url: "https://www.instagram.com/reel/demo", title: "Demo reel" }),
  );
  assert.equal(received.status, 303);
  const destination = new URL(received.headers.get("location"), "http://example.test");
  assert.equal(destination.pathname, "/dashboard");
  assert(!destination.search.includes("instagram"));
  assert(destination.hash.includes("instagram"));
  assert.equal(received.headers.get("Cache-Control"), "private, no-store");
  assert.equal(
    (
      await route.POST(
        new Request("http://example.test/api/share-link", {
          method: "POST",
          body: new URLSearchParams({ text: "x".repeat(17000) }),
        }),
      )
    ).status,
    413,
  );
  assert.equal(
    (
      await route.POST(
        new Request("http://example.test/api/share-link", {
          method: "POST",
          body: "x",
          headers: { "content-type": "text/plain" },
        }),
      )
    ).status,
    415,
  );
  const manifest = load("app/manifest.ts").default();
  assert.equal(manifest.share_target.method, "POST");
  assert.equal(manifest.share_target.action, "/api/share-link");
  const { dependencyOverview } = load("lib/taskDependencies.ts");
  const tasks = [
    { id: "a", title: "A", checked: false, dependsOn: ["b"] },
    { id: "b", title: "B", checked: false, dependsOn: ["a"] },
    { id: "c", title: "C", checked: false, dependsOn: ["missing"] },
    { id: "done", checked: true },
    { id: "clear", checked: false, dependsOn: ["done"] },
  ];
  const before = JSON.stringify(tasks);
  const deps = dependencyOverview(tasks);
  assert.equal(deps.length, 3);
  assert(deps.find((r) => r.task.id === "a").cycle);
  assert(!deps.find((r) => r.task.id === "c").cycle);
  assert.equal(deps.find((r) => r.task.id === "c").blockers[0].task, undefined);
  assert.equal(JSON.stringify(tasks), before);
  assert.equal(
    dependencyOverview([
      { id: "open", checked: false, dependsOn: ["done", "missing"] },
      { id: "done", checked: true, dependsOn: ["done"] },
    ])[0].cycle,
    false,
  );
  const { subscriptionPaymentGaps } = load("lib/paymentGaps.ts");
  const plan = {
    id: "p",
    name: "Demo",
    amount: 100,
    currency: "INR",
    cycle: "monthly",
    status: "active",
    category: "Tools",
    notes: "",
    renewalDate: "2026-12-31",
    startDate: "2026-10-01",
    payments: [{ date: "2026-10-31", amount: 100, journal: "manual", rowId: "a", notes: "" }],
  };
  const planBefore = JSON.stringify(plan);
  const gaps = subscriptionPaymentGaps(plan, "2026-12-05");
  assert.deepEqual(
    gaps.periods.map((p) => p.start),
    ["2026-11-30"],
  );
  assert.equal(
    subscriptionPaymentGaps({ ...plan, startDate: undefined, payments: [] }, "2026-12-05").periods
      .length,
    0,
  );
  assert.equal(
    subscriptionPaymentGaps({ ...plan, cycle: "bundled" }, "2026-12-05").periods.length,
    0,
  );
  assert.equal(
    subscriptionPaymentGaps({ ...plan, lastPaidDate: "2026-12-01" }, "2026-12-05").periods.length,
    0,
  );
  assert.equal(
    subscriptionPaymentGaps(
      {
        ...plan,
        statusHistory: [
          { date: "2026-11-01", status: "paused" },
          { date: "2026-12-02", status: "active" },
        ],
      },
      "2026-12-05",
    ).periods.length,
    0,
  );
  assert.equal(JSON.stringify(plan), planBefore);
  const { documentExpiryReminders } = load("lib/documentExpiry.ts");
  const doc = {
    id: "d",
    name: "Example certificate",
    uploadedAt: "2026-01-01T00:00:00Z",
    url: "https://example.test/cert",
    expiryDate: "2026-12-10",
  };
  const { isDocumentList } = load("lib/assetDocuments.ts");
  assert(isDocumentList([doc]));
  assert(!isDocumentList([{ ...doc, expiryDate: "2026-02-30" }]));
  const { isSubscription } = load("lib/subscriptionValidation.ts");
  assert(!isSubscription({ ...plan, documents: [{ ...doc, expiryDate: "bad" }] }));
  const docsBefore = JSON.stringify(doc);
  const reminders = documentExpiryReminders(
    [{ id: "t", title: "Documents", checked: true, documents: [doc] }],
    [],
    {},
    {},
    "2026-12-05",
  );
  assert.equal(reminders.length, 1);
  assert.equal(reminders[0].taskId, "t");
  assert.equal(reminders[0].kind, "expiry");
  assert.equal(
    documentExpiryReminders(
      [{ id: "t", title: "Documents", documents: [{ ...doc, expiryDate: "2020-01-01" }] }],
      [],
      {},
      {},
      "2026-12-05",
    ).length,
    0,
  );
  assert.equal(JSON.stringify(doc), docsBefore);
  const { quickLinkGroups, groupedQuickLinks } = load("lib/quickLinkGroups.ts");
  const links = [
    {
      id: "a",
      title: "Work",
      readLater: false,
      shortcutGroup: "Work",
      url: "https://example.test",
      available: true,
    },
    {
      id: "b",
      title: "Ungrouped",
      readLater: false,
      url: "https://example.test/b",
      available: true,
    },
    {
      id: "s",
      title: "Saved",
      readLater: true,
      shortcutGroup: "Work",
      url: "https://example.test/s",
      available: true,
    },
  ];
  const linksBefore = JSON.stringify(links);
  assert.equal(quickLinkGroups(links).length, 1);
  assert.deepEqual(
    groupedQuickLinks(links, "named:work").map((l) => l.id),
    ["a"],
  );
  assert.deepEqual(
    groupedQuickLinks(links, "ungrouped").map((l) => l.id),
    ["b"],
  );
  assert.equal(JSON.stringify(links), linksBefore);
  console.log(
    "Passed: confirmed share drafts, protocol/size guards, dependency cycles/missing sources, conservative payment gaps, document expiry schema/reminders and shortcut-only groups. No account or provider writes.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
