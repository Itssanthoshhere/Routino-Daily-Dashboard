"use client";
import { Wallet } from "lucide-react";
import { SubscriptionPanelHeading } from "./SubscriptionPanelHeading";
import { createContext, useContext, useState } from "react";
import {
  billingCurrencies,
  budgetUsage,
  subscriptionBudgetStatus,
  validSubscriptionBudget,
  type SubscriptionBudget,
} from "@/lib/subscriptionPlanning";
import type { Subscription } from "@/types/subscriptions";
const Context = createContext<{
  budgets: SubscriptionBudget[];
  save: (budgets: SubscriptionBudget[]) => void;
}>({ budgets: [], save: () => {} });
export function SubscriptionBudgetProvider({
  budgets,
  onChange,
  children,
}: {
  budgets: SubscriptionBudget[];
  onChange: (budgets: SubscriptionBudget[]) => void;
  children: React.ReactNode;
}) {
  return <Context.Provider value={{ budgets, save: onChange }}>{children}</Context.Provider>;
}
export const formatBillingMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(amount);
export function SubscriptionBudgets({
  subscriptions,
  disabled,
}: {
  subscriptions: Subscription[];
  disabled: boolean;
}) {
  const { budgets, save } = useContext(Context);
  const [currency, setCurrency] = useState<Subscription["currency"]>("INR");
  const [limit, setLimit] = useState("");
  const [message, setMessage] = useState("");
  return (
    <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
      <SubscriptionPanelHeading
        icon={<Wallet size={19} />}
        title="Monthly subscription budgets"
        subtitle="Recurring plan estimates · Separate by currency"
      />
      <p className="mt-3 text-[11px] leading-relaxed text-muted">
        Estimates from active saved plan rates, not recorded payments. Currencies stay separate;
        bundles, one-time and unknown billing cycles add no recurring cost. Alerts stay in this
        workspace.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {budgetUsage(subscriptions, budgets)
          .filter((row) => row.monthly > 0 || row.limit !== undefined)
          .map((row) => {
            const usage = subscriptionBudgetStatus(row.monthly, row.limit);
            const warning =
              usage.state === "over" || usage.state === "near" || usage.state === "at-limit";
            const label =
              usage.state === "unset"
                ? "No limit set"
                : usage.state === "over"
                  ? "Over limit"
                  : usage.state === "at-limit"
                    ? "At limit"
                    : usage.state === "near"
                      ? "Near limit"
                      : "Within limit";
            return (
              <div
                key={row.currency}
                className={`min-w-0 rounded-xl border p-4 text-xs ${warning ? "border-amber-300 bg-amber-50" : "border-line bg-[#fafbf8]"}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>{row.currency}</strong>
                  <span
                    className={`rounded-full px-2 py-1 text-[10px] font-semibold ${warning ? "bg-amber-100 text-amber-900" : "bg-white text-muted"}`}
                  >
                    {label}
                  </span>
                </div>
                <p className="mt-3 break-words text-lg font-bold text-ink">
                  {usage.remaining === null
                    ? "Set a monthly limit"
                    : `${formatBillingMoney(Math.abs(usage.remaining), row.currency)} ${usage.state === "over" ? "over budget" : "remaining"}`}
                </p>
                <p className="mt-2 text-muted">
                  Projected {formatBillingMoney(row.monthly, row.currency)} / month
                  {row.limit !== undefined &&
                    ` · Limit ${formatBillingMoney(row.limit, row.currency)}`}
                </p>
                {row.limit !== undefined && (
                  <>
                    <div
                      aria-hidden="true"
                      className="mt-3 h-2 overflow-hidden rounded-full bg-black/5"
                    >
                      <div
                        className={`h-full rounded-full ${warning ? "bg-amber-600" : "bg-emerald-600"}`}
                        style={{ width: `${usage.barPercent}%` }}
                      />
                    </div>
                    <p className="mt-2 text-muted">
                      {usage.percent === null
                        ? "Zero monthly limit"
                        : `${usage.percent}% of limit projected`}
                    </p>
                  </>
                )}
              </div>
            );
          })}
      </div>
      <form
        className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-line bg-stone-50/60 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          const budget = { id: currency, monthlyLimit: Number(limit) };
          if (!limit.trim() || !validSubscriptionBudget(budget)) {
            setMessage("Enter a non-negative limit with up to two decimal places.");
            return;
          }
          try {
            save([...budgets.filter((b) => b.id !== currency), budget]);
            setMessage(`${currency} budget saved.`);
          } catch {
            setMessage("Could not save. Please retry.");
          }
        }}
      >
        <label className="text-xs">
          Currency
          <select
            disabled={disabled}
            className="mt-1 block min-h-11 rounded-lg border border-line bg-white p-2"
            value={currency}
            onChange={(e) => {
              const c = e.target.value as Subscription["currency"];
              setCurrency(c);
              setLimit(String(budgets.find((b) => b.id === c)?.monthlyLimit ?? ""));
            }}
          >
            {billingCurrencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          Monthly limit
          <input
            disabled={disabled}
            type="number"
            min="0"
            step="0.01"
            required
            className="mt-1 block min-h-11 w-40 max-w-full rounded-lg border border-line bg-white p-2"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
        </label>
        <button
          disabled={disabled}
          className="btn-theme min-h-11 rounded-lg border border-line px-3 py-2 text-xs"
        >
          Save limit
        </button>
        <button
          type="button"
          disabled={disabled || !budgets.some((b) => b.id === currency)}
          className="btn-theme min-h-11 rounded-lg border border-line px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => {
            try {
              save(budgets.filter((b) => b.id !== currency));
              setMessage(`${currency} limit removed.`);
            } catch {
              setMessage("Could not save. Please retry.");
            }
          }}
        >
          Remove limit
        </button>
      </form>
      <p role="status" className="mt-2 text-xs text-muted">
        {message}
      </p>
    </section>
  );
}
