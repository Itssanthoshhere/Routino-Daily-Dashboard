"use client";
import { DocumentExpiry } from "@/components/DocumentExpiry";
import { Upload, Link2, FileText, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DocumentActions } from "@/components/DocumentActions";
import type { Subscription } from "@/types/subscriptions";
import type { SavedDocument } from "@/types/documents";

export function SubscriptionDocuments({
  subscription,
  onChange,
  disabled,
}: {
  subscription: Subscription;
  onChange: (subscription: Subscription) => void;
  disabled: boolean;
}) {
  return (
    <RecordDocuments
      recordName={subscription.name}
      documents={subscription.documents || []}
      onChange={(documents) => onChange({ ...subscription, documents })}
      disabled={disabled}
    />
  );
}

export function RecordDocuments({
  recordName,
  documents,
  onChange,
  disabled,
  label = "Bills, invoices & documents",
  saveHint,
  onBusyChange,
  uploadLabel = "Upload bill or document",
  embedded = false,
}: {
  embedded?: boolean;
  onBusyChange?: (busy: boolean) => void;
  label?: string;
  saveHint?: string;
  uploadLabel?: string;
  recordName: string;
  documents: SavedDocument[];
  onChange: (documents: SavedDocument[]) => void;
  disabled: boolean;
}) {
  const mounted = useRef(true);
  const latest = useRef({ documents, onChange, onBusyChange });
  useEffect(() => {
    latest.current = { documents, onChange, onBusyChange };
  }, [documents, onChange, onBusyChange]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      latest.current.onBusyChange?.(false);
    };
  }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const upload: React.ChangeEventHandler<HTMLInputElement> = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setError("Maximum file size is 3 MB.");
      return;
    }
    setBusy(true);
    latest.current.onBusyChange?.(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/subscription-documents", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Upload failed");
      if (mounted.current) latest.current.onChange([...latest.current.documents, result.document]);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Upload failed");
    } finally {
      if (mounted.current) {
        setBusy(false);
        latest.current.onBusyChange?.(false);
      }
    }
  };
  const saveLink = () => {
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
      onChange([
        ...documents,
        {
          id: crypto.randomUUID(),
          name: name.trim(),
          url: parsed.href,
          uploadedAt: new Date().toISOString(),
        },
      ]);
      setName("");
      setUrl("");
      setError("");
    } catch {
      setError("Enter a valid HTTP or HTTPS link.");
    }
  };
  const unavailable = disabled || busy || documents.length >= 50;
  if (embedded)
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold">
              Files & receipts <span className="ml-1 text-muted">{documents.length}</span>
            </h4>
            <p className="mt-1 text-xs text-muted">Invoices, bills, and supporting documents.</p>
          </div>
          <label
            className={`btn-theme inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold focus-within:ring-2 focus-within:ring-forest ${unavailable ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
          >
            <Upload size={14} />
            {busy ? "Uploading…" : "Upload file"}
            <input
              aria-label={uploadLabel}
              className="sr-only"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.docx,.txt"
              disabled={unavailable}
              onChange={upload}
            />
          </label>
        </div>
        {documents.length ? (
          <ul className="space-y-2">
            {documents.map((doc) => (
              <li key={doc.id} className="rounded-xl border border-line bg-[#fafbf8] p-3">
                <DocumentActions
                  document={doc}
                  disabled={disabled || busy}
                  onChange={(name) =>
                    onChange(
                      documents.map((item) => (item.id === doc.id ? { ...item, name } : item)),
                    )
                  }
                  onRemove={() => onChange(documents.filter((item) => item.id !== doc.id))}
                />
                <DocumentExpiry
                  document={doc}
                  disabled={disabled || busy}
                  onChange={(expiryDate) =>
                    onChange(
                      documents.map((item) =>
                        item.id === doc.id ? { ...item, expiryDate } : item,
                      ),
                    )
                  }
                />
                <p className="mt-2 text-[11px] text-muted">
                  {doc.pathname
                    ? `${Math.ceil((doc.size || 0) / 1024)} KB · Private file`
                    : "External link"}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-xl border border-dashed border-line px-4 py-6 text-center">
            <FileText size={23} className="mx-auto mb-2 text-muted" />
            <p className="text-sm font-medium">No documents yet</p>
            <p className="mt-1 text-xs text-muted">Upload your invoice or attach a saved link.</p>
          </div>
        )}
        <details className="rounded-xl border border-line px-3 py-2.5 text-xs">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-muted">
            <Link2 size={14} />
            Attach a link
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label>
              Document name
              <input
                aria-label={`Document name for ${recordName}`}
                placeholder="e.g. Purchase invoice"
                className="mt-1 w-full rounded-lg border border-line bg-white p-2"
                maxLength={180}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              URL
              <input
                aria-label={`Document URL for ${recordName}`}
                type="url"
                placeholder="https://…"
                className="mt-1 w-full rounded-lg border border-line bg-white p-2"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </label>
          </div>
          <button
            type="button"
            disabled={unavailable || !name.trim() || !url.trim()}
            className="btn-theme mt-3 rounded-lg border border-line px-3 py-2 font-semibold disabled:opacity-40"
            onClick={saveLink}
          >
            Save link
          </button>
        </details>
        {error && (
          <p role="alert" className="text-xs text-red-700">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck size={12} />
            Private uploads · Saved with this asset
          </span>
          <span>PDF, PNG, JPG, DOCX, TXT · up to 3 MB</span>
        </div>
      </div>
    );
  return (
    <details
      open={embedded || undefined}
      className={embedded ? "text-xs" : "mt-3 max-w-xl rounded-xl border border-line p-3 text-xs"}
    >
      <summary hidden={embedded} className="cursor-pointer font-semibold">
        {label} · {documents.length}
      </summary>
      <p className="mt-2 text-muted">
        Upload PDF, PNG, JPG, DOCX, or TXT up to 3 MB. Private uploads require sign-in and an online
        connection. Uploaded files do not expire from inactivity. They remain stored until
        explicitly deleted, while this storage service is maintained. External links depend on their
        source.
      </p>
      <ul className="mt-2 space-y-2">
        {documents.map((doc) => (
          <li key={doc.id}>
            <DocumentActions
              document={doc}
              disabled={disabled || busy}
              onChange={(name) =>
                onChange(documents.map((item) => (item.id === doc.id ? { ...item, name } : item)))
              }
              onRemove={() => onChange(documents.filter((item) => item.id !== doc.id))}
            />
            <DocumentExpiry
              document={doc}
              disabled={disabled || busy}
              onChange={(expiryDate) =>
                onChange(
                  documents.map((item) => (item.id === doc.id ? { ...item, expiryDate } : item)),
                )
              }
            />
            <span className="ml-2 text-muted">
              {doc.pathname
                ? `${Math.ceil((doc.size || 0) / 1024)} KB · private download`
                : "External document link"}
            </span>
          </li>
        ))}
      </ul>
      <label className="mt-3 block">
        {busy ? "Uploading…" : uploadLabel}
        <input
          className="mt-1 block w-full"
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.docx,.txt"
          disabled={disabled || busy || documents.length >= 50}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            if (file.size > 3 * 1024 * 1024) {
              setError("Maximum file size is 3 MB.");
              return;
            }
            setBusy(true);
            latest.current.onBusyChange?.(true);
            setError("");
            try {
              const form = new FormData();
              form.append("file", file);
              const response = await fetch("/api/subscription-documents", {
                method: "POST",
                body: form,
              });
              const result = await response.json();
              if (!response.ok) throw new Error(result.error || "Upload failed");
              if (mounted.current)
                latest.current.onChange([...latest.current.documents, result.document]);
            } catch (error) {
              setError(error instanceof Error ? error.message : "Upload failed");
            } finally {
              if (mounted.current) {
                setBusy(false);
                latest.current.onBusyChange?.(false);
              }
            }
          }}
        />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          aria-label={`Document name for ${recordName}`}
          placeholder="Invoice or cancellation confirmation"
          className="min-w-0 flex-1 rounded border border-line p-2"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          aria-label={`Document URL for ${recordName}`}
          type="url"
          placeholder="https://…"
          className="min-w-0 flex-1 rounded border border-line p-2"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button
          type="button"
          disabled={disabled || busy || documents.length >= 50 || !name.trim() || !url.trim()}
          className="btn-theme rounded border border-line px-2 py-1"
          onClick={() => {
            try {
              const parsed = new URL(url);
              if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
              onChange([
                ...documents,
                {
                  id: crypto.randomUUID(),
                  name: name.trim(),
                  url: parsed.href,
                  uploadedAt: new Date().toISOString(),
                },
              ]);
              setName("");
              setUrl("");
              setError("");
            } catch {
              setError("Enter a valid HTTP or HTTPS link.");
            }
          }}
        >
          Save link
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-red-700">
          {error}
        </p>
      )}
      <p className="mt-2 text-muted">
        {saveHint ||
          "Files upload to private storage; their references save with this record. Check tracker sync status to confirm the record is saved across devices. Workspace snapshots contain references. Encrypted external backups also copy uploaded file contents when run successfully; external links are not copied."}
      </p>
    </details>
  );
}
