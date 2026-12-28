/** Read-only values from the configured finance workbook. Never treat a missing quote as zero. */
export type FinanceCell = { v?: unknown; f?: string | null } | null;
export type FinanceRows = FinanceCell[][];
export type Holding = {
  id: string;
  name: string;
  symbol: string;
  category: string;
  subcategory: string;
  units: number | null;
  price: number | null;
  value: number | null;
  reportedValue: number | null;
  issue: string | null;
  sheet: "Stocks" | "MF" | "Mummy MF ";
  row: number;
};
export type Portfolio = {
  holdings: Holding[];
  knownValue: number;
  total: number | null;
  missing: number;
  reportedTotal: number | null;
  reconciled: boolean;
};
export type FinanceAllocation = {
  item: string;
  category: string;
  type: "Asset" | "Liability";
  target: number | null;
  value: number | null;
};
export type FinanceHistoryRow = {
  id: string;
  category: string;
  item: string;
  amount: number | null;
  date: string | null;
  dateLabel: string;
  row: number;
};
export type FinanceSnapshot = {
  account: string;
  fetchedAt: string;
  spreadsheetUrl: string;
  my: Portfolio;
  mother: Portfolio;
  allocation: FinanceAllocation[];
  sheetTotal: number | null;
  sheetDate: string | null;
  sources: { sheet: string; checkedAt: string }[];
  history: FinanceHistoryRow[];
  fire: {
    items: { name: string; amount: number | null; row: number }[];
    monthlyBudget: number | null;
    annualBudget: number | null;
    target: number | null;
    multiplier: number | null;
  };
  notices: string[];
};
export function financeNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || !value.trim()) return null;
  const text = value.trim().replace(/₹|INR|\s|,/g, "");
  return /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) && Number.isFinite(Number(text))
    ? Number(text)
    : null;
}
const text = (cell: FinanceCell | undefined) => (typeof cell?.v === "string" ? cell.v.trim() : "");
const number = (cell: FinanceCell | undefined) => financeNumber(cell?.v);
const key = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
export function financeHoldings(rows: FinanceRows, sheet: Holding["sheet"]): Holding[] {
  if (
    text(rows[0]?.[0]) !== "Name" ||
    text(rows[0]?.[1]) !== "Symbol" ||
    text(rows[0]?.[2]) !== "Category"
  )
    throw new Error("Holdings layout changed");
  return rows.slice(1).flatMap((cells, index) => {
    const name = text(cells[0]),
      symbol = text(cells[1]);
    if (!name && !symbol && number(cells[5]) === null) return [];
    const units = number(cells[5]),
      price = number(cells[4]),
      reportedValue = number(cells[6]);
    let issue =
      !name || !symbol
        ? "Holding identity incomplete"
        : units === null || units < 0
          ? "Units unavailable or invalid"
          : price === null || price < 0 || (price === 0 && units > 0)
            ? "Quote unavailable"
            : null;
    const computed =
      units !== null && units >= 0 && price !== null && price >= 0 ? units * price : null;
    if (
      !issue &&
      computed !== null &&
      reportedValue !== null &&
      Math.abs(computed - reportedValue) > Math.max(0.02, Math.abs(computed) * 1e-9)
    )
      issue = "Sheet amount does not match price × units";
    return [
      {
        id: `${sheet}:${index + 2}`,
        sheet,
        row: index + 2,
        name: name || "Unnamed holding",
        symbol,
        category: text(cells[2]),
        subcategory: text(cells[3]),
        units,
        price,
        value: issue ? null : computed,
        reportedValue,
        issue,
      },
    ];
  });
}
export function financePortfolio(holdings: Holding[], reportedTotal: number | null): Portfolio {
  const knownValue = holdings.reduce((sum, holding) => sum + (holding.value ?? 0), 0),
    missing = holdings.filter((h) => h.value === null).length;
  if (!Number.isFinite(knownValue)) throw new Error("Invalid portfolio total");
  return {
    holdings,
    knownValue,
    missing,
    total: missing ? null : knownValue,
    reportedTotal,
    reconciled: !missing && reportedTotal !== null && Math.abs(knownValue - reportedTotal) <= 0.02,
  };
}
export function buildFinance(
  tables: Record<
    | "Stocks"
    | "MF"
    | "Mummy MF "
    | "Ideal Allocation"
    | "Current Networth"
    | "Monthly Budget"
    | "Snapshot",
    FinanceRows
  >,
  account: string,
  spreadsheetId: string,
  now = new Date(),
): FinanceSnapshot {
  const stocks = tables.Stocks,
    mf = tables.MF,
    mother = tables["Mummy MF "],
    ideal = tables["Ideal Allocation"],
    net = tables["Current Networth"];
  if (
    text(ideal[0]?.[0]) !== "Item" ||
    text(ideal[0]?.[1]) !== "Type" ||
    text(net[0]?.[0]) !== "Category" ||
    text(net[0]?.[1]) !== "Item"
  )
    throw new Error("Summary layout changed");
  const reportedMyStocks = number(stocks[0]?.[10]),
    reportedMyMf = number(mf[0]?.[10]);
  const my = financePortfolio(
    [...financeHoldings(stocks, "Stocks"), ...financeHoldings(mf, "MF")],
    reportedMyStocks !== null && reportedMyMf !== null ? reportedMyStocks + reportedMyMf : null,
  );
  const parent = financePortfolio(financeHoldings(mother, "Mummy MF "), number(mother[0]?.[10]));
  const allocation: FinanceAllocation[] = ideal.slice(1).flatMap((row) => {
    const type = text(row[1]);
    if (type !== "Asset" && type !== "Liability") return [];
    const item = text(row[0]),
      match = net.slice(1).find((n) => key(text(n[1])) === key(item));
    return [
      {
        item,
        category: text(row[2]),
        type,
        target: number(row[3]),
        value: match ? number(match[2]) : null,
      },
    ];
  });
  const budget = tables["Monthly Budget"];
  if (text(budget?.[0]?.[0]) !== "Item name") throw new Error("Budget layout changed");
  const validAmount = (value: number | null) => (value !== null && value >= 0 ? value : null);
  const monthlyBudget = validAmount(
    number(budget.find((row) => key(text(row[0])) === "total")?.[1]),
  );
  const fireRow = budget.find((row) => /^fire number\s*\(\d+(?:\.\d+)?x\)$/i.test(text(row[0])));
  const multiplier = fireRow ? Number(text(fireRow[0]).match(/\((\d+(?:\.\d+)?)x\)/i)?.[1]) : null;
  const budgetItems = budget.slice(1).flatMap((row, index) => {
    const name = text(row[0]);
    return name && key(name) !== "total" && !/^fire number/i.test(name)
      ? [{ name, amount: validAmount(number(row[1])), row: index + 2 }]
      : [];
  });
  const fire = {
    items: budgetItems,
    monthlyBudget,
    annualBudget: monthlyBudget === null ? null : monthlyBudget * 12,
    target: validAmount(number(fireRow?.[1])),
    multiplier: multiplier && Number.isFinite(multiplier) ? multiplier : null,
  };
  const notices: string[] = [];
  if (fire.monthlyBudget === null || fire.target === null)
    notices.push(
      "Budget or FIRE target is unavailable in Monthly Budget. Missing amounts are not treated as zero.",
    );

  if (my.missing || parent.missing)
    notices.push(
      "Some holdings have unavailable quotes or invalid values. Totals are marked incomplete; missing amounts are never treated as zero.",
    );
  if (!my.reconciled && !my.missing)
    notices.push(
      "My holdings do not reconcile with the sheet totals. Review the source before using the summary.",
    );
  if (!parent.reconciled && !parent.missing)
    notices.push("Mother’s holdings do not reconcile with the sheet total.");
  if (allocation.some((a) => a.value === null))
    notices.push(
      "Some net-worth categories are blank or unavailable. Allocation coverage is incomplete.",
    );
  const history = financeHistory(tables.Snapshot);
  return {
    sources: [],
    history,
    fire,
    account,
    fetchedAt: now.toISOString(),
    spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    my,
    mother: parent,
    allocation,
    sheetTotal: number(net[0]?.[8]),
    sheetDate: net[0]?.[2]?.f || text(net[0]?.[2]) || null,
    notices,
  };
}
export function allocationSummary(rows: FinanceAllocation[]) {
  const assets = rows.filter((r) => r.type === "Asset");
  const known = assets.reduce((sum, r) => sum + (r.value ?? 0), 0);
  const complete =
    assets.length > 0 && assets.every((r) => r.value !== null && r.value >= 0) && known > 0;
  return {
    known,
    complete,
    rows: assets.map((r) => ({
      ...r,
      actual: complete && r.value !== null ? r.value / known : null,
    })),
  };
}

