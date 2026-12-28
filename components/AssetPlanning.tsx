"use client";
import { useState } from "react";
import type { AssetRecord } from "@/types/assets";
import {
  depreciationValue,
  maskedIdentifier,
  purchaseIsoDate,
  validAssetPlanning,
  type Depreciation,
  type AssetIdentifier,
} from "@/lib/assetPlanning";
const action = "btn-theme rounded-lg border border-line px-3 py-2 text-xs disabled:opacity-40";
const input = "mt-1 w-full rounded-lg border border-line bg-white p-2 text-xs";
export function AssetPlanning({
  record,
  onChange,
  disabled,
  cost,
  acquiredDate,
}: {
  record: AssetRecord;
  onChange: (record: AssetRecord) => void;
  disabled: boolean;
  cost: number;
  acquiredDate: string;
}) {
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const [draft, setDraft] = useState<Depreciation>(
    () =>
      record.depreciation || {
        method: "straight-line",
        cost: cost || 0,
        currency: "INR",
        acquiredDate: purchaseIsoDate(acquiredDate) || today(),
        lifeYears: 5,
        residual: 0,
        annualRate: 20,
      },
  );
  const [ids, setIds] = useState<AssetIdentifier[]>(() =>
    structuredClone(record.identifiers || []),
  );
  const [revealed, setRevealed] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const value = record.depreciation ? depreciationValue(record.depreciation, today()) : null;
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line bg-white p-5">
        <h3 className="font-semibold">Depreciation estimate</h3>
        {value !== null && record.depreciation && (
          <p className="mt-2 text-xl font-bold text-forest">
            {new Intl.NumberFormat("en-IN", {
              style: "currency",
              currency: record.depreciation.currency,
            }).format(value)}
          </p>
        )}
        <p className="mt-2 text-xs text-muted">
          Planning estimate based on your inputs, not a market appraisal. Straight-line spreads cost
          minus residual value over useful life. Declining balance applies the selected annual rate,
          with residual value as the floor.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs">
            Method
            <select
              className={input}
              value={draft.method}
              onChange={(e) =>
                setDraft({ ...draft, method: e.target.value as Depreciation["method"] })
              }
            >
              <option value="straight-line">Straight-line</option>
              <option value="declining-balance">Declining balance</option>
            </select>
          </label>
          <label className="text-xs">
            Currency
            <select
              className={input}
              value={draft.currency}
              onChange={(e) =>
                setDraft({ ...draft, currency: e.target.value as Depreciation["currency"] })
              }
            >
              {["INR", "USD", "EUR", "GBP"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            Original cost
            <input
              type="number"
              min="0.01"
              step="0.01"
              className={input}
              value={Number.isFinite(draft.cost) ? draft.cost : ""}
              onChange={(e) => setDraft({ ...draft, cost: e.target.valueAsNumber })}
            />
          </label>
          <label className="text-xs">
            Acquired date
            <input
              type="date"
              className={input}
              value={draft.acquiredDate}
              onInput={(e) => setDraft({ ...draft, acquiredDate: e.currentTarget.value })}
            />
          </label>
          <label className="text-xs">
            Residual value
            <input
              type="number"
              min="0"
              step="0.01"
              className={input}
              value={Number.isFinite(draft.residual) ? draft.residual : ""}
              onChange={(e) => setDraft({ ...draft, residual: e.target.valueAsNumber })}
            />
          </label>
          {draft.method === "straight-line" ? (
            <label className="text-xs">
              Useful life (years)
              <input
                type="number"
                min="1"
                max="50"
                step="0.5"
                className={input}
                value={Number.isFinite(draft.lifeYears) ? draft.lifeYears : ""}
                onChange={(e) => setDraft({ ...draft, lifeYears: e.target.valueAsNumber })}
              />
            </label>
          ) : (
            <label className="text-xs">
              Annual decline (%)
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                className={input}
                value={Number.isFinite(draft.annualRate) ? draft.annualRate : ""}
                onChange={(e) => setDraft({ ...draft, annualRate: e.target.valueAsNumber })}
              />
            </label>
          )}
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled={disabled}
            className={action}
            onClick={() => {
              if (!validAssetPlanning({ depreciation: draft })) {
                setMessage(
                  "Check dates, positive cost, residual not above cost, useful life (1–50), and rate (0–100).",
                );
                return;
              }
              onChange({ ...record, depreciation: draft });
              setMessage("Depreciation method saved.");
            }}
          >
            Save estimate settings
          </button>
          <button
            type="button"
            disabled={disabled || !record.depreciation}
            className={action}
            onClick={() => {
              onChange({ ...record, depreciation: undefined });
              setMessage("Estimate removed. Purchase price is unchanged.");
            }}
          >
            Remove estimate
          </button>
        </div>
      </section>
      <section className="rounded-2xl border border-line bg-white p-5">
        <h3 className="font-semibold">Serial numbers & identifiers</h3>
        <p className="mt-2 text-xs text-muted">
          Masking hides values on screen. Identifiers remain in your private saved record and are
          never included in the shared page URL.
        </p>
        <ul className="mt-3 space-y-2">
          {(record.identifiers || []).map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-stone-50 p-3 text-xs"
            >
              <span>
                <strong>{item.label}</strong> ·{" "}
                <span className="font-mono">
                  {item.masked && !revealed.includes(item.id)
                    ? maskedIdentifier(item.value)
                    : item.value}
                </span>
              </span>
              {item.masked && (
                <button
                  type="button"
                  className={action}
                  onClick={() =>
                    setRevealed(
                      revealed.includes(item.id)
                        ? revealed.filter((id) => id !== item.id)
                        : [...revealed, item.id],
                    )
                  }
                >
                  {revealed.includes(item.id) ? "Hide" : "Reveal"}
                </button>
              )}
            </li>
          ))}
        </ul>
        <details className="mt-3 rounded-xl border border-line p-3 text-xs">
          <summary className="cursor-pointer font-semibold">Edit identifiers</summary>
          {ids.map((item, index) => (
            <div key={item.id} className="mt-3 space-y-2">
              <label className="block">
                Label
                <input
                  maxLength={80}
                  className={input}
                  value={item.label}
                  onChange={(e) =>
                    setIds(ids.map((v, i) => (i === index ? { ...v, label: e.target.value } : v)))
                  }
                />
              </label>
              <label className="block">
                Identifier
                <input
                  type={item.masked ? "password" : "text"}
                  maxLength={200}
                  className={input}
                  value={item.value}
                  onChange={(e) =>
                    setIds(ids.map((v, i) => (i === index ? { ...v, value: e.target.value } : v)))
                  }
                />
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={item.masked}
                  onChange={(e) =>
                    setIds(
                      ids.map((v, i) => (i === index ? { ...v, masked: e.target.checked } : v)),
                    )
                  }
                />
                Mask by default
              </label>
              <button
                type="button"
                className={action}
                onClick={() => setIds(ids.filter((v) => v.id !== item.id))}
              >
                Remove from draft
              </button>
            </div>
          ))}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={disabled || ids.length >= 20}
              className={action}
              onClick={() =>
                setIds([
                  ...ids,
                  { id: crypto.randomUUID(), label: "Serial number", value: "", masked: true },
                ])
              }
            >
              Add identifier
            </button>
            <button
              type="button"
              disabled={disabled}
              className={action}
              onClick={() => {
                if (!validAssetPlanning({ identifiers: ids })) {
                  setMessage("Each identifier needs a label and a value.");
                  return;
                }
                onChange({ ...record, identifiers: ids });
                setRevealed([]);
                setMessage("Identifiers saved.");
              }}
            >
              Save identifiers
            </button>
          </div>
        </details>
      </section>
      <p role="status" className="text-xs text-muted">
        {message}
      </p>
    </div>
  );
}
