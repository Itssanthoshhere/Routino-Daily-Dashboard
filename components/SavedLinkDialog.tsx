"use client";
import { useEffect, useRef } from "react";
import type { QuickLink } from "@/types/dashboard";
import { SavedLinkForm } from "./SavedLinkForm";
export function SavedLinkDialog({
  links,
  initial,
  onSave,
  onClose,
  onInitialized,
}: {
  links: QuickLink[];
  initial?: import("@/lib/sharedLink").SharedLinkDraft;
  onSave: (link: QuickLink) => void;
  onClose: () => void;
  onInitialized?: (element: HTMLDialogElement) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    if (element) onInitialized?.(element);
    return () => element?.close();
  }, []);
  // Ignore a queued cleanup close event if React has already reopened the dialog.
  return (
    <dialog
      ref={dialog}
      aria-labelledby="saved-link-dialog-title"
      onCancel={onClose}
      onClose={(event) => {
        if (event.currentTarget.isConnected && !event.currentTarget.open) onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-[#fbfcf8] p-5 text-ink shadow-2xl backdrop:bg-black/40"
    >
      <h2 id="saved-link-dialog-title" className="mb-4 text-lg font-bold">
        Save for later
      </h2>
      <SavedLinkForm initial={initial} links={links} onSave={onSave} onCancel={onClose} />
    </dialog>
  );
}
