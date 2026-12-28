"use client";
import { isSavedLinkRecord } from "@/lib/noteOrganization";
import { useRef, useState } from "react";
import type { QuickLink } from "@/types/dashboard";
import {
  previewSavedLinkImport,
  savedLinkPlatform,
  savedLinkUrl,
  duplicateSavedLink,
} from "@/lib/savedLinks";
export function SavedLinkImport({
  links,
  onImport,
}: {
  links: QuickLink[];
  onImport: (links: QuickLink[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(false);
  const [excluded, setExcluded] = useState<number[]>([]);
  const [message, setMessage] = useState("");
  const rows = previewSavedLinkImport(text, links.filter(isSavedLinkRecord));
  const selected = rows.filter(
    (row, index) => row.valid && !row.duplicate && !excluded.includes(index),
  );
  return (
    <>
      <button
        type="button"
        className="btn-theme min-h-11 rounded-lg border border-line px-3 py-2 text-[11px]"
        onClick={() => {
          setText("");
          setPreview(false);
          setExcluded([]);
          setMessage("");
          dialog.current?.showModal();
        }}
      >
        Import links
      </button>
      <dialog
        ref={dialog}
        aria-label="Import saved links"
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-white p-5 text-ink backdrop:bg-black/40"
      >
        <h3 className="font-semibold">Import saved links</h3>
        <p className="mt-2 text-xs text-muted">
          Paste links or copied messages. Review up to 100 HTTP/HTTPS links at a time. No content is
          fetched and nothing is saved until you confirm.
        </p>
        <label className="mt-4 block text-xs">
          Pasted links
          <textarea
            maxLength={30000}
            rows={5}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPreview(false);
              setExcluded([]);
              setMessage("");
            }}
            className="mt-1 w-full rounded-xl border border-line p-3 text-base sm:text-sm"
            placeholder="Paste links here…"
          />
        </label>
        {!preview ? (
          <button
            type="button"
            className="mt-3 min-h-11 rounded-xl border border-line px-3 text-xs"
            disabled={!text.trim()}
            onClick={() => setPreview(true)}
          >
            Preview import
          </button>
        ) : (
          <>
            <p className="mt-3 text-xs text-muted">
              {selected.length} ready to save · {rows.filter((row) => row.duplicate).length}{" "}
              duplicates skipped. Only the first 100 detected URLs are shown.
            </p>
            {!rows.length && (
              <p role="status" className="mt-3 text-xs text-amber-800">
                No complete HTTP or HTTPS links found.
              </p>
            )}
            <ul className="mt-3 max-h-64 overflow-y-auto">
              {rows.map((row, index) => (
                <li key={index} className="border-t border-line py-2">
                  <label className="flex min-h-11 items-start gap-2 text-xs">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 shrink-0 accent-forest"
                      disabled={!row.valid || row.duplicate}
                      checked={row.valid && !row.duplicate && !excluded.includes(index)}
                      onChange={(e) =>
                        setExcluded((ids) =>
                          e.target.checked ? ids.filter((id) => id !== index) : [...ids, index],
                        )
                      }
                    />
                    <span className="min-w-0 break-words">
                      {row.url}
                      <span className="mt-1 block text-[10px] text-muted">
                        {!row.valid
                          ? "Invalid link"
                          : row.duplicate
                            ? "Already saved or repeated"
                            : savedLinkPlatform(row.url)}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <button
              type="button"
              disabled={!selected.length}
              className="mt-3 min-h-11 rounded-xl bg-forest px-3 text-xs font-semibold text-white disabled:opacity-50"
              onClick={() => {
                const fresh: QuickLink[] = [];
                for (const row of selected) {
                  if (duplicateSavedLink([...links.filter(isSavedLinkRecord), ...fresh], row.url))
                    continue;
                  fresh.push({
                    id: `saved-${crypto.randomUUID()}`,
                    title: savedLinkUrl(row.url)!.hostname.replace(/^www\./, ""),
                    url: row.url,
                    subtitle: "",
                    savedAt: Date.now(),
                    iconName: "link",
                    available: true,
                    readLater: true,
                    readingStatus: "unread",
                    read: false,
                  });
                }
                if (!fresh.length) {
                  setMessage("These links are already saved.");
                  return;
                }
                onImport(fresh);
                dialog.current?.close();
              }}
            >
              Confirm import ({selected.length})
            </button>
          </>
        )}
        <button
          type="button"
          className="ml-2 mt-3 min-h-11 rounded-xl border border-line px-3 text-xs"
          onClick={() => dialog.current?.close()}
        >
          Cancel
        </button>
        <p role="status" className="mt-2 text-xs text-muted">
          {message}
        </p>
      </dialog>
    </>
  );
}
