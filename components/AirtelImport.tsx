"use client";
import { useState } from "react";
import { FileUp, ChevronDown, ShieldCheck } from "lucide-react";
import type { AirtelRecharge } from "@/types/airtel";
import { previewAirtelImport, type RechargeImportRow } from "@/lib/airtelImport";
export function AirtelImport({
  existing,
  deletedIds,
  disabled,
  onImport,
}: {
  existing: AirtelRecharge[];
  deletedIds: string[];
  disabled: boolean;
  onImport: (records: AirtelRecharge[]) => void;
}) {
  const [number, setNumber] = useState("");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<RechargeImportRow[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const reset = () => {
    setPreview([]);
    setSelected([]);
    setError("");
  };
  const control =
    "mt-1 min-h-11 w-full min-w-0 rounded-xl border border-line bg-white p-2.5 text-sm";
  return (
    <details className="receipt-tool group rounded-2xl border border-line bg-white shadow-sm">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-2xl p-4 transition hover:bg-stone-50 sm:px-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest/5 text-forest">
          <FileUp size={19} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Import Airtel transactions</span>
          <span className="mt-0.5 block text-[11px] text-muted">
            Paste history · Preview · Choose payments
          </span>
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="border-t border-line p-4 sm:p-5">
        <p className="text-xs leading-relaxed text-muted">
          Bring in recharge history from Airtel, CSV or JSON. Review each payment before importing.
        </p>
        <div className="mt-3 rounded-xl bg-stone-50 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
            1 · Prepare your history
          </p>
          <label className="mt-3 block text-xs">
            Your Airtel number
            <input
              type="tel"
              placeholder="Number used for these recharges"
              autoComplete="off"
              className={control}
              value={number}
              onChange={(event) => {
                setNumber(event.target.value);
                reset();
              }}
            />
          </label>
          <label className="mt-3 block text-xs">
            Transaction history
            <textarea
              rows={4}
              placeholder="Paste transaction history or CSV/JSON here…"
              className={control}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                reset();
              }}
            />
          </label>
          <details className="mt-2 text-[11px] text-muted">
            <summary className="min-h-11 cursor-pointer py-3 font-medium">
              Supported fields &amp; formats
            </summary>
            <p className="leading-relaxed">
              CSV/JSON fields: date, number, amount, status, kind, method, time and notes. CSV
              starts with date. Choose main plan or data top-up for each payment in the preview.
            </p>
          </details>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-[10px] text-muted">
            <ShieldCheck size={13} aria-hidden="true" />
            Your current plan is preserved
          </p>
          <button
            disabled={disabled || !text.trim()}
            className="btn-theme min-h-11 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold disabled:opacity-50"
            onClick={() => {
              try {
                const rows = previewAirtelImport(text, number, existing, deletedIds);
                setPreview(rows);
                setSelected(
                  rows.filter((row) => !row.excluded && row.record).map((row) => row.record!.id),
                );
                setError("");
              } catch (error) {
                setError(error instanceof Error ? error.message : "Unable to read transactions");
              }
            }}
          >
            Preview import
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-xs text-red-700">
            {error}
          </p>
        )}
        {!!preview.length && (
          <div className="mt-4 space-y-2 rounded-xl border border-line p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
              2 · Review selected payments
            </p>
            <div className="max-h-72 space-y-2 overflow-auto">
              {preview.map((row, index) => (
                <div key={index} className="flex flex-wrap items-center gap-2 text-xs">
                  <label>
                    <input
                      type="checkbox"
                      disabled={!!row.excluded}
                      checked={!!row.record && selected.includes(row.record.id)}
                      onChange={(event) =>
                        setSelected((previous) =>
                          event.target.checked
                            ? [...previous, row.record!.id]
                            : previous.filter((id) => id !== row.record!.id),
                        )
                      }
                    />{" "}
                    {row.label}
                  </label>
                  {row.excluded ? (
                    <span className="text-muted">{row.excluded}</span>
                  ) : (
                    <select
                      aria-label={`Recharge type for ${row.label}`}
                      className="min-h-11 rounded-lg border border-line bg-white p-2"
                      value={row.record!.kind}
                      onChange={(event) =>
                        setPreview((previous) =>
                          previous.map((item, i) =>
                            i === index
                              ? {
                                  ...item,
                                  record: {
                                    ...item.record!,
                                    kind: event.target.value as AirtelRecharge["kind"],
                                  },
                                }
                              : item,
                          ),
                        )
                      }
                    >
                      <option value="topup">Data top-up</option>
                      <option value="plan">Main plan</option>
                    </select>
                  )}
                </div>
              ))}
            </div>
            <button
              disabled={disabled || !selected.length}
              className="btn-theme-primary min-h-11 rounded-lg bg-forest px-3 py-2 text-xs text-white disabled:opacity-50"
              onClick={() => {
                try {
                  const latest = previewAirtelImport(text, number, existing, deletedIds);
                  const eligible = new Set(
                    latest.filter((row) => !row.excluded).map((row) => row.record?.id),
                  );
                  const records = preview
                    .filter(
                      (row) =>
                        row.record &&
                        selected.includes(row.record.id) &&
                        eligible.has(row.record.id),
                    )
                    .map((row) => row.record!);
                  if (records.length) onImport(records);
                  reset();
                  setText("");
                } catch {
                  setError("Refresh the preview before importing.");
                }
              }}
            >
              Import {selected.length} selected payments
            </button>
          </div>
        )}
      </div>
    </details>
  );
}
