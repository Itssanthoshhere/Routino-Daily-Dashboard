"use client";
import { useEffect, useRef, useState } from "react";
import type { UnifiedReminder } from "@/lib/unifiedReminders";
import { workspaceScrollBehavior } from "@/lib/workspacePreferences";
import type { TrackerPurchase } from "@/types/trackers";
import type { AssetRecord } from "@/types/assets";
import type { SavedDocument } from "@/types/documents";
import { RelatedNotes } from "@/components/NoteConnections";
import { RecordDocuments } from "@/components/SubscriptionDocuments";
import { AssetWarranty } from "@/components/AssetWarranty";
import { AssetServiceHistory } from "@/components/AssetServiceHistory";
import { AssetCare } from "@/components/AssetCare";
import { AssetPlanning } from "@/components/AssetPlanning";
export function AssetDetail({
  focus,
  asset,
  referenceId,
  record,
  documents,
  disabled,
  onChange,
  onDocumentsChange,
  onReminder,
  onBack,
}: {
  focus?: UnifiedReminder | null;
  asset: TrackerPurchase;
  referenceId: string;
  record: AssetRecord;
  documents: SavedDocument[];
  disabled: boolean;
  onChange: (record: AssetRecord) => void;
  onDocumentsChange: (documents: SavedDocument[]) => void;
  onReminder?: (date: string) => void;
  onBack: () => void;
}) {
  const content = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!focus) return;
    requestAnimationFrame(() => {
      const element = focus.maintenanceId
        ? Array.from(
            content.current?.querySelectorAll<HTMLElement>("[data-maintenance-id]") || [],
          ).find((node) => node.dataset.maintenanceId === focus.maintenanceId)
        : content.current?.querySelector<HTMLElement>("[data-asset-warranty]");
      const details = element?.closest("details");
      if (details) details.open = true;
      element?.scrollIntoView({ block: "center", behavior: workspaceScrollBehavior() });
    });
  }, [focus]);
  return (
    <div ref={content} className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <button
            type="button"
            className="btn-theme mb-3 rounded-lg border border-line px-3 py-2 text-xs"
            onClick={onBack}
          >
            ← All assets
          </button>
          <h2 className="text-2xl font-semibold">{asset.product}</h2>
          <p className="mt-1 text-sm text-muted">
            {asset.brand} · {asset.model}
          </p>
        </div>
        <button
          type="button"
          className="btn-theme rounded-lg border border-line px-3 py-2 text-xs"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(window.location.href);
              setMessage(
                "Private asset link copied. The same workspace account must sign in to view it.",
              );
            } catch {
              setMessage("Copy the page address from your browser.");
            }
          }}
        >
          Copy private page link
        </button>
      </div>
      <p role="status" className="text-xs text-muted">
        {message}
      </p>
      <section className="grid gap-3 rounded-2xl border border-line bg-white p-5 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs text-muted">Purchase price</p>
          <strong>{asset.priceFormatted}</strong>
        </div>
        <div>
          <p className="text-xs text-muted">Purchased</p>
          <strong>{asset.orderDate || "Not recorded"}</strong>
        </div>
        <div>
          <p className="text-xs text-muted">Seller</p>
          <strong>{asset.seller || "Not recorded"}</strong>
        </div>
      </section>
      <RelatedNotes kind="asset" id={referenceId} />
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <section className="rounded-2xl border border-line bg-white p-5">
            <RecordDocuments
              embedded
              recordName={asset.product}
              documents={documents}
              disabled={disabled}
              onChange={onDocumentsChange}
            />
          </section>
          <section className="rounded-2xl border border-line bg-white p-5">
            <h3 data-asset-warranty="true" className="mb-3 font-semibold">
              Warranty
            </h3>
            <AssetWarranty
              embedded
              record={record}
              disabled={disabled}
              onChange={onChange}
              onReminder={onReminder}
            />
            <AssetServiceHistory record={record} disabled={disabled} onChange={onChange} />
            <AssetCare
              assetName={asset.product}
              receipts={documents.length}
              record={record}
              disabled={disabled}
              onChange={onChange}
            />
          </section>
        </div>
        <AssetPlanning
          key={referenceId}
          record={record}
          disabled={disabled}
          cost={asset.price}
          acquiredDate={asset.orderDate}
          onChange={onChange}
        />
      </div>
    </div>
  );
}
