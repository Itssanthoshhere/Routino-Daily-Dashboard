"use client";
import { useRef, useState } from "react";
import { Eye, Pencil, Trash2, X, Download } from "lucide-react";
import { InvoicePreview } from "@/components/InvoicePreview";
import type { SavedDocument } from "@/types/documents";

export function DocumentActions({
  document: doc,
  disabled,
  onChange,
  onRemove,
}: {
  document: SavedDocument;
  disabled: boolean;
  onChange: (name: string) => void;
  onRemove: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  const [mode, setMode] = useState<"preview" | "rename" | "remove">("preview");
  const [name, setName] = useState(doc.name);
  const href = doc.pathname
    ? `/api/subscription-documents?path=${encodeURIComponent(doc.pathname)}&name=${encodeURIComponent(doc.name)}`
    : doc.url;
  const previewable =
    !!doc.pathname &&
    ["application/pdf", "image/png", "image/jpeg"].includes(doc.contentType || "");
  const open = (next: typeof mode) => {
    setMode(next);
    setName(doc.name);
    setOpened(true);
    dialog.current?.showModal();
  };
  const actionClass =
    "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[11px] font-semibold text-muted transition hover:border-forest/25 hover:bg-[#fdf2f2] hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <a
          className="min-w-0 break-words font-semibold text-forest hover:underline"
          href={href}
          target="_blank"
          rel="noreferrer"
        >
          {doc.name}
        </a>
        <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-[#f5f6f2] p-1">
          {previewable && (
            <button type="button" className={actionClass} onClick={() => open("preview")}>
              <Eye size={13} aria-hidden="true" />
              Preview
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            className={actionClass}
            onClick={() => open("rename")}
          >
            <Pencil size={13} aria-hidden="true" />
            Rename
          </button>
          <button
            type="button"
            disabled={disabled}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label={`Remove ${doc.name}`}
            title="Remove attachment"
            onClick={() => open("remove")}
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
      <dialog
        ref={dialog}
        onClose={() => setOpened(false)}
        aria-label={`${mode} document`}
        className="m-auto max-h-[90vh] overflow-auto w-[calc(100%-2rem)] max-w-3xl rounded-2xl border border-line bg-white p-5 text-ink backdrop:bg-black/40"
      >
        <div className="flex items-center justify-between gap-4">
          <h3 className="min-w-0 break-words text-sm font-semibold">
            {mode === "preview"
              ? doc.name
              : mode === "rename"
                ? "Rename document"
                : "Remove attachment?"}
          </h3>
          <button
            type="button"
            aria-label="Close document dialog"
            title="Close"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-[#fdf2f2] hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"
            onClick={() => dialog.current?.close()}
          >
            <X size={17} />
          </button>
        </div>
        {mode === "preview" ? (
          <>
            {opened && (
              <InvoicePreview
                url={`${href}&preview=1`}
                name={doc.name}
                contentType={doc.contentType}
              />
            )}
            <a
              className="btn-theme mt-3 inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold"
              href={href}
            >
              <Download size={14} />
              Download original
            </a>
          </>
        ) : mode === "rename" ? (
          <form
            className="mt-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!name.trim() || disabled) return;
              onChange(name.trim());
              dialog.current?.close();
            }}
          >
            <label className="block">
              Document name
              <input
                required
                maxLength={180}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-2 w-full rounded-lg border border-line p-2"
              />
            </label>
            <button
              disabled={disabled}
              className="btn-theme mt-3 rounded-lg border border-line px-3 py-2"
            >
              Save name
            </button>
          </form>
        ) : (
          <>
            <p className="mt-4">
              Remove this reference from the record? The private file stays in storage and older
              workspace backups retain its reference.
            </p>
            <button
              disabled={disabled}
              className="btn-theme mt-4 rounded-lg border border-line px-3 py-2 text-red-700"
              onClick={() => {
                onRemove();
                dialog.current?.close();
              }}
            >
              Remove reference
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
