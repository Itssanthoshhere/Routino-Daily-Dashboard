const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
function loader(stubs = {}) {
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
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          esModuleInterop: true,
        },
      }).outputText,
    )(
      (name) =>
        name in stubs
          ? stubs[name]
          : name.startsWith("@/")
            ? load(name.slice(2) + ".ts")
            : require(name),
      m,
      m.exports,
    );
    return m.exports;
  };
}
const row = (...values) => values.map((v) => (v === null ? null : { v }));
const holdings = (name, price, units) => [
  row(
    "Name",
    "Symbol",
    "Category",
    "Sub-cateogry",
    null,
    null,
    null,
    null,
    "Remarks",
    "Total",
    price * units,
  ),
  row(name, name.toUpperCase(), "Equity", "Demo", price, units, price * units),
];
const tables = {
  "Monthly Budget": [
    row("Item name", "Amount"),
    row("Demo housing", 600),
    row("Demo food", 400),
    row("Total", 1000),
    row("FIRE number (28x)", 336000),
  ],
  Stocks: holdings("Demo stock", 10, 10),
  MF: holdings("Demo fund", 20, 5),
  "Mummy MF ": holdings("Parent fund", 30, 2),
  "Ideal Allocation": [
    row("Item", "Type", "Category", "Percentage"),
    row("Cash", "Asset", "Cash", 0.2),
    row("Indian Stocks", "Asset", "Equity", 0.4),
    row("Indian Equity MF", "Asset", "Equity", 0.4),
    row("Car loan", "Liability", "Loans", 0),
  ],
  Snapshot: [
    row("Category", "Item", "Amount", "Date"),
    row("Equity", "Historic demo stock", 80, "18-Jan-2025"),
    row("Cash", "Historic demo cash", 50, "19-Jan-2025"),
  ],
  "Current Networth": [
    row(
      "Category",
      "Item",
      null,
      "Current Allocation",
      "Ideal Allocation",
      "Difference",
      "Diff Amount",
      "Total",
      250,
    ),
    row("Cash", "Cash", 50),
    row("Equity", "Indian Stocks", 100),
    row("Equity", "Indian Equity MF", 100),
    row("Loans", "Car loan", 0),
  ],
};
(async () => {
  const {
    buildFinance,
    financeNumber: number,
    financeHoldings,
    allocationSummary,
    financeHistoryDate,
    fireScenario,
    allocationGap,
    holdingConcentration,
    snapshotDifference,
    categoryBudgetScenario,
    financeSearchIndex,
    snapshotAllocations,
    financeValueChanges,
    resolveFinanceHolding,
  } = loader()("lib/finance.ts");
  for (const v of [null, undefined, "", "#N/A", "Loading…", Infinity, "₹x"])
    assert.equal(number(v), null);
  assert.equal(number("₹1,234.50"), 1234.5);
  assert.equal(number(0), 0);
  assert.equal(fireScenario("1000", "28"), 336000);
  for (const pair of [
    ["", "28"],
    ["-1", "28"],
    ["100", "0"],
    ["Infinity", "28"],
    ["10", "oops"],
    ["1e9", "28"],
  ])
    assert.equal(fireScenario(...pair), null);
  assert.equal(fireScenario("0", "28"), 0);
  assert.equal(allocationGap(0.3, 0.4), -10.000000000000004);
  assert.equal(allocationGap(null, 0.4), null);
  assert.equal(allocationGap(0.3, 2), null);
  assert.equal(financeHistoryDate({ v: "Date(2025,0,18)" }), "2025-01-18");
  assert.equal(financeHistoryDate({ v: "18-Jan-2025" }), "2025-01-18");
  assert.equal(financeHistoryDate({ v: "2025-02-30" }), null);
  assert.equal(financeHistoryDate({ v: "02/03/2025" }), null);
  const original = JSON.stringify(tables);
  const data = buildFinance(
    tables,
    "owner@example.test",
    "demo-sheet-1234567890",
    new Date("2026-12-05T12:00:00Z"),
  );
  assert.equal(data.fire.items.length, 2);
  assert.equal(data.history.length, 2);
  assert.equal(data.history[0].date, "2025-01-18");
  assert.equal(holdingConcentration(data.my)[0].share, 0.5);
  assert.equal(holdingConcentration({ ...data.my, total: null })[0].share, null);
  assert.equal(holdingConcentration({ ...data.my, reconciled: false })[0].share, null);
  assert.equal(categoryBudgetScenario(data.fire.items, {}), 1000);
  assert.equal(categoryBudgetScenario(data.fire.items, { 2: "700" }), 1100);
  assert.equal(categoryBudgetScenario(data.fire.items, { 2: "" }), null);
  assert.equal(categoryBudgetScenario(data.fire.items, { 2: "-1" }), null);
  const history = [
    { id: "a", category: "Equity", item: "Demo", amount: 80, date: "2025-01-18" },
    { id: "b", category: "Equity", item: "Demo", amount: 100, date: "2025-02-18" },
  ];
  assert.equal(snapshotDifference(history, "a", "b"), 20);
  assert.equal(snapshotDifference(history, "b", "a"), null);
  assert.equal(
    snapshotDifference([{ ...history[0] }, { ...history[1], item: "Other" }], "a", "b"),
    null,
  );
  assert.equal(snapshotDifference([{ ...history[0], amount: null }, history[1]], "a", "b"), null);
  assert.equal(data.fire.monthlyBudget, 1000);
  assert.equal(data.fire.annualBudget, 12000);
  assert.equal(data.fire.target, 336000);
  assert.equal(data.fire.multiplier, 28);
  const numericHeader = structuredClone(tables);
  numericHeader["Monthly Budget"][0][1] = null;
  assert.equal(buildFinance(numericHeader, "x", "demo").fire.target, 336000);
  const noBudget = structuredClone(tables);
  noBudget["Monthly Budget"][3][1] = null;
  assert.equal(buildFinance(noBudget, "x", "demo").fire.annualBudget, null);
  assert.equal(data.my.total, 200);
  assert.equal(data.mother.total, 60);
  assert(data.my.reconciled);
  assert.equal(data.my.holdings.length, 2);
  assert.equal(data.sheetTotal, 250);
  assert.equal(allocationSummary(data.allocation).rows[0].actual, 0.2);
  assert.equal(JSON.stringify(tables), original);
  const index = financeSearchIndex(data);
  assert.equal(index.holdings.length, 3);
  assert.equal(index.holdings[2].owner, "mother");
  assert(!JSON.stringify(index).includes("value"));
  assert(!JSON.stringify(index).includes("units"));
  assert.deepEqual(financeValueChanges(data, structuredClone(data)), []);
  const changed = structuredClone(data);
  changed.my.holdings[0].value = 110;
  assert.equal(financeValueChanges(data, changed)[0].after, 110);
  assert.deepEqual(financeValueChanges(data, { ...changed, account: "other" }), []);
  const unavailable = structuredClone(data);
  unavailable.my.holdings[0].value = null;
  assert.equal(financeValueChanges(data, unavailable)[0].after, null);
  const requestHolding = {
    account: data.account,
    id: data.my.holdings[0].id,
    name: data.my.holdings[0].name,
    symbol: data.my.holdings[0].symbol,
    owner: "my",
    token: 1,
  };
  assert.equal(resolveFinanceHolding(data, requestHolding).id, requestHolding.id);
  assert.equal(resolveFinanceHolding(data, { ...requestHolding, name: "Stale name" }), null);
  assert.equal(resolveFinanceHolding(data, { ...requestHolding, account: "other" }), null);
  const moved = structuredClone(data);
  moved.my.holdings[0].id = "Stocks:9";
  assert.equal(resolveFinanceHolding(moved, requestHolding).id, "Stocks:9");
  const grouped = structuredClone(data);
  grouped.history = ["2025-01-01", "2025-02-01"].flatMap((date, i) =>
    grouped.allocation
      .filter((row) => row.type === "Asset")
      .map((row, j) => ({
        id: date + row.item,
        category: row.category,
        item: row.item,
        amount: 50 + j * 50 + i * 10,
        date,
        dateLabel: date,
        row: j + 2,
      })),
  );
  assert(snapshotAllocations(grouped).every((row) => row.complete));
  grouped.history.pop();
  assert.equal(snapshotAllocations(grouped)[1].complete, false);
  grouped.history.push({ ...grouped.history[0], id: "duplicate" });
  assert.equal(snapshotAllocations(grouped)[0].complete, false);
  assert(snapshotAllocations(data).every((row) => !row.complete));
  const broken = structuredClone(tables);
  broken.MF[1][4] = null;
  broken.MF[1][6] = null;
  broken.MF[0][10] = null;
  const incomplete = buildFinance(broken, "owner@example.test", "demo-sheet-1234567890");
  assert.equal(incomplete.my.total, null);
  assert.equal(incomplete.my.knownValue, 100);
  assert.equal(incomplete.my.missing, 1);
  assert.equal(incomplete.mother.total, 60);
  broken["Current Networth"][3][2] = null;
  assert.equal(allocationSummary(buildFinance(broken, "x", "demo").allocation).complete, false);
  assert(
    allocationSummary(buildFinance(broken, "x", "demo").allocation).rows.every(
      (r) => r.actual === null,
    ),
  );
  const mismatch = holdings("Mismatch", 10, 5);
  mismatch[1][6] = { v: 100 };
  assert.equal(financeHoldings(mismatch, "MF")[0].value, null);
  const zero = holdings("Zero", 0, 5);
  assert.equal(financeHoldings(zero, "MF")[0].value, null);
  const fraction = holdings("Fraction", 14.7406, 248.094);
  assert.equal(financeHoldings(fraction, "MF")[0].units, 248.094);
  assert.equal(financeHoldings(fraction, "MF")[0].value, 14.7406 * 248.094);
  let calls = 0,
    email = null;
  const route = loader({
    "@/lib/auth": { auth: async () => ({ user: { email } }) },
    "@/lib/financeSource": {
      financeConfig: () => ({ owner: "owner@example.test", sheetId: "demo-sheet-123456789012345" }),
      loadFinance: async () => {
        calls++;
        return data;
      },
    },
  })("app/api/finance/route.ts");
  const req = new Request("https://routino.test/api/finance");
  assert.equal((await route.GET(req)).status, 401);
  email = "other@example.test";
  const denied = await route.GET(req);
  assert.equal(denied.status, 403);
  assert(!JSON.stringify(await denied.json()).includes("spreadsheet"));
  assert.equal(calls, 0);
  email = "OWNER@example.test";
  const ok = await route.GET(req);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("cache-control"), "private, no-store");
  assert.equal(calls, 1);
  assert.equal(route.POST, undefined);
  const failing = loader({
    "@/lib/auth": { auth: async () => ({ user: { email: "owner@example.test" } }) },
    "@/lib/financeSource": {
      financeConfig: () => ({ owner: "owner@example.test", sheetId: "demo-sheet-123456789012345" }),
      loadFinance: async () => {
        throw new Error("private source info");
      },
    },
  })("app/api/finance/route.ts");
  assert.equal((await failing.GET(req)).status, 503);
  const source = loader({ "server-only": {} })("lib/financeSource.ts"),
    fetchOriginal = global.fetch;
  let fetched = [];
  global.fetch = async (url, init) => {
    const u = new URL(url),
      name = u.searchParams.get("sheet");
    fetched.push({ name, init });
    return Response.json({});
  };
  assert.throws(() => source.parseFinanceResponse("bad"));
  assert.throws(() => source.parseFinanceResponse('{"status":"error"}'));
  try {
    global.fetch = async (url, init) => {
      const u = new URL(url),
        name = u.searchParams.get("sheet");
      fetched.push({ name, init });
      assert.equal(u.hostname, "docs.google.com");
      assert.equal(init.cache, "no-store");
      return new Response(
        "google.visualization.Query.setResponse(" +
          JSON.stringify({
            status: "ok",
            table: { cols: [{}], rows: tables[name].map((c) => ({ c })) },
          }) +
          ");",
      );
    };
    fetched = [];
    const [a, b] = await Promise.all([
      source.loadFinance("owner@example.test", "fixture-sheet-1234567890"),
      source.loadFinance("owner@example.test", "fixture-sheet-1234567890"),
    ]);
    assert.equal(fetched.length, 7);
    assert.equal(a, b);
    assert(!fetched.some((f) => f.name === "MF & Stocks"));
    await source.loadFinance("owner@example.test", "fixture-sheet-1234567890");
    assert.equal(fetched.length, 7);
    await source.loadFinance("owner@example.test", "fixture-sheet-1234567890", true);
    assert.equal(fetched.length, 14);
    await source.loadFinance("other@example.test", "fixture-sheet-1234567890");
    assert.equal(fetched.length, 21);
    assert.equal(a.my.total, 200);
    assert.equal(a.sources.length, 7);
    assert(a.sources.every((source) => Number.isFinite(Date.parse(source.checkedAt))));
  } finally {
    global.fetch = fetchOriginal;
  }
  console.log(
    "Passed: owner-only GET, no guest/cross-account fetch, private response caching, no write endpoint, precise units, duplicate exclusion, missing/zero quote safety, reconciliation, allocation coverage, account-scoped caching, force refresh and in-flight dedup. Storage/Sheets mocked.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