/** Dates are source calendar dates, never inferred from fetch time or local timezone. */
export function financeHistoryDate(cell: FinanceCell | undefined): string | null {
  const raw = typeof cell?.v === "string" ? cell.v : "";
  const gviz = raw.match(/^Date\((\d{4}),(\d{1,2}),(\d{1,2})(?:,[\d,]+)?\)$/);
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const named = (cell?.f || raw).match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  let y: number, m: number, d: number;
  if (gviz) {
    y = +gviz[1];
    m = +gviz[2] + 1;
    d = +gviz[3];
  } else if (iso) {
    y = +iso[1];
    m = +iso[2];
    d = +iso[3];
  } else if (named) {
    y = +named[3];
    m =
      ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(
        named[2].toLowerCase(),
      ) + 1;
    d = +named[1];
  } else return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  return y >= 1900 &&
    y <= 9999 &&
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
    ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
    : null;
}
export function financeHistory(rows: FinanceRows): FinanceHistoryRow[] {
  if (text(rows?.[0]?.[0]) !== "Category" || text(rows?.[0]?.[1]) !== "Item")
    throw new Error("Snapshot layout changed");
  return rows.slice(1).flatMap((row, index) => {
    const item = text(row[1]);
    if (!item) return [];
    return [
      {
        id: `snapshot:${index + 2}`,
        category: text(row[0]),
        item,
        amount: number(row[2]),
        date: financeHistoryDate(row[3]),
        dateLabel: row[3]?.f || text(row[3]) || "Date unavailable",
        row: index + 2,
      },
    ];
  });
}
export function fireScenario(monthly: string, multiplier: string): number | null {
  const numeric = /^(?:\d+(?:\.\d*)?|\.\d+)$/;
  if (!numeric.test(monthly.trim()) || !numeric.test(multiplier.trim())) return null;
  const spending = Number(monthly),
    factor = Number(multiplier),
    target = spending * 12 * factor;
  return Number.isFinite(target) && spending >= 0 && factor > 0 ? target : null;
}
export function allocationGap(actual: number | null, target: number | null): number | null {
  return actual !== null &&
    target !== null &&
    Number.isFinite(actual) &&
    Number.isFinite(target) &&
    target >= 0 &&
    target <= 1
    ? (actual - target) * 100
    : null;
}

