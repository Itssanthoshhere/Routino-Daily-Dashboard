"use client";
import { useRef, useState } from "react";
import type { Subscription } from "@/types/subscriptions";
import type { AirtelData } from "@/types/airtel";
import { scenarioSubscriptions, type ForecastChange } from "@/lib/forecastScenario";
import { spendingForecast } from "@/lib/spendingForecast";
const money = (n: number, c: string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: c }).format(n);
export function SpendingForecast({
  subscriptions,
  airtel,
}: {
  subscriptions: Subscription[];
  airtel: AirtelData;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [months, setMonths] = useState<3 | 6 | 12>(3);
  const [changes, setChanges] = useState<Record<string, ForecastChange>>({});
  const [scenario, setScenario] = useState<{
    key: string;
    value: ReturnType<typeof spendingForecast>;
  } | null>(null);
  const [error, setError] = useState("");
  const today = new Intl.DateTimeFormat("en-CA").format(new Date());
  const forecast = spendingForecast(subscriptions, airtel, today, months);
  const scenarioKey = JSON.stringify([subscriptions, airtel, today, months, changes]);
  const simulated = scenario?.key === scenarioKey ? scenario.value : null;
  return (
    <>
      <button
        type="button"
        className="btn-theme rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold"
        onClick={() => {
          setChanges({});
          setScenario(null);
          setError("");
          dialog.current?.showModal();
        }}
      >
        Spending forecast
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="forecast-title"
        className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-2xl overflow-auto rounded-2xl border border-line bg-white p-5 backdrop:bg-black/40"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 id="forecast-title" className="font-semibold">
            Recurring bill forecast
          </h3>
          <button
            type="button"
            className="btn-theme rounded-lg border border-line px-3 py-2 text-xs"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
        <p className="mt-2 text-xs text-muted">
          From {today} through {forecast.through}. Covers the next {months} months, with partial
          first and last calendar months where needed. Uses current active plans, billing cadence
          and recorded renewal dates. Estimates only; no payments are created. Currencies are never
          combined. Amounts are whole-plan costs; shared-expense settlements are not deducted.
        </p>
        <label className="mt-3 block text-xs">
          Forecast horizon
          <select
            aria-label="Forecast horizon"
            className="ml-2 rounded-lg border border-line p-2"
            value={months}
            onChange={(e) => setMonths(Number(e.target.value) as 3 | 6 | 12)}
          >
            {[3, 6, 12].map((n) => (
              <option value={n} key={n}>
                {n} months
              </option>
            ))}
          </select>
        </label>
        <details className="mt-4 rounded-xl border border-line bg-white p-3 text-xs">
          <summary className="min-h-8 cursor-pointer font-semibold">
            What-if scenario · temporary
          </summary>
          <p className="mt-2 text-[10px] text-muted">
            Compare keeping plans, excluding future renewals from today, or changing a price/cycle.
            Existing renewal dates remain the anchors. Currencies stay separate. Nothing is saved,
            cancelled or sent to a provider; closing and reopening clears the scenario.
          </p>
          <div className="mt-3 max-h-64 space-y-3 overflow-auto">
            {subscriptions
              .filter(
                (plan) =>
                  plan.status === "active" &&
                  ["monthly", "quarterly", "yearly"].includes(plan.cycle),
              )
              .map((plan) => (
                <fieldset key={plan.id} className="rounded-lg border border-line p-3">
                  <legend className="px-1 font-semibold">
                    {plan.name} · {plan.currency}
                  </legend>
                  <label className="block">
                    Scenario for {plan.name}
                    <select
                      aria-label={`Scenario for ${plan.name}`}
                      className="mt-1 min-h-11 w-full rounded-lg border border-line p-2"
                      value={changes[plan.id]?.mode || "keep"}
                      onChange={(e) => {
                        const next = { ...changes };
                        if (e.target.value === "keep") delete next[plan.id];
                        else
                          next[plan.id] = {
                            mode: e.target.value as ForecastChange["mode"],
                            amount: String(plan.amount),
                            cycle: plan.cycle as ForecastChange["cycle"],
                          };
                        setChanges(next);
                      }}
                    >
                      <option value="keep">Keep current plan</option>
                      <option value="exclude">Exclude future renewals</option>
                      <option value="change">Change price / cycle in scenario</option>
                    </select>
                  </label>
                  {changes[plan.id]?.mode === "change" && (
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label>
                        Scenario amount for {plan.name}
                        <input
                          aria-label={`Scenario amount for ${plan.name}`}
                          type="number"
                          min="0"
                          max="1000000000"
                          step="0.01"
                          value={changes[plan.id].amount || ""}
                          onChange={(e) =>
                            setChanges({
                              ...changes,
                              [plan.id]: { ...changes[plan.id], amount: e.target.value },
                            })
                          }
                          className="mt-1 min-h-11 w-full rounded-lg border border-line p-2 text-base sm:text-xs"
                        />
                      </label>
                      <label>
                        Scenario cycle for {plan.name}
                        <select
                          aria-label={`Scenario cycle for ${plan.name}`}
                          value={changes[plan.id].cycle}
                          onChange={(e) =>
                            setChanges({
                              ...changes,
                              [plan.id]: {
                                ...changes[plan.id],
                                cycle: e.target.value as ForecastChange["cycle"],
                              },
                            })
                          }
                          className="mt-1 min-h-11 w-full rounded-lg border border-line p-2"
                        >
                          {["monthly", "quarterly", "yearly"].map((cycle) => (
                            <option key={cycle}>{cycle}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </fieldset>
              ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-theme min-h-11 rounded-lg border border-line px-3"
              onClick={() => {
                try {
                  setScenario({
                    key: scenarioKey,
                    value: spendingForecast(
                      scenarioSubscriptions(subscriptions, changes),
                      airtel,
                      today,
                      months,
                    ),
                  });
                  setError("");
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Scenario could not be calculated.");
                }
              }}
            >
              Preview scenario
            </button>
            <button
              type="button"
              className="btn-theme min-h-11 rounded-lg border border-line px-3"
              onClick={() => {
                setChanges({});
                setScenario(null);
                setError("");
              }}
            >
              Reset scenario
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-red-700">
              {error}
            </p>
          )}
          {scenario && !simulated && (
            <p role="status" className="mt-2">
              Inputs changed. Preview the scenario again.
            </p>
          )}
          {simulated && (
            <section
              aria-label="Forecast scenario comparison"
              className="mt-3 rounded-lg bg-stone-50 p-3"
            >
              <h4 className="font-semibold">Scenario comparison · estimates only</h4>
              {Array.from(
                new Set([
                  ...forecast.totals.map((t) => t.currency),
                  ...simulated.totals.map((t) => t.currency),
                ]),
              ).map((currency) => {
                const original = forecast.totals.find((t) => t.currency === currency)?.amount || 0;
                const proposed = simulated.totals.find((t) => t.currency === currency)?.amount || 0;
                return (
                  <p key={currency} className="mt-2">
                    {currency}: current {money(original, currency)} · scenario{" "}
                    {money(proposed, currency)} · {proposed <= original ? "less" : "more"}{" "}
                    {money(Math.abs(original - proposed), currency)}
                  </p>
                );
              })}
            </section>
          )}
        </details>
        <div className="my-4 flex flex-wrap gap-2">
          {forecast.totals.map((t) => (
            <strong className="rounded-xl bg-red-50 p-3 text-sm text-forest" key={t.currency}>
              {money(t.amount, t.currency)} estimated
            </strong>
          ))}
          {!forecast.totals.length && (
            <p className="text-xs text-muted">No scheduled recurring costs in this period.</p>
          )}
        </div>
        <ul className="divide-y divide-line">
          {forecast.monthRows.map((row) => (
            <li key={row.month} className="py-3 text-xs">
              <strong>{row.month}</strong>
              {row.events.length ? (
                <ul className="mt-2 space-y-2">
                  {row.events.map((e) => (
                    <li key={`${e.id}:${e.date}`} className="flex justify-between gap-3">
                      <span>
                        {e.date} · {e.name}
                      </span>
                      <span>{money(e.amount!, e.currency)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-muted">No recorded recurring bills.</p>
              )}
            </li>
          ))}
        </ul>
        <details className="mt-3 rounded-xl border border-line p-3 text-xs">
          <summary className="cursor-pointer font-semibold">Excluded plans & assumptions</summary>
          <p className="mt-2 text-muted">
            Future Airtel recharges, unknown billing cycles, one-time charges, price changes,
            refunds and usage-based bills are not assumed.
          </p>
          <ul className="mt-2 space-y-1">
            {forecast.excluded.map((s) => (
              <li key={s.id}>
                {s.name} · {s.reason}
              </li>
            ))}
          </ul>
        </details>
      </dialog>
    </>
  );
}
