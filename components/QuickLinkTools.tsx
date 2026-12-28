"use client";
import { useRef, useState } from "react";
import type { QuickLink } from "@/types/dashboard";
import { QuickLinkGroups } from "@/components/QuickLinkGroups";
import { quickLinkLaunchPreview } from "@/lib/quickLinkLaunch";
export function QuickLinkTools({
  links,
  group,
  onGroup,
  query,
  onQuery,
  ready = true,
}: {
  ready?: boolean;
  links: QuickLink[];
  group: string;
  onGroup: (value: string) => void;
  query: string;
  onQuery: (value: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<ReturnType<typeof quickLinkLaunchPreview>>([]),
    [attempted, setAttempted] = useState(false);
  const candidates = quickLinkLaunchPreview(links, group),
    stale = JSON.stringify(preview) !== JSON.stringify(candidates);
  const button =
    "btn-theme min-h-11 rounded-lg border border-line bg-white px-3 text-[11px] disabled:opacity-40";
  return (
    <div className="mb-3 space-y-2">
      <div className="flex flex-wrap gap-2">
        <input
          disabled={!ready}
          aria-label="Search Quick Links"
          placeholder="Find a shortcut or website…"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-line px-3 text-base sm:text-xs"
        />
        {query && (
          <button type="button" className={button} onClick={() => onQuery("")}>
            Clear search
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <QuickLinkGroups links={links} value={group} onChange={onGroup} />
        {group.startsWith("named:") && (
          <button
            type="button"
            disabled={!candidates.length}
            className={button}
            onClick={() => {
              setPreview(candidates);
              setAttempted(false);
              dialog.current?.showModal();
            }}
          >
            Open group
          </button>
        )}
      </div>
      <dialog
        ref={dialog}
        aria-label="Open shortcut group"
        className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-2xl border border-line bg-white p-5 text-xs backdrop:bg-black/40"
      >
        <h3 className="font-semibold">Open these shortcuts?</h3>
        <p className="mt-2 text-muted">
          All available web links in this group, including any hidden by search. Duplicate URLs are
          listed once; Saved for Later items are excluded. Your browser may block multiple tabs.
        </p>
        <ul className="my-3 max-h-64 space-y-2 overflow-auto">
          {preview.map((item) => (
            <li key={item.id} className="break-words rounded-lg border border-line p-2">
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-forest hover:underline"
              >
                {item.title}
              </a>
              <p className="mt-1 text-[11px] text-muted">{item.url}</p>
            </li>
          ))}
        </ul>
        {stale && (
          <p role="alert" className="mb-3 text-amber-800">
            The group changed. Close and preview it again.
          </p>
        )}
        {preview.length > 10 && (
          <p className="mb-3 text-muted">
            For large groups, open the links individually above (maximum 10 tabs per confirmation).
          </p>
        )}
        {attempted && (
          <p role="status" className="mb-3 text-muted">
            Opening requested. If your browser blocked tabs, open those links individually above. No
            shortcut records were changed.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            autoFocus
            className={button}
            onClick={() => dialog.current?.close()}
          >
            {attempted ? "Close" : "Cancel"}
          </button>
          {!attempted && (
            <button
              type="button"
              disabled={stale || !preview.length || preview.length > 10}
              className={button}
              onClick={() => {
                if (stale || !preview.length || preview.length > 10) return;
                for (const item of preview) window.open(item.url, "_blank", "noopener,noreferrer");
                setAttempted(true);
              }}
            >
              Open {preview.length} tabs
            </button>
          )}
        </div>
      </dialog>
    </div>
  );
}
