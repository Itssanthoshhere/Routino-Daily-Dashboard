"use client";
import { FinanceRefreshChanges } from "./FinanceReview";
import { FinanceDisplayContext, useFinanceDisplay } from "./FinanceDisplay";
import { FinanceConcentration } from "./FinanceInsights";
import {
  FinanceBudgetTools,
  FinanceAllocationGap,
  FinanceHealth,
  FinanceHistory,
} from "./FinanceTools";
import { useEffect, useRef, useState } from "react";
import {
  ExternalLink,
  RefreshCw,
  Wallet,
  Users,
  ChartPie,
  Search,
  TriangleAlert,
} from "lucide-react";
import {
  allocationSummary,
  resolveFinanceHolding,
  financeSearchIndex,
  financeValueChanges,
  type FinanceValueChange,
  type FinanceHoldingRequest,
  type FinanceSearchIndex,
  type FinanceSnapshot,
  type Portfolio,
  type Holding,
} from "@/lib/finance";
const button =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold transition hover:border-red-200 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-700 disabled:opacity-50";
const percent = (value: number | null) =>
  value === null
    ? "—"
    : new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1 }).format(value);
const tabs = [
  "Overview",
  "My holdings",
  "Mother’s holdings",
  "Allocation",
  "Health",
  "History",
] as const;
type FinanceViewProps = {
  account: string | null;
  onReadStatus?: (account: string, success: boolean, at?: string) => void;
  onSearchIndex?: (index: FinanceSearchIndex | null) => void;
  holdingRequest?: FinanceHoldingRequest | null;
  onHoldingOpened?: () => void;
};
export function FinanceView({ account, ...props }: FinanceViewProps) {
  const [hidden, setHidden] = useState(false);
  return (
    <FinanceDisplayContext.Provider value={hidden}>
      <FinanceAccount
        {...props}
        hidden={hidden}
        setHidden={setHidden}
        key={account || "guest"}
        account={account}
      />
    </FinanceDisplayContext.Provider>
  );
}
function FinanceAccount({
  account,
  hidden,
  setHidden,
  onSearchIndex,
  holdingRequest,
  onHoldingOpened,
  onReadStatus,
}: FinanceViewProps & { hidden: boolean; setHidden: (value: boolean) => void }) {
  const { money } = useFinanceDisplay();
  const [expanded, setExpanded] = useState(true),
    [selectedHolding, setSelectedHolding] = useState<string | null>(null),
    [comparison, setComparison] = useState<{
      from: string;
      to: string;
      rows: FinanceValueChange[];
    } | null>(null);
  const previousSnapshot = useRef<FinanceSnapshot | null>(null);

  const [data, setData] = useState<FinanceSnapshot | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [tab, setTab] = useState<(typeof tabs)[number]>("Overview"),
    [query, setQuery] = useState(""),
    [asset, setAsset] = useState("All"),
    [combined, setCombined] = useState(false);
  const controller = useRef<AbortController | null>(null),
    sequence = useRef(0),
    lastSuccess = useRef(0),
    inFlight = useRef(false);
  async function refresh(force = false) {
    if (!account) return;
    const id = ++sequence.current;
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/finance" + (force ? "?force=true" : ""), {
        cache: "no-store",
        signal: abort.signal,
      });
      const result = await response.json();
      if (id !== sequence.current || abort.signal.aborted) return;
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          setData(null);
          previousSnapshot.current = null;
          setComparison(null);
          onSearchIndex?.(null);
        }
        throw new Error(result.error || "Finance refresh failed.");
      }
      if (result.data?.account !== account.toLowerCase())
        throw new Error("Account changed. Reload Finance to continue.");
      lastSuccess.current = Date.now();
      const snapshot = result.data as FinanceSnapshot;
      const previous = previousSnapshot.current;
      if (previous)
        setComparison({
          from: previous.fetchedAt,
          to: snapshot.fetchedAt,
          rows: financeValueChanges(previous, snapshot),
        });
      onReadStatus?.(snapshot.account, true, snapshot.fetchedAt);
      previousSnapshot.current = snapshot;
      setData(snapshot);
      onSearchIndex?.(financeSearchIndex(snapshot));
    } catch (e) {
      if (!abort.signal.aborted && id === sequence.current) {
        onReadStatus?.(account, false);
        setError(e instanceof Error ? e.message : "Finance refresh failed.");
      }
    } finally {
      if (!abort.signal.aborted && id === sequence.current) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    void refresh();
    const visibleRefresh = () => {
      if (
        !inFlight.current &&
        navigator.onLine &&
        document.visibilityState === "visible" &&
        Date.now() - lastSuccess.current >= 60000
      )
        void refresh();
    };
    const timer = window.setInterval(visibleRefresh, 60000);
    window.addEventListener("focus", visibleRefresh);
    document.addEventListener("visibilitychange", visibleRefresh);
    return () => {
      sequence.current++;
      controller.current?.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", visibleRefresh);
      document.removeEventListener("visibilitychange", visibleRefresh);
    };
  }, [account]); // Account boundary remounts this view; never carry a portfolio into another account.
  useEffect(() => {
    if (!data || !holdingRequest || holdingRequest.account !== account) return;
    const holding = resolveFinanceHolding(data, holdingRequest);
    if (holding) {
      setTab(holdingRequest.owner === "my" ? "My holdings" : "Mother’s holdings");
      setQuery("");
      setAsset("All");
      setSelectedHolding(holding.id);
    } else setError("This holding is no longer in the loaded portfolio.");
    onHoldingOpened?.();
  }, [data, holdingRequest, account, onHoldingOpened]);
  useEffect(() => {
    if (!selectedHolding || !["My holdings", "Mother’s holdings"].includes(tab)) return;
    const frame = requestAnimationFrame(() =>
      document
        .getElementById("finance-holding-" + encodeURIComponent(selectedHolding))
        ?.scrollIntoView({ block: "center", behavior: "auto" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [selectedHolding, tab]);
  const allocation = data ? allocationSummary(data.allocation) : null;
  const holdings = data
    ? tab === "Mother’s holdings"
      ? data.mother.holdings
      : data.my.holdings
    : [];
  const visible = holdings.filter(
    (h) =>
      (asset === "All" || (asset === "Stocks" ? h.sheet === "Stocks" : h.sheet !== "Stocks")) &&
      (!query.trim() ||
        `${h.name} ${h.symbol} ${h.category} ${h.subcategory}`
          .toLowerCase()
          .includes(query.trim().toLowerCase())),
  );
  return (
    <div className="min-w-0 space-y-4" aria-label="Finance workspace">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Finance</h1>
          <p className="mt-1 text-xs text-muted">
            Your portfolios, together in one place. Read-only from Google Sheets.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {tab === "Overview" && (
            <button
              type="button"
              className={button}
              aria-pressed={!expanded}
              aria-controls="finance-overview-details"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Compact overview" : "Expand overview"}
            </button>
          )}
          <button
            type="button"
            className={button}
            aria-pressed={hidden}
            onClick={() => setHidden(!hidden)}
          >
            {hidden ? "Show amounts" : "Hide amounts"}
          </button>
          <button
            type="button"
            className={button}
            disabled={!account || busy}
            onClick={() => void refresh(true)}
          >
            <RefreshCw size={14} className={busy ? "animate-spin" : ""} />
            {busy ? "Refreshing…" : "Refresh Finance"}
          </button>
          {data && (
            <a
              className={button}
              href={data.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open spreadsheet
              <ExternalLink size={13} />
            </a>
          )}
        </div>
      </header>
      {hidden && (
        <p className="text-xs text-muted">
          Amounts hidden for this view. Display control only; source links still open your
          spreadsheet.
        </p>
      )}
      {!account && (
        <p role="status" className="rounded-xl border border-line bg-white p-4 text-sm">
          Sign in to view your configured finance spreadsheet. No personal portfolio is shown in
          preview mode.
        </p>
      )}
      {account && busy && !data && (
        <p role="status" className="rounded-xl border border-line bg-white p-4 text-sm text-muted">
          Loading portfolios from your sheet…
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
        >
          {error}
          {data ? " Showing the last successful refresh." : ""}
        </p>
      )}
      {data && (
        <>
          <p role="status" className="text-xs text-muted">
            {error ? "Last successful refresh" : "Updated"}:{" "}
            {new Date(data.fetchedAt).toLocaleString("en-IN", {
              day: "numeric",
              month: "short",
              hour: "numeric",
              minute: "2-digit",
            })}{" "}
            · {busy ? "Refreshing…" : "Quotes may be delayed."}
          </p>
          <nav aria-label="Finance views" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {tabs.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={tab === name}
                className={button + (tab === name ? " border-red-200 bg-red-50 text-red-700" : "")}
                onClick={() => {
                  setSelectedHolding(null);
                  setTab(name);
                  setQuery("");
                  setAsset("All");
                }}
              >
                {name}
              </button>
            ))}
          </nav>
          <FinanceRefreshChanges comparison={comparison} />
          {!!data.notices.length && (
            <details className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <summary className="flex min-h-8 cursor-pointer items-center gap-2 font-semibold">
                <TriangleAlert size={14} />
                {data.notices.length} data checks to review
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {data.notices.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </details>
          )}
          {tab === "Overview" ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <PortfolioCard
                  title="My investments"
                  portfolio={data.my}
                  icon="my"
                  onOpen={() => setTab("My holdings")}
                />
                <PortfolioCard
                  title="Mother’s investments"
                  portfolio={data.mother}
                  icon="mother"
                  onOpen={() => setTab("Mother’s holdings")}
                />
              </div>
              <section aria-label="My investment types" className="grid grid-cols-2 gap-3">
                {(["Stocks", "Mutual funds"] as const).map((type) => {
                  const items = data.my.holdings.filter((h) =>
                    type === "Stocks" ? h.sheet === "Stocks" : h.sheet === "MF",
                  );
                  const missing = items.filter((h) => h.value === null).length;
                  const subtotal = items.reduce((sum, h) => sum + (h.value ?? 0), 0);
                  return (
                    <button
                      key={type}
                      type="button"
                      className="min-w-0 rounded-2xl border border-line bg-white p-4 text-left transition hover:border-red-200 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-700"
                      onClick={() => {
                        setTab("My holdings");
                        setAsset(type);
                        setQuery("");
                      }}
                    >
                      <span className="text-xs font-semibold text-muted">{type}</span>
                      <span className="mt-2 block break-words text-lg font-bold">
                        {missing ? "Incomplete" : money(subtotal)}
                      </span>
                      <span className="mt-1 block text-xs text-muted">
                        {items.length} holdings · View {type.toLowerCase()} →
                      </span>
                      {missing > 0 && (
                        <span className="mt-2 block text-xs text-amber-800">
                          Known {money(subtotal)} · {missing} unavailable
                        </span>
                      )}
                    </button>
                  );
                })}
              </section>
              <FinanceConcentration data={data} />
              <div id="finance-overview-details" className="space-y-4" hidden={!expanded}>
                <section className="rounded-2xl border border-line bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold">Family view</h2>
                      <p className="mt-1 text-xs text-muted">
                        Separate ownership. Combine only when you choose.
                      </p>
                    </div>
                    <button
                      type="button"
                      className={button}
                      aria-expanded={combined}
                      onClick={() => setCombined(!combined)}
                    >
                      {combined ? "Hide combined value" : "Show combined value"}
                    </button>
                  </div>
                  {combined && (
                    <p className="mt-3 text-lg font-bold">
                      {data.my.total !== null && data.mother.total !== null
                        ? money(data.my.total + data.mother.total)
                        : "Incomplete valuation"}
                      <span className="mt-1 block text-xs font-normal text-muted">
                        Investment holdings only; excludes cash, loans and other assets.
                      </span>
                    </p>
                  )}
                </section>
                <section
                  aria-label="FIRE summary"
                  className="rounded-2xl border border-line bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold">FIRE target</h2>
                    <a
                      className={button}
                      href={data.spreadsheetUrl + "#gid=391552757"}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View budget
                      <ExternalLink size={13} />
                    </a>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div>
                      <dt className="text-xs text-muted">Monthly budget</dt>
                      <dd className="mt-1 break-words text-sm font-semibold">
                        {money(data.fire.monthlyBudget)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Annual budget</dt>
                      <dd className="mt-1 break-words text-sm font-semibold">
                        {money(data.fire.annualBudget)}
                      </dd>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <dt className="text-xs text-muted">
                        Sheet FIRE target
                        {data.fire.multiplier !== null ? ` · ${data.fire.multiplier}× annual` : ""}
                      </dt>
                      <dd className="mt-1 break-words text-lg font-bold text-red-700">
                        {money(data.fire.target)}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-xs text-muted">
                    From Monthly Budget. Annual budget = monthly × 12; the target is the sheet’s
                    recorded value. This spending-based estimate does not model inflation, taxes or
                    investment returns.
                  </p>
                  <FinanceBudgetTools data={data} />
                </section>
                <section className="rounded-2xl border border-line bg-white p-4">
                  <h2 className="text-sm font-semibold">Your wider finance sheet</h2>
                  <p className="mt-2 text-lg font-bold">
                    {money(data.sheetTotal)}
                    <span className="ml-2 text-xs font-normal text-muted">
                      Reported sheet total
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    From Current Networth · Sheet date: {data.sheetDate || "Not provided"}. Excludes
                    Mother’s holdings. The sheet date is separate from quote freshness.
                  </p>
                  <p className="mt-3 text-xs text-muted">
                    Holdings are counted once. Purchase costs and transaction history are not
                    recorded here, so investment returns are unavailable.
                  </p>
                </section>
              </div>
            </>
          ) : tab === "Health" ? (
            <FinanceHealth data={data} refreshError={!!error} />
          ) : tab === "History" ? (
            <FinanceHistory data={data} />
          ) : tab === "Allocation" ? (
            <section className="rounded-2xl border border-line bg-white p-4">
              <div className="flex items-center gap-2">
                <ChartPie size={18} className="text-red-700" />
                <h2 className="font-semibold">My asset allocation</h2>
              </div>
              <p className="my-2 text-xs text-muted">
                Current Networth compared with your existing Ideal Allocation targets. Mother’s
                holdings and liabilities are excluded from asset percentages. Gaps compare loaded
                percentages with saved targets; they do not place trades.
              </p>
              {!allocation?.complete && (
                <p className="mb-3 text-sm text-amber-800">
                  Allocation is incomplete. Missing categories are not counted as zero; percentages
                  are withheld.
                </p>
              )}
              <div className="space-y-3">
                {allocation?.rows.map((row) => (
                  <div key={row.item} className="rounded-xl border border-line p-3">
                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                      <span className="font-semibold">{row.item}</span>
                      <span>{money(row.value)}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted">
                      <span>Actual {percent(row.actual)}</span>
                      <span>Target {percent(row.target)}</span>
                    </div>
                    <FinanceAllocationGap actual={row.actual} target={row.target} />
                    {row.actual !== null && (
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-red-700"
                          style={{ width: `${Math.max(0, Math.min(100, row.actual * 100))}%` }}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <details className="mt-4 text-xs">
                <summary className="cursor-pointer py-2 font-semibold">
                  Liabilities in the source
                </summary>
                {data.allocation
                  .filter((r) => r.type === "Liability")
                  .map((row) => (
                    <p className="py-1" key={row.item}>
                      {row.item}: {money(row.value)}
                    </p>
                  ))}
              </details>
            </section>
          ) : (
            <section className="min-w-0 rounded-2xl border border-line bg-white p-3 sm:p-4">
              <h2 className="text-base font-semibold">{tab}</h2>
              <div className="my-3 flex flex-wrap gap-2">
                <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line px-3">
                  <Search size={14} className="shrink-0 text-muted" />
                  <input
                    aria-label="Search finance holdings"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Name, symbol or category…"
                    className="min-h-11 w-full min-w-0 bg-transparent text-base outline-none sm:text-sm"
                  />
                </label>
                {tab === "My holdings" && (
                  <select
                    aria-label="Holding type"
                    value={asset}
                    onChange={(e) => setAsset(e.target.value)}
                    className="max-w-full rounded-xl border border-line px-3 text-sm"
                  >
                    <option>All</option>
                    <option>Stocks</option>
                    <option>Mutual funds</option>
                  </select>
                )}
              </div>
              <p role="status" className="mb-3 text-xs text-muted">
                {visible.length} matching holdings · Filters do not change portfolio totals
              </p>
              <div className="space-y-2">
                {visible.map((holding) => (
                  <HoldingRow
                    key={holding.id}
                    selected={holding.id === selectedHolding}
                    holding={holding}
                    url={data.spreadsheetUrl}
                  />
                ))}
              </div>
              {!visible.length && (
                <p className="py-5 text-sm text-muted">No holdings match your filters.</p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
function PortfolioCard({
  title,
  portfolio,
  icon,
  onOpen,
}: {
  title: string;
  portfolio: Portfolio;
  icon: "my" | "mother";
  onOpen: () => void;
}) {
  const { money } = useFinanceDisplay();
  const Icon = icon === "my" ? Wallet : Users;
  return (
    <section className="rounded-2xl border border-line bg-white p-4">
      <div className="flex items-center gap-2">
        <span className="rounded-xl bg-red-50 p-2 text-red-700">
          <Icon size={17} />
        </span>
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      <p className="mt-4 text-2xl font-bold">
        {portfolio.total === null ? "Incomplete" : money(portfolio.total)}
      </p>
      {portfolio.total === null && (
        <p className="mt-1 text-xs text-amber-800">
          Known subtotal {money(portfolio.knownValue)} · {portfolio.missing} unavailable holding
          {portfolio.missing === 1 ? "" : "s"}
        </p>
      )}
      <p className="mt-2 text-xs text-muted">
        {portfolio.holdings.length} holdings ·{" "}
        {portfolio.reconciled
          ? "Matches source totals"
          : portfolio.missing
            ? "Valuation incomplete"
            : "Source total needs review"}
      </p>
      <button type="button" className={button + " mt-4"} onClick={onOpen}>
        View {icon === "my" ? "my" : "mother’s"} holdings
      </button>
    </section>
  );
}
function HoldingRow({
  holding: h,
  url,
  selected,
}: {
  holding: Holding;
  url: string;
  selected?: boolean;
}) {
  const { money, decimal } = useFinanceDisplay();
  const gid = h.sheet === "Stocks" ? 1944409347 : h.sheet === "MF" ? 1871855708 : 601034776;
  // The source tabs are identified by their verified names; range opens the exact original row.
  const link = url + `#gid=${gid}&range=A${h.row}:I${h.row}`;
  return (
    <article
      id={"finance-holding-" + encodeURIComponent(h.id)}
      data-selected={selected ? "true" : undefined}
      className={
        "min-w-0 rounded-xl border p-3 " + (selected ? "border-red-400 bg-red-50" : "border-line")
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words text-sm font-semibold">{h.name}</h3>
          <p className="mt-1 break-all text-[11px] text-muted">{h.symbol}</p>
        </div>
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${h.name} in spreadsheet`}
          className="shrink-0 rounded-lg border border-line p-2 text-muted hover:text-red-700"
        >
          <ExternalLink size={14} />
        </a>
      </div>
      <p className="my-2 text-xs text-muted">
        {h.category} · {h.subcategory} · {h.sheet === "Stocks" ? "Stock" : "Mutual fund"}
      </p>
      <dl className="grid grid-cols-3 gap-2 text-xs">
        <div>
          <dt className="text-muted">Units</dt>
          <dd className="mt-1 break-words font-medium">{decimal(h.units)}</dd>
        </div>
        <div>
          <dt className="text-muted">Unit price</dt>
          <dd className="mt-1 break-words font-medium">{money(h.price)}</dd>
        </div>
        <div>
          <dt className="text-muted">Value</dt>
          <dd className="mt-1 break-words font-semibold">
            {h.value === null ? "Unavailable" : money(h.value)}
          </dd>
        </div>
      </dl>
      {h.issue && (
        <p className="mt-2 text-xs text-amber-800">
          {h.issue}. Excluded from known subtotal; full portfolio valuation remains incomplete.
        </p>
      )}
    </article>
  );
}