export function holdingConcentration(portfolio: Portfolio) {
  const complete = portfolio.total !== null && portfolio.total > 0 && portfolio.reconciled;
  return portfolio.holdings
    .slice()
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
    .map((h) => ({
      ...h,
      share: complete && h.value !== null ? h.value / portfolio.total! : null,
    }));
}
export function snapshotDifference(
  rows: FinanceHistoryRow[],
  earlierId: string,
  laterId: string,
): number | null {
  const earlier = rows.find((row) => row.id === earlierId),
    later = rows.find((row) => row.id === laterId);
  if (
    !earlier ||
    !later ||
    earlier.id === later.id ||
    !earlier.date ||
    !later.date ||
    earlier.date >= later.date ||
    key(earlier.category) !== key(later.category) ||
    key(earlier.item) !== key(later.item) ||
    earlier.amount === null ||
    later.amount === null
  )
    return null;
  const difference = later.amount - earlier.amount;
  return Number.isFinite(difference) ? difference : null;
}
export function categoryBudgetScenario(
  items: FinanceSnapshot["fire"]["items"],
  overrides: Record<number, string>,
): number | null {
  if (!items.length) return null;
  let total = 0;
  for (const item of items) {
    const raw = overrides[item.row];
    let value = item.amount;
    if (raw !== undefined) {
      if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw.trim())) return null;
      value = Number(raw);
    }
    if (value === null || !Number.isFinite(value) || value < 0) return null;
    total += value;
  }
  return Number.isFinite(total) ? total : null;
}

