"use client";
import { useEffect, useRef, useState } from "react";
import { workspaceScrollBehavior } from "@/lib/workspacePreferences";
import { Pencil, Trash2, Layers } from "lucide-react";
import { SubscriptionPanelHeading } from "./SubscriptionPanelHeading";
import type { Subscription } from "@/types/subscriptions";
import {
  duplicateServicePairs,
  expiryCountdown,
  validSubscriptionFollowUp,
  type CancellationEntry,
  type SubscriptionExpiry,
} from "@/lib/subscriptionFollowUp";
const input = "mt-1 w-full rounded-lg border border-line bg-white p-2 text-xs";
const button = "btn-theme rounded-lg border border-line px-3 py-2 text-xs";
export function DuplicateServiceReview({ subscriptions }: { subscriptions: Subscription[] }) {
  const pairs = duplicateServicePairs(subscriptions);
  return (
    <details className="subscription-tool group rounded-2xl border border-line bg-white shadow-sm">
      <SubscriptionPanelHeading
        icon={<Layers size={19} />}
        title="Possible service overlap"
        subtitle="Suggestions to review · No automatic changes"
        count={pairs.length}
        disclosure
      />
      <div className="border-t border-line p-4 sm:px-5">
        <p className="text-[11px] leading-relaxed text-muted">
          Active plans with matching names or categories. These are suggestions for review; nothing
          is cancelled or merged.
        </p>
        <ul className="mt-3 grid max-h-80 gap-2 overflow-y-auto overscroll-contain sm:grid-cols-2">
          {pairs.map((pair) => (
            <li
              className="min-w-0 rounded-xl border border-line p-3 text-xs"
              key={JSON.stringify([pair.first.id, pair.second.id])}
            >
              <strong className="break-words">
                {pair.first.name} + {pair.second.name}
              </strong>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                {pair.reason}
                {pair.first.cycle === "bundled" || pair.second.cycle === "bundled"
                  ? " · Includes bundled access; check before paying separately."
                  : ""}
              </p>
            </li>
          ))}
        </ul>
        {!pairs.length && (
          <p className="mt-3 rounded-xl bg-stone-50 p-3 text-xs text-muted">
            No matching active services or categories.
          </p>
        )}
      </div>
    </details>
  );
}
export function SubscriptionFollowUp({
  focusExpiryId,
  subscription: s,
  disabled,
  onChange,
  today,
}: {
  focusExpiryId?: string;
  subscription: Subscription;
  disabled: boolean;
  onChange: (next: Subscription) => void;
  today: string;
}) {
  const container = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!focusExpiryId) return;
    if (container.current) container.current.open = true;
    requestAnimationFrame(() =>
      Array.from(container.current?.querySelectorAll<HTMLElement>("[data-expiry-id]") || [])
        .find((node) => node.dataset.expiryId === focusExpiryId)
        ?.scrollIntoView({ block: "center", behavior: workspaceScrollBehavior() }),
    );
  }, [focusExpiryId, s.id]);
  const [entry, setEntry] = useState<CancellationEntry | null>(null);
  const [expiry, setExpiry] = useState<SubscriptionExpiry | null>(null);
  const [error, setError] = useState("");
  const [remove, setRemove] = useState<{ kind: "entry" | "expiry"; id: string } | null>(null);
  const entries = s.cancellationFollowUp || [],
    expiries = s.expiryRecords || [];
  const saveEntry = () => {
    if (!entry) return;
    const rows = entries.some((e) => e.id === entry.id)
      ? entries.map((e) => (e.id === entry.id ? entry : e))
      : [...entries, entry];
    if (!validSubscriptionFollowUp({ cancellationFollowUp: rows })) {
      setError("Enter a valid date and non-negative amount for charges or refunds.");
      return;
    }
    onChange({ ...s, cancellationFollowUp: rows });
    setEntry(null);
    setError("");
  };
  const saveExpiry = () => {
    if (!expiry) return;
    const rows = expiries.some((e) => e.id === expiry.id)
      ? expiries.map((e) => (e.id === expiry.id ? expiry : e))
      : [...expiries, expiry];
    if (!validSubscriptionFollowUp({ expiryRecords: rows })) {
      setError("Enter a name and valid expiry date.");
      return;
    }
    onChange({ ...s, expiryRecords: rows });
    setExpiry(null);
    setError("");
  };
  return (
    <details ref={container} className="mt-3 rounded-xl border border-line p-3">
      <summary className="cursor-pointer text-xs font-semibold">
        Cancellation follow-up & domain/licence expiry · {entries.length + expiries.length}
      </summary>
      <div className="mt-3 space-y-4">
        <section>
          <h4 className="text-sm font-semibold">Cancellation follow-up</h4>
          <p className="mt-1 text-xs text-muted">
            Log provider requests, confirmations, final charges and refunds. These records do not
            cancel a plan, change its status, or alter payment totals. Use invoices and payment
            reconciliation for expense accounting.
          </p>
          <ul className="mt-2 divide-y divide-line">
            {[...entries]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-3 py-2 text-xs">
                  <div className="min-w-0">
                    <strong>
                      {e.date} · {e.kind.replace("-", " ")}
                    </strong>
                    {e.amount !== undefined && (
                      <p>
                        {new Intl.NumberFormat("en-IN", {
                          style: "currency",
                          currency: e.currency,
                        }).format(e.amount)}
                      </p>
                    )}
                    <p className="break-words text-muted">{e.reference}</p>
                    <p className="whitespace-pre-wrap break-words">{e.notes}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      disabled={disabled}
                      aria-label={`Edit ${e.kind} on ${e.date}`}
                      className={button}
                      onClick={() => {
                        setEntry({ ...e });
                        setError("");
                      }}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      aria-label={`Remove ${e.kind} on ${e.date}`}
                      className={button}
                      onClick={() => setRemove({ kind: "entry", id: e.id })}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              ))}
          </ul>
          {!entry && (
            <button
              type="button"
              disabled={disabled || entries.length >= 200}
              className={button + " mt-2"}
              onClick={() => {
                setError("");
                setEntry({
                  id: crypto.randomUUID(),
                  kind: "request",
                  date: today,
                  reference: "",
                  notes: "",
                  currency: s.currency,
                });
              }}
            >
              Add follow-up
            </button>
          )}
          {entry && (
            <div className="mt-3 space-y-2 rounded-xl bg-stone-50 p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="text-xs">
                  Type
                  <select
                    className={input}
                    value={entry.kind}
                    onChange={(e) => {
                      const kind = e.target.value as CancellationEntry["kind"];
                      setEntry({
                        ...entry,
                        kind,
                        amount: ["refund", "final-charge"].includes(kind)
                          ? (entry.amount ?? 0)
                          : undefined,
                      });
                    }}
                  >
                    {["request", "confirmation", "final-charge", "refund"].map((kind) => (
                      <option key={kind} value={kind}>
                        {kind.replace("-", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs">
                  Date
                  <input
                    type="date"
                    className={input}
                    value={entry.date}
                    onChange={(e) => setEntry({ ...entry, date: e.target.value })}
                  />
                </label>
                {["refund", "final-charge"].includes(entry.kind) && (
                  <>
                    <label className="text-xs">
                      Amount
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className={input}
                        value={Number.isFinite(entry.amount) ? entry.amount : ""}
                        onChange={(e) => setEntry({ ...entry, amount: e.target.valueAsNumber })}
                      />
                    </label>
                    <label className="text-xs">
                      Currency
                      <select
                        className={input}
                        value={entry.currency}
                        onChange={(e) =>
                          setEntry({
                            ...entry,
                            currency: e.target.value as Subscription["currency"],
                          })
                        }
                      >
                        {["INR", "USD", "EUR", "GBP"].map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
              </div>
              <label className="block text-xs">
                Confirmation / request reference
                <input
                  maxLength={200}
                  className={input}
                  value={entry.reference}
                  onChange={(e) => setEntry({ ...entry, reference: e.target.value })}
                />
              </label>
              <label className="block text-xs">
                Notes
                <textarea
                  maxLength={2000}
                  className={input}
                  value={entry.notes}
                  onChange={(e) => setEntry({ ...entry, notes: e.target.value })}
                />
              </label>
              <div className="flex gap-2">
                <button type="button" disabled={disabled} className={button} onClick={saveEntry}>
                  Save follow-up
                </button>
                <button
                  type="button"
                  className={button}
                  onClick={() => {
                    setEntry(null);
                    setError("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
        <section>
          <h4 className="text-sm font-semibold">Domains, certificates & licences</h4>
          <p className="mt-1 text-xs text-muted">
            Track expiry against this plan. Store licence references rather than secret keys. Dates
            are saved records, not automatic renewals.
          </p>
          <ul className="mt-2 divide-y divide-line">
            {[...expiries]
              .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
              .map((e) => (
                <li
                  data-expiry-id={e.id}
                  key={e.id}
                  className="flex items-start justify-between gap-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <strong className="break-words">
                      {e.name} · {e.kind}
                    </strong>
                    <p className="mt-1 font-medium text-forest">
                      {e.expiryDate} · {expiryCountdown(e.expiryDate, today)}
                    </p>
                    <p className="break-words text-muted">{e.provider}</p>
                    <p className="whitespace-pre-wrap break-words">{e.notes}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      disabled={disabled}
                      aria-label={`Edit expiry for ${e.name}`}
                      className={button}
                      onClick={() => {
                        setExpiry({ ...e });
                        setError("");
                      }}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      aria-label={`Remove expiry for ${e.name}`}
                      className={button}
                      onClick={() => setRemove({ kind: "expiry", id: e.id })}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              ))}
          </ul>
          {!expiry && (
            <button
              type="button"
              disabled={disabled || expiries.length >= 100}
              className={button + " mt-2"}
              onClick={() => {
                setError("");
                setExpiry({
                  id: crypto.randomUUID(),
                  kind: "domain",
                  name: "",
                  expiryDate: today,
                  provider: "",
                  notes: "",
                });
              }}
            >
              Add domain / licence
            </button>
          )}
          {expiry && (
            <div className="mt-3 space-y-2 rounded-xl bg-stone-50 p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="text-xs">
                  Type
                  <select
                    className={input}
                    value={expiry.kind}
                    onChange={(e) =>
                      setExpiry({ ...expiry, kind: e.target.value as SubscriptionExpiry["kind"] })
                    }
                  >
                    {["domain", "certificate", "licence"].map((kind) => (
                      <option key={kind}>{kind}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs">
                  Expiry date
                  <input
                    type="date"
                    className={input}
                    value={expiry.expiryDate}
                    onChange={(e) => setExpiry({ ...expiry, expiryDate: e.target.value })}
                  />
                </label>
                <label className="text-xs">
                  Name / reference
                  <input
                    maxLength={200}
                    className={input}
                    value={expiry.name}
                    onChange={(e) => setExpiry({ ...expiry, name: e.target.value })}
                  />
                </label>
                <label className="text-xs">
                  Provider
                  <input
                    maxLength={200}
                    className={input}
                    value={expiry.provider}
                    onChange={(e) => setExpiry({ ...expiry, provider: e.target.value })}
                  />
                </label>
              </div>
              <label className="block text-xs">
                Notes
                <textarea
                  maxLength={2000}
                  className={input}
                  value={expiry.notes}
                  onChange={(e) => setExpiry({ ...expiry, notes: e.target.value })}
                />
              </label>
              <div className="flex gap-2">
                <button type="button" disabled={disabled} className={button} onClick={saveExpiry}>
                  Save expiry
                </button>
                <button
                  type="button"
                  className={button}
                  onClick={() => {
                    setExpiry(null);
                    setError("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
        {error && (
          <p role="alert" className="text-xs text-red-700">
            {error}
          </p>
        )}
        {remove && (
          <div
            role="alertdialog"
            aria-modal="false"
            aria-label="Confirm removal"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs"
          >
            <p>
              Remove this {remove.kind === "entry" ? "follow-up" : "expiry"} record? The
              subscription and its payments stay saved.
            </p>
            <div className="mt-2 flex gap-2">
              <button
                autoFocus
                type="button"
                disabled={disabled}
                className={button}
                onClick={() => {
                  if (remove.kind === "entry") {
                    onChange({
                      ...s,
                      cancellationFollowUp: entries.filter((e) => e.id !== remove.id),
                    });
                    if (entry?.id === remove.id) setEntry(null);
                  } else {
                    onChange({ ...s, expiryRecords: expiries.filter((e) => e.id !== remove.id) });
                    if (expiry?.id === remove.id) setExpiry(null);
                  }
                  setRemove(null);
                }}
              >
                Remove record
              </button>
              <button type="button" className={button} onClick={() => setRemove(null)}>
                Keep record
              </button>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
