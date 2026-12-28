"use client";
import { useRef, useState } from "react";
import type { QuickLink } from "@/types/dashboard";
import { Pencil, Pin, PinOff, ArrowUp, ArrowDown, Trash2, X } from "lucide-react";

export function QuickLinkManager({
  links,
  onChange,
}: {
  links: QuickLink[];
  onChange: (links: QuickLink[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<QuickLink | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const actionClass =
    "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[11px] font-semibold text-muted transition hover:border-forest/30 hover:bg-[#fdf2f2] hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-line disabled:hover:bg-white disabled:hover:text-muted";
  const move = (index: number, offset: number) => {
    const next = [...links];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  };
  return (
    <>
      <button
        className="btn-theme rounded-lg border border-line px-2 py-1 text-xs"
        onClick={() => dialog.current?.showModal()}
      >
        Manage
      </button>
      <dialog
        ref={dialog}
        aria-label="Manage quick links"
        className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-lg overflow-auto rounded-2xl border border-line bg-white p-5 text-ink backdrop:bg-black/40"
      >
        <div className="flex justify-between">
          <h3 className="font-bold">Manage Quick Links</h3>
          <button
            type="button"
            aria-label="Close Quick Link manager"
            title="Close"
            onClick={() => {
              setDraft(null);
              setDeleting(null);
              dialog.current?.close();
            }}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-[#fdf2f2] hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2"
          >
            <X size={17} />
          </button>
        </div>
        <p className="mt-2 text-xs text-muted">
          Manage frequently used shortcuts only. Saved for Later items are separate; edits, pinning
          and removal here do not change them.
        </p>
        <ul className="mt-3 space-y-2">
          {links.map((link, index) => (
            <li key={link.id} className="rounded-xl border border-line p-3">
              <p className="truncate text-sm font-semibold">{link.title}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button className={actionClass} onClick={() => setDraft({ ...link })}>
                  <Pencil size={13} />
                  Edit
                </button>
                <button
                  className={`${actionClass} ${link.pinned ? "border-forest/25 bg-[#fdf2f2] text-forest" : ""}`}
                  aria-pressed={!!link.pinned}
                  onClick={() =>
                    onChange(
                      links.map((item) =>
                        item.id === link.id ? { ...item, pinned: !item.pinned } : item,
                      ),
                    )
                  }
                >
                  {link.pinned ? <PinOff size={13} /> : <Pin size={13} />}
                  {link.pinned ? "Unpin" : "Pin"}
                </button>
                <div className="inline-flex gap-1 rounded-xl bg-[#f5f6f2] p-1">
                  <button
                    className={`${actionClass} !h-7 !w-7 !px-0`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={`Move ${link.title} up`}
                    title="Move up"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    className={`${actionClass} !h-7 !w-7 !px-0`}
                    disabled={index === links.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`Move ${link.title} down`}
                    title="Move down"
                  >
                    <ArrowDown size={14} />
                  </button>
                </div>
                <button
                  className="ml-auto grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
                  aria-label={`Remove ${link.title}`}
                  title="Remove link"
                  onClick={() => setDeleting(link.id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
              {deleting === link.id && (
                <div
                  role="alertdialog"
                  aria-label={`Remove ${link.title}`}
                  className="mt-2 text-xs"
                >
                  <p>Remove this Quick Link shortcut?</p>
                  <button
                    onClick={() => {
                      onChange(links.filter((item) => item.id !== link.id));
                      setDeleting(null);
                    }}
                    className="mr-3 mt-2 text-red-700"
                  >
                    Confirm remove
                  </button>
                  <button onClick={() => setDeleting(null)}>Cancel</button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {draft && (
          <form
            className="mt-4 space-y-3 border-t border-line pt-3"
            onSubmit={(event) => {
              event.preventDefault();
              const url = new URL(draft.url);
              if (!["http:", "https:"].includes(url.protocol) || !draft.title.trim()) return;
              onChange(
                links.map((item) =>
                  item.id === draft.id
                    ? {
                        ...draft,
                        shortcutGroup: draft.shortcutGroup?.trim() || undefined,
                        title: draft.title.trim(),
                        url: url.href,
                      }
                    : item,
                ),
              );
              setDraft(null);
            }}
          >
            <label className="block text-xs">
              Title
              <input
                required
                className="mt-1 w-full rounded border border-line p-2"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <label className="block text-xs">
              Description
              <input
                className="mt-1 w-full rounded border border-line p-2"
                value={draft.subtitle}
                onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
              />
            </label>
            <label className="block text-xs">
              Shortcut group (optional)
              <input
                aria-label="Shortcut group"
                list="shortcut-group-suggestions"
                maxLength={40}
                className="mt-1 w-full rounded border border-line p-2"
                value={draft.shortcutGroup || ""}
                onChange={(e) => setDraft({ ...draft, shortcutGroup: e.target.value })}
              />
              <datalist id="shortcut-group-suggestions">
                <option value="Work" />
                <option value="College" />
                <option value="Personal" />
              </datalist>
            </label>
            <label className="block text-xs">
              URL
              <input
                required
                type="url"
                pattern="https?://.*"
                className="mt-1 w-full rounded border border-line p-2"
                value={draft.url === "#" ? "" : draft.url}
                onChange={(e) => setDraft({ ...draft, url: e.target.value, available: true })}
              />
            </label>
            <button className="btn-theme rounded border border-line px-3 py-2 text-xs">
              Save changes
            </button>
            <button type="button" className="ml-3 text-xs" onClick={() => setDraft(null)}>
              Cancel edit
            </button>
          </form>
        )}
      </dialog>
    </>
  );
}