export type FinanceHoldingSearch = {
  id: string;
  name: string;
  symbol: string;
  category: string;
  owner: "my" | "mother";
};
export type FinanceSearchIndex = { account: string; holdings: FinanceHoldingSearch[] };
export type FinanceHoldingRequest = {
  account: string;
  id: string;
  name: string;
  symbol: string;
  owner: "my" | "mother";
  token: number;
};
export function financeSearchIndex(data: FinanceSnapshot): FinanceSearchIndex {
  const project = (owner: "my" | "mother") =>
    data[owner].holdings.map(({ id, name, symbol, category }) => ({
      id,
      name,
      symbol,
      category,
      owner,
    }));
  return { account: data.account, holdings: [...project("my"), ...project("mother")] };
}
export function snapshotAllocations(data: FinanceSnapshot) {
  const assets = data.allocation.filter((row) => row.type === "Asset");
  const dates = Array.from(
    new Set(data.history.flatMap((row) => (row.date ? [row.date] : []))),
  ).sort();
  return dates.map((date) => {
    const source = data.history.filter((row) => row.date === date);
    const rows = assets.map((asset) => {
      const matches = source.filter(
        (row) => key(row.item) === key(asset.item) && key(row.category) === key(asset.category),
      );
      return {
        item: asset.item,
        value:
          matches.length === 1 && matches[0].amount !== null && matches[0].amount >= 0
            ? matches[0].amount
            : null,
      };
    });
    const total = rows.reduce((sum, row) => sum + (row.value ?? 0), 0);
    const known = rows.filter((row) => row.value !== null).length;
    const unexpected = source.some(
      (row) =>
        !data.allocation.some(
          (item) => key(item.item) === key(row.item) && key(item.category) === key(row.category),
        ),
    );
    const complete =
      assets.length > 0 &&
      known === assets.length &&
      Number.isFinite(total) &&
      total > 0 &&
      !unexpected;
    return {
      date,
      complete,
      known,
      expected: assets.length,
      rows: rows.map((row) => ({
        ...row,
        share: complete && row.value !== null ? row.value / total : null,
      })),
    };
  });
}
export type FinanceValueChange = {
  key: string;
  label: string;
  owner: string;
  before: number | null;
  after: number | null;
  kind: "added" | "removed" | "changed";
  field: "Value" | "Unit price" | "Units";
};
export function financeValueChanges(
  before: FinanceSnapshot,
  after: FinanceSnapshot,
): FinanceValueChange[] {
  if (before.account !== after.account) return [];
  const entries = (data: FinanceSnapshot) =>
    (["my", "mother"] as const).flatMap((owner) =>
      data[owner].holdings.map((h) => ({
        key: `${owner}:${h.sheet}:${h.row}:${h.symbol}:${h.name}`,
        label: h.name,
        owner: owner === "my" ? "My portfolio" : "Mother’s portfolio",
        value: h.value,
        price: h.price,
        units: h.units,
      })),
    );
  const oldRows = new Map(entries(before).map((row) => [row.key, row])),
    newRows = new Map(entries(after).map((row) => [row.key, row]));
  const changes: FinanceValueChange[] = [];
  for (const [key, row] of Array.from(newRows.entries())) {
    const old = oldRows.get(key);
    if (!old)
      changes.push({
        key,
        label: row.label,
        owner: row.owner,
        before: null,
        after: row.value,
        kind: "added",
        field: "Value",
      });
    else
      for (const field of ["value", "price", "units"] as const)
        if (old[field] !== row[field])
          changes.push({
            key: key + ":" + field,
            label: row.label,
            owner: row.owner,
            before: old[field],
            after: row[field],
            kind: "changed",
            field: field === "value" ? "Value" : field === "price" ? "Unit price" : "Units",
          });
  }
  for (const [key, row] of Array.from(oldRows.entries()))
    if (!newRows.has(key))
      changes.push({
        key,
        label: row.label,
        owner: row.owner,
        before: row.value,
        after: null,
        kind: "removed",
        field: "Value",
      });
  return changes;
}

export function resolveFinanceHolding(
  data: FinanceSnapshot,
  request: FinanceHoldingRequest,
): Holding | null {
  if (data.account !== request.account) return null;
  const matches = data[request.owner].holdings.filter(
    (row) => row.symbol === request.symbol && row.name === request.name,
  );
  return matches.find((row) => row.id === request.id) ?? (matches.length === 1 ? matches[0] : null);
}
