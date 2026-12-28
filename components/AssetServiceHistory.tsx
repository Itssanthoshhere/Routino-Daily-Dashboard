"use client";
import { useRef, useState } from "react";
import type { AssetRecord, AssetService } from "@/types/assets";
import { RecordDocuments } from "@/components/SubscriptionDocuments";

export function AssetServiceHistory({
  record,
  disabled,
  onChange,
  embedded = false,
}: {
  embedded?: boolean;
  record: AssetRecord;
  disabled: boolean;
  onChange: (record: AssetRecord) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<AssetService | null>(null);
  const [removing, setRemoving] = useState(false);
  const services = record.services || [];
  const money = (amount: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount);
  const open = (service?: AssetService) => {
    const now = new Date();
    setDraft(
      service
        ? { ...service }
        : {
            id: crypto.randomUUID(),
            date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
            title: "",
            provider: "",
            cost: 0,
            notes: "",
          },
    );
    setRemoving(false);
    dialog.current?.showModal();
  };
  return (
    <details
      open={embedded || undefined}
      className={embedded ? "text-xs" : "mt-3 rounded-xl border border-line p-3 text-xs"}
    >
      <summary hidden={embedded} className="cursor-pointer font-semibold">
        Service history · {services.length} ·{" "}
        {money(services.reduce((sum, service) => sum + service.cost, 0))}
      </summary>
      {embedded && (
        <p className="mb-3 text-xs text-muted">
          {services.length} service record{services.length === 1 ? "" : "s"} ·{" "}
          {money(services.reduce((sum, service) => sum + service.cost, 0))} total
        </p>
      )}
      <button
        disabled={disabled || services.length >= 200}
        className="btn-theme mt-3 rounded-lg border border-line px-3 py-2"
        onClick={() => open()}
      >
        Add repair or maintenance
      </button>
      <ul className="mt-3 space-y-3">
        {[...services]
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((service) => (
            <li key={service.id} className="rounded-lg border border-line p-3">
              <div className="flex justify-between gap-3">
                <strong>
                  {service.date} · {service.title}
                </strong>
                <span>{money(service.cost)}</span>
              </div>
              <p className="mt-1 text-muted">{service.provider}</p>
              <p className="mt-1 whitespace-pre-wrap">{service.notes}</p>
              <button
                disabled={disabled}
                className="btn-theme mt-2 rounded border border-line px-2 py-1"
                onClick={() => open(service)}
              >
                Edit / remove
              </button>
              <RecordDocuments
                recordName={service.title}
                documents={service.documents || []}
                disabled={disabled}
                onChange={(documents) =>
                  onChange({
                    ...record,
                    services: services.map((item) =>
                      item.id === service.id ? { ...item, documents } : item,
                    ),
                  })
                }
              />
            </li>
          ))}
      </ul>
      <dialog
        ref={dialog}
        aria-label="Service record"
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-line bg-white p-5 text-ink backdrop:bg-black/40"
      >
        <div className="flex justify-between">
          <h3 className="font-semibold">Repair & maintenance</h3>
          <button
            className="btn-theme rounded-lg px-3 py-1"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
        {draft && (
          <form
            className="mt-4 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (disabled || !draft.title.trim() || !Number.isFinite(draft.cost) || draft.cost < 0)
                return;
              const next = { ...draft, title: draft.title.trim() };
              onChange({
                ...record,
                services: services.some((item) => item.id === next.id)
                  ? services.map((item) => (item.id === next.id ? next : item))
                  : [...services, next],
              });
              dialog.current?.close();
            }}
          >
            <label className="block">
              Work performed
              <input
                required
                maxLength={180}
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                className="mt-1 w-full rounded-lg border border-line p-2"
              />
            </label>
            <label className="block">
              Service date
              <input
                required
                type="date"
                value={draft.date}
                onChange={(event) => setDraft({ ...draft, date: event.target.value })}
                className="mt-1 w-full rounded-lg border border-line p-2"
              />
            </label>
            <label className="block">
              Provider
              <input
                maxLength={180}
                value={draft.provider}
                onChange={(event) => setDraft({ ...draft, provider: event.target.value })}
                className="mt-1 w-full rounded-lg border border-line p-2"
              />
            </label>
            <label className="block">
              Cost (INR)
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={Number.isFinite(draft.cost) ? draft.cost : ""}
                onChange={(event) => setDraft({ ...draft, cost: event.target.valueAsNumber })}
                className="mt-1 w-full rounded-lg border border-line p-2"
              />
            </label>
            <label className="block">
              Notes
              <textarea
                maxLength={5000}
                value={draft.notes}
                onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
                className="mt-1 w-full rounded-lg border border-line p-2"
              />
            </label>
            <button
              disabled={disabled}
              className="btn-theme rounded-lg border border-line px-3 py-2"
            >
              Save service
            </button>
            {services.some((item) => item.id === draft.id) && (
              <button
                disabled={disabled}
                type="button"
                className="ml-3 text-red-700"
                onClick={() => setRemoving(true)}
              >
                Remove
              </button>
            )}
            {removing && (
              <div role="alert">
                <p>
                  Remove this service entry and its receipt references? Private files remain in
                  storage.
                </p>
                <button
                  type="button"
                  disabled={disabled}
                  className="mt-2 text-red-700"
                  onClick={() => {
                    onChange({
                      ...record,
                      services: services.filter((item) => item.id !== draft.id),
                    });
                    dialog.current?.close();
                  }}
                >
                  Confirm removal
                </button>
                <button type="button" className="ml-3" onClick={() => setRemoving(false)}>
                  Cancel
                </button>
              </div>
            )}
          </form>
        )}
      </dialog>
    </details>
  );
}
