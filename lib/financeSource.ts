import "server-only";
import { buildFinance, type FinanceRows, type FinanceSnapshot } from "@/lib/finance";
const sources = [
  "Stocks",
  "MF",
  "Mummy MF ",
  "Ideal Allocation",
  "Current Networth",
  "Monthly Budget",
  "Snapshot",
] as const;
const cache = new Map<string, FinanceSnapshot>();
const pending = new Map<string, Promise<FinanceSnapshot>>();
export function financeConfig() {
  return {
    sheetId: process.env.FINANCE_SPREADSHEET_ID?.trim() || "",
    owner: (process.env.FINANCE_OWNER_EMAIL || process.env.TRACKERS_OWNER_EMAIL || "")
      .trim()
      .toLowerCase(),
  };
}
export function parseFinanceResponse(text: string): FinanceRows {
  const start = text.indexOf("{"),
    end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("Invalid sheet response");
  const data = JSON.parse(text.slice(start, end + 1));
  if (
    data.status !== "ok" ||
    !Array.isArray(data.table?.cols) ||
    !Array.isArray(data.table?.rows) ||
    data.table.rows.length > 500
  )
    throw new Error("Sheet unavailable");
  return data.table.rows.map((row: { c?: unknown[] }) => {
    if (!Array.isArray(row.c) || row.c.length > 15) throw new Error("Invalid sheet row");
    return row.c;
  });
}
export async function loadFinance(
  account: string,
  sheetId: string,
  force = false,
): Promise<FinanceSnapshot> {
  const identity = account.toLowerCase(),
    key = identity + ":" + sheetId,
    cached = cache.get(key);
  if (!force && cached && Date.now() - Date.parse(cached.fetchedAt) < 60000) return cached;
  const running = pending.get(key);
  if (running) return running;
  const request = (async () => {
    const entries = await Promise.all(
      sources.map(async (sheet) => {
        const range =
          sheet === "Snapshot"
            ? "A1:D500"
            : sheet === "Monthly Budget"
              ? "A1:B50"
              : sheet === "Ideal Allocation"
                ? "A1:D30"
                : sheet === "Current Networth"
                  ? "A1:M30"
                  : "A1:K500";
        const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?${new URLSearchParams({ tqx: "out:json", headers: "0", sheet, range })}`;
        const response = await fetch(url, {
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
          redirect: "error",
        });
        if (!response.ok) throw new Error("Sheet unavailable");
        const text = await response.text();
        if (text.length > 1500000) throw new Error("Sheet response too large");
        return [sheet, parseFinanceResponse(text), new Date().toISOString()] as const;
      }),
    );
    const snapshot = buildFinance(
      Object.fromEntries(entries) as Record<(typeof sources)[number], FinanceRows>,
      identity,
      sheetId,
    );
    snapshot.sources = entries.map(([sheet, , checkedAt]) => ({ sheet, checkedAt }));
    if (cache.size >= 4 && !cache.has(key)) cache.delete(cache.keys().next().value!);
    cache.set(key, snapshot);
    return snapshot;
  })();
  pending.set(key, request);
  try {
    return await request;
  } finally {
    if (pending.get(key) === request) pending.delete(key);
  }
}
