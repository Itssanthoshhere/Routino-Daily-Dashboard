"use client";
import { useEffect, useRef } from "react";
import type { LibraryDocument } from "@/lib/documentLibrary";
import { InvoicePreview } from "@/components/InvoicePreview";
export function SearchDocumentPreview({
  document: row,
  onClose,
}: {
  document: LibraryDocument | null;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (row) dialog.current?.showModal();
    else dialog.current?.close();
  }, [row]);
  const href = row?.document.pathname
    ? `/api/subscription-documents?path=${encodeURIComponent(row.document.pathname)}&name=${encodeURIComponent(row.document.name)}`
    : null;
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label="Search document preview"
      className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-3xl overflow-auto rounded-2xl border border-line bg-white p-4 backdrop:bg-black/40"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="break-words font-semibold">{row?.document.name}</h3>
        <button
          type="button"
          autoFocus
          onClick={() => dialog.current?.close()}
          className="btn-theme min-h-11 rounded-lg border border-line px-3 text-xs"
        >
          Close document
        </button>
      </div>
      <p className="my-3 break-words text-xs text-muted">
        {row?.owner} · {row?.context}
      </p>
      {href && row ? (
        <>
          <a
            className="btn-theme inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-xs"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open original document
          </a>
          {["application/pdf", "image/png", "image/jpeg"].includes(
            row.document.contentType || "",
          ) && (
            <InvoicePreview
              url={`${href}&preview=1`}
              name={row.document.name}
              contentType={row.document.contentType}
            />
          )}
        </>
      ) : (
        <p className="text-xs text-muted">
          Preview is unavailable for this legacy reference. Open its original record in the document
          library.
        </p>
      )}
    </dialog>
  );
}
