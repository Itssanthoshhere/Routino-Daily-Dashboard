"use client";
import { SavedInstagramPreview } from "@/components/SavedInstagramPreview";
import { SavedLinkReminder } from "@/components/SavedLinkReminder";
import { CollectionManager } from "@/components/CollectionManager";
import { SavedLinkCollections } from "@/components/SavedLinkCollections";
import { SavedLinkReviewQueue } from "@/components/SavedLinkReviewQueue";
import { SavedLinkBulkReminders } from "@/components/SavedLinkBulkReminders";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Check, ExternalLink, Trash2, Star, Pin, Pencil } from "lucide-react";
import { savedLinksCsv, savedLinksMarkdown } from "@/lib/savedLinkExport";
import { withSavedLinkStatus } from "@/lib/savedLinkHistory";
import { SavedLinkImport } from "@/components/SavedLinkImport";
import { SavedLinkTask } from "@/components/SavedLinkTask";
import { SavedReviewNote } from "./SavedReviewNote";
import type { QuickLink, Task } from "@/types/dashboard";
import { AccountStorageContext, useAccountStorage } from "@/components/AccountStorage";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
import {
  compareSavedLinks,
  type SavedLinkSort,
  duplicateSavedLink,
  savedLinkUrl,
  savedLinkPlatform,
  savedPlatforms,
  type SavedPlatform,
} from "@/lib/savedLinks";
import { isReadingLink, readingStatus, readingTags } from "@/lib/noteOrganization";
import { useSavedLinkView } from "@/hooks/useSavedLinkView";
import { defaultSavedLinkView } from "@/lib/savedLinkView";
const action = "btn-theme min-h-11 rounded-lg border border-line px-2.5 py-1.5 text-[11px]";
export function ReadLaterPanel({
  onCollections,
  links,
  onAdd,
  onUpdate,
  onDelete,
  onBulkReview,
  onBulkReminders,
  onImport,
  tasks,
  onCreateTask,
  onOpenTask,
  focusRequest,
}: {
  links: QuickLink[];
  onCollections: (ids: string[], name: string) => void;
  onImport: (links: QuickLink[]) => void;
  tasks: Task[];
  onCreateTask: (task: Omit<Task, "id" | "checked" | "createdAt">) => void;
  onOpenTask: (id: string) => void;
  focusRequest?: { id: string; token: number };
  onAdd: () => void;
  onUpdate: (link: QuickLink) => void;
  onDelete: (id: string) => void;
  onBulkReview: (ids: string[]) => void;
  onBulkReminders: (ids: string[], date: string) => void;
}) {
  const account = useContext(AccountStorageContext);
  const storage = useAccountStorage();
  const [takeawaysOnly, setTakeawaysOnly] = useState(false);
  const [collection, setCollection] = useState("all");
  const [selecting, setSelecting] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const bulkDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (bulkOpen) bulkDialog.current?.showModal();
  }, [bulkOpen]);
  const [legacyRead, setLegacyRead] = useState<string[]>([]);
  const [editing, setEditing] = useState<QuickLink | null>(null);
  const editDialog = useRef<HTMLDialogElement>(null);
  const editTrigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!editing) return;
    const dialog = editDialog.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [editing?.id]);
  const [tagDraft, setTagDraft] = useState("");
  const [deleting, setDeleting] = useState<QuickLink | null>(null);
  const [message, setMessage] = useState("");
  const { view, updateView, error: viewError } = useSavedLinkView();
  const { platform, needsReview, sortOrder, status, tag, favouritesOnly } = view;
  const setPlatform = (platform: SavedPlatform | "all") => updateView({ platform });
  const setNeedsReview = (needsReview: boolean) => updateView({ needsReview });
  const setSortOrder = (sortOrder: SavedLinkSort) => updateView({ sortOrder });
  const setStatus = (status: string) => updateView({ status, needsReview: false });
  const setTag = (tag: string) => updateView({ tag });
  const setFavouritesOnly = (favouritesOnly: boolean) => updateView({ favouritesOnly });
  const [reviewDay, setReviewDay] = useState(() =>
    new Intl.DateTimeFormat("en-CA").format(new Date()),
  );
  useEffect(() => {
    const refresh = () => setReviewDay(new Intl.DateTimeFormat("en-CA").format(new Date()));
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const [search, setSearch] = useState("");
  const confirm = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    setTakeawaysOnly(false);
    setCollection("all");
    setSelected([]);
    setEditing(null);
    setTagDraft("");
    setMessage("");
    try {
      const value = JSON.parse(storage.getItem("routino_read_later") || "[]");
      if (Array.isArray(value)) setLegacyRead(value.filter((id) => typeof id === "string"));
    } catch {}
  }, [account]);
  useEffect(() => {
    if (deleting) confirm.current?.showModal();
  }, [deleting]);
  useEffect(() => {
    const link = focusRequest && links.find((item) => item.id === focusRequest.id);
    if (!link) return;
    setTakeawaysOnly(false);
    setCollection("all");
    setSearch(link.title);
    updateView(
      { needsReview: false, platform: "all", status: "all", tag: "all", favouritesOnly: false },
      false,
    );
  }, [focusRequest]);
  const readingLinks = useMemo(() => links.filter(isReadingLink), [links]);
  const tags = Array.from(
    new Set([
      ...readingLinks.flatMap((link) => link.readingTags || []),
      ...(tag === "all" ? [] : [tag]),
    ]),
  ).sort();
  const dueForReview = (link: QuickLink) =>
    readingStatus(link, legacyRead.includes(link.id)) !== "read" &&
    isSubscriptionDate(link.readingReminderDate) &&
    link.readingReminderDate <= reviewDay;
  const visible = readingLinks
    .filter(
      (link) =>
        (!takeawaysOnly || !!link.readingReviewNote?.trim()) &&
        (collection === "all" ||
          (collection === "unfiled"
            ? !link.readingCollection
            : link.readingCollection === collection.slice(6))) &&
        (!needsReview || dueForReview(link)) &&
        (platform === "all" || savedLinkPlatform(link.url) === platform) &&
        (status === "all" || readingStatus(link, legacyRead.includes(link.id)) === status) &&
        (tag === "all" || link.readingTags?.includes(tag)) &&
        (!favouritesOnly || link.readingFavourite) &&
        `${link.title} ${link.subtitle} ${link.url} ${link.readingCollection || ""} ${link.readingReviewNote || ""} ${(link.readingTags || []).join(" ")}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) => compareSavedLinks(a, b, sortOrder, legacyRead));
  const exportSelection = (format: "csv" | "md") => {
    const rows = visible
      .filter((link) => selected.includes(link.id))
      .map((link) => ({
        ...link,
        readingStatus: readingStatus(link, legacyRead.includes(link.id)),
      }));
    if (!rows.length) return;
    const blob = new Blob([format === "csv" ? savedLinksCsv(rows) : savedLinksMarkdown(rows)], {
      type: format === "csv" ? "text/csv;charset=utf-8" : "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob),
      anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `routino-saved-links.${format}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage(
      `Export requested for ${rows.length} selected visible links. Check your download; records are unchanged.`,
    );
  };
  const updateStatus = (link: QuickLink, value: "unread" | "reading" | "read") =>
    onUpdate(withSavedLinkStatus(link, value, Date.now(), legacyRead.includes(link.id)));
  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#eef5ee] text-forest">
            <BookOpen size={16} />
          </span>
          <div>
            <h3 className="text-sm font-semibold">Saved for Later</h3>
            <p className="mt-1 text-[11px] text-muted">
              {readingLinks.length} saved reels, posts, videos and links · Reviewed links appear
              last
            </p>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onAdd} className={action}>
            Save link
          </button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <input
          aria-label="Search saved links"
          placeholder="Search saved links…"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-base sm:text-xs"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          type="button"
          className={action + (takeawaysOnly ? " bg-forest/5 text-forest" : "")}
          aria-pressed={takeawaysOnly}
          onClick={() => setTakeawaysOnly(!takeawaysOnly)}
        >
          Takeaways · {readingLinks.filter((link) => link.readingReviewNote?.trim()).length}
        </button>
        <button
          type="button"
          className={action}
          aria-pressed={selecting}
          onClick={() => {
            setSelecting(!selecting);
            setSelected([]);
          }}
        >
          {selecting ? "Done selecting" : "Select"}
        </button>
      </div>
      <div role="group" aria-label="Saved link status" className="mt-3 flex flex-wrap gap-2">
        {[
          ["all", "All"],
          ["unread", "To review"],
          ["reading", "In progress"],
          ["read", "Completed"],
        ].map(([value, label]) => (
          <button
            type="button"
            key={value}
            aria-pressed={!needsReview && status === value}
            className={
              action +
              (!needsReview && status === value
                ? " border-forest/30 bg-forest/5 font-semibold text-forest"
                : "")
            }
            onClick={() => setStatus(value)}
          >
            {label}{" "}
            <span className="ml-1 text-muted">
              {
                readingLinks.filter(
                  (link) =>
                    value === "all" || readingStatus(link, legacyRead.includes(link.id)) === value,
                ).length
              }
            </span>
          </button>
        ))}
        <button
          type="button"
          aria-pressed={needsReview}
          className={
            action + (needsReview ? " border-forest/30 bg-forest/5 font-semibold text-forest" : "")
          }
          onClick={() => updateView({ needsReview: !needsReview, status: "all" })}
        >
          Due today <span className="ml-1">{readingLinks.filter(dueForReview).length}</span>
        </button>
      </div>
      {needsReview && (
        <p className="mt-2 text-[11px] text-muted">
          Today and overdue reminders, excluding completed links. Your other filters still apply.
          Start review session below to review only these due links.
        </p>
      )}
      {takeawaysOnly && (
        <p role="status" className="mt-2 text-xs text-muted">
          Showing links with saved review notes. Other filters still apply; choose All to include
          reviewed links.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-start gap-2">
        <details className="min-w-0 basis-[calc(50%-0.25rem)] rounded-xl border border-line p-2 open:basis-full sm:basis-0 sm:flex-1 sm:open:basis-0">
          <summary className="cursor-pointer text-xs font-semibold">
            Filters
            {platform !== "all" ||
            tag !== "all" ||
            favouritesOnly ||
            needsReview ||
            collection !== "all"
              ? " · Active"
              : ""}
          </summary>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={needsReview}
              className={action}
              onClick={() => updateView({ needsReview: !needsReview, status: "all" })}
            >
              Needs review · {readingLinks.filter(dueForReview).length}
            </button>
            <select
              aria-label="Reading status filter"
              className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-2 py-1.5 !text-xs sm:flex-none"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {["all", "unread", "reading", "read"].map((value) => (
                <option key={value} value={value}>
                  {value === "all"
                    ? "All statuses"
                    : value === "reading"
                      ? "Reviewing"
                      : value === "read"
                        ? "Reviewed"
                        : "To review"}
                </option>
              ))}
            </select>
            <select
              aria-label="Reading tag filter"
              className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-2 py-1.5 !text-xs sm:flex-none"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
            >
              <option value="all">All tags</option>
              {tags.map((value) => (
                <option key={value} value={value}>
                  #{value}
                </option>
              ))}
            </select>
            <select
              aria-label="Sort saved links"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as SavedLinkSort)}
              className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-2 py-1.5 !text-xs sm:flex-none"
            >
              <option value="priority">Pinned & favourites</option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
            <button
              type="button"
              aria-pressed={favouritesOnly}
              className={action + (favouritesOnly ? " bg-red-50 text-forest" : "")}
              onClick={() => setFavouritesOnly(!favouritesOnly)}
            >
              Favourites
            </button>
          </div>
          <label className="mt-3 block text-xs">
            Collection
            <select
              aria-label="Saved link collection"
              value={collection}
              onChange={(e) => setCollection(e.target.value)}
              className="ml-2 min-h-11 max-w-full rounded-lg border border-line bg-white p-2"
            >
              <option value="all">All collections</option>
              <option value="unfiled">Unfiled</option>
              {Array.from(
                new Set(
                  readingLinks.map((l) => l.readingCollection).filter((n): n is string => !!n),
                ),
              )
                .sort()
                .map((n) => (
                  <option key={n} value={`named:${n}`}>
                    {n}
                  </option>
                ))}
            </select>
          </label>
          <div role="group" aria-label="Saved link platforms" className="mt-3 flex flex-wrap gap-2">
            {(["all", ...savedPlatforms] as const).map((value) => (
              <button
                type="button"
                key={value}
                aria-pressed={platform === value}
                onClick={() => setPlatform(value)}
                className={`${action} ${platform === value ? "border-forest/30 bg-forest/5 font-semibold text-forest" : "text-muted hover:border-forest/30"}`}
              >
                {value === "all" ? "All platforms" : value}
                <span className="ml-1.5 text-[10px]">
                  {
                    readingLinks.filter(
                      (link) => value === "all" || savedLinkPlatform(link.url) === value,
                    ).length
                  }
                </span>
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p className="text-[10px] text-muted">
              View remembered for this account on this browser. Search text, collection filters and
              selections are temporary.
            </p>
            <button
              type="button"
              className={action}
              onClick={() => {
                setTakeawaysOnly(false);
                setCollection("all");
                updateView(defaultSavedLinkView);
                setSearch("");
                setSelected([]);
              }}
            >
              Reset view
            </button>
          </div>
          {viewError && (
            <p role="status" className="mt-2 text-xs text-red-700">
              {viewError}
            </p>
          )}
        </details>
        <details className="min-w-0 basis-[calc(50%-0.25rem)] rounded-xl border border-line p-2 open:basis-full sm:basis-0 sm:flex-1 sm:open:basis-0">
          <summary className="cursor-pointer text-xs font-semibold">Manage</summary>
          <div className="mt-3 space-y-3">
            <SavedLinkImport links={links} onImport={onImport} />
            <CollectionManager
              key={`collections:${account}`}
              links={readingLinks}
              onApply={(ids, name) => {
                onCollections(ids, name);
                setCollection("all");
              }}
            />

            <p className="text-[11px] text-muted">
              Use Select to organise, export or review several links.
            </p>
          </div>
        </details>
      </div>
      <p role="status" className="mt-2 text-[11px] text-muted">
        {visible.length} of {readingLinks.length} saved links shown
      </p>
      {selecting && (
        <div className="mt-3 rounded-xl bg-stone-50 p-3">
          <SavedLinkCollections
            key={account || "guest"}
            selected={visible.filter((l) => selected.includes(l.id))}
            onApply={onCollections}
          />
          <div className="mt-3">
            <SavedLinkBulkReminders
              links={visible.filter((link) => selected.includes(link.id))}
              onApply={onBulkReminders}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <button
              type="button"
              className={action}
              disabled={
                !visible.some(
                  (link) => readingStatus(link, legacyRead.includes(link.id)) !== "read",
                )
              }
              onClick={() =>
                setSelected(
                  visible
                    .filter((link) => readingStatus(link, legacyRead.includes(link.id)) !== "read")
                    .map((link) => link.id),
                )
              }
            >
              Select visible unreviewed
            </button>
            <span className="text-[11px] text-muted">
              {
                selected.filter(
                  (id) =>
                    visible.some((link) => link.id === id) &&
                    readingStatus(
                      links.find((link) => link.id === id)!,
                      legacyRead.includes(id),
                    ) !== "read",
                ).length
              }{" "}
              selected in this view
            </span>
            {!!selected.length && (
              <>
                <button type="button" className={action} onClick={() => setSelected([])}>
                  Clear selection
                </button>
                <button
                  type="button"
                  className={action + " text-forest"}
                  disabled={
                    !visible.some(
                      (link) =>
                        selected.includes(link.id) &&
                        readingStatus(link, legacyRead.includes(link.id)) !== "read",
                    )
                  }
                  onClick={() => setBulkOpen(true)}
                >
                  Mark selected reviewed
                </button>
              </>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className={action}
              disabled={!visible.length}
              onClick={() => setSelected(visible.map((link) => link.id))}
            >
              Select all visible
            </button>
            <button
              type="button"
              className={action}
              disabled={!visible.some((link) => selected.includes(link.id))}
              onClick={() => exportSelection("md")}
            >
              Export selected Markdown
            </button>
            <button
              type="button"
              className={action}
              disabled={!visible.some((link) => selected.includes(link.id))}
              onClick={() => exportSelection("csv")}
            >
              Export selected CSV
            </button>
          </div>
        </div>
      )}
      <SavedLinkReviewQueue
        key={account || "guest"}
        onActiveChange={setReviewing}
        links={visible.filter(
          (link) => readingStatus(link, legacyRead.includes(link.id)) !== "read",
        )}
        onReview={(link) => updateStatus(link, "read")}
      />
      {!reviewing && (
        <div className="mt-3 space-y-2">
          {visible.length ? (
            visible.map((link) => {
              const currentStatus = readingStatus(link, legacyRead.includes(link.id));
              const done = currentStatus === "read";
              const minutes = link.readingText?.trim()
                ? Math.max(1, Math.ceil(link.readingText.trim().split(/\s+/).length / 200))
                : null;
              return (
                <article
                  key={link.id}
                  className={`rounded-xl border p-3 ${focusRequest?.id === link.id ? "border-forest ring-1 ring-forest/20" : done ? "border-[#dce8dc] bg-[#f5faf5]" : "border-line"}`}
                >
                  {link.readingCollection && (
                    <p className="mb-2 break-words text-[11px] text-muted">
                      Collection · {link.readingCollection}
                    </p>
                  )}
                  {selecting && (
                    <label className="mb-2 flex min-h-11 w-fit items-center gap-2 text-[11px] text-muted">
                      <input
                        type="checkbox"
                        aria-label={`Select ${link.title}`}
                        checked={selected.includes(link.id)}
                        onChange={(event) =>
                          setSelected((ids) =>
                            event.target.checked
                              ? [...ids.filter((id) => id !== link.id), link.id]
                              : ids.filter((id) => id !== link.id),
                          )
                        }
                        className="h-4 w-4 accent-forest"
                      />
                      Select link
                    </label>
                  )}
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => updateStatus(link, done ? "unread" : "read")}
                      aria-label={`Mark ${link.title} ${done ? "to review" : "reviewed"}`}
                      className={`mt-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-full border ${done ? "border-forest bg-forest text-white" : "border-line text-transparent"}`}
                    >
                      <Check size={13} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className={`break-words text-xs font-semibold hover:underline ${done ? "text-muted line-through" : "text-ink"}`}
                      >
                        {link.title}
                        <ExternalLink size={11} className="ml-1 inline" />
                      </a>
                      <p className="mt-1 line-clamp-2 break-words text-xs text-muted">
                        {link.subtitle}
                      </p>
                      <p className="mt-1 text-[10px] text-muted">
                        {savedLinkPlatform(link.url)} · {savedLinkUrl(link.url)?.hostname}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-0.5">
                      <button
                        type="button"
                        aria-label={`Edit ${link.title}`}
                        title="Edit"
                        className="btn-theme grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-stone-100 hover:text-forest"
                        onClick={(event) => {
                          editTrigger.current = event.currentTarget;
                          setEditing({ ...link });
                          setTagDraft((link.readingTags || []).join(", "));
                          setMessage("");
                        }}
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${link.title}`}
                        title="Delete"
                        className="btn-theme grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-red-50 hover:text-red-700"
                        onClick={() => setDeleting(link)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <SavedInstagramPreview
                    key={`${link.id}:${link.url}`}
                    url={link.url}
                    title={link.title}
                  />
                  {link.readingReviewNote?.trim() && (
                    <div
                      className="mt-3 rounded-xl border border-forest/10 bg-forest/5 p-3"
                      aria-label={`Takeaway from ${link.title}`}
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-forest">
                        Your takeaway
                      </p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-ink">
                        {link.readingReviewNote.length > 240
                          ? link.readingReviewNote.slice(0, 240) + "…"
                          : link.readingReviewNote}
                      </p>
                      {link.readingReviewNote.length > 240 && (
                        <details className="mt-1 text-xs">
                          <summary className="min-h-11 cursor-pointer py-3 text-forest">
                            Read full takeaway
                          </summary>
                          <p className="whitespace-pre-wrap break-words leading-relaxed text-ink">
                            {link.readingReviewNote}
                          </p>
                        </details>
                      )}
                    </div>
                  )}
                  <SavedReviewNote key={link.id} link={link} onSave={onUpdate} />
                  <SavedLinkReminder
                    link={link}
                    today={reviewDay}
                    reviewed={done}
                    onChange={(date) => onUpdate({ ...link, readingReminderDate: date })}
                  />
                  <details className="mt-2 text-[11px] text-muted">
                    <summary className="min-h-11 cursor-pointer py-3">Details & actions</summary>
                    <p className="mt-1 text-[10px] text-muted">
                      {link.savedAt !== undefined
                        ? `Saved ${new Date(link.savedAt).toLocaleDateString()}`
                        : "Saved date unavailable"}
                    </p>
                    {link.pinned && (
                      <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-forest">
                        <Pin size={10} aria-hidden="true" />
                        Pinned
                      </span>
                    )}
                    {link.readingReminderDate && (
                      <p className="mt-2 text-[11px] text-forest">
                        Reminder: {link.readingReminderDate}
                        {done ? " · paused while reviewed" : ""}
                      </p>
                    )}
                    <p className="mt-1 text-[10px] text-muted">
                      {minutes ? `${minutes} min estimated` : "Open in the original app or website"}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {(link.readingTags || []).map((value) => (
                        <button
                          type="button"
                          key={value}
                          className="rounded-md bg-stone-100 px-2 py-1 text-[10px] text-muted"
                          onClick={() => setTag(value)}
                        >
                          #{value}
                        </button>
                      ))}
                    </div>
                    <details className="mt-3 text-[11px] text-muted">
                      <summary className="min-h-11 cursor-pointer py-3">
                        Review history ({link.readingHistory?.length || 0})
                      </summary>
                      {link.readingHistory?.length ? (
                        <ol className="max-h-40 overflow-y-auto space-y-2">
                          {[...link.readingHistory].reverse().map((entry, index) => (
                            <li key={`${entry.at}:${index}`}>
                              {entry.status === "read"
                                ? "Reviewed"
                                : entry.status === "reading"
                                  ? "Reviewing"
                                  : "Reopened"}{" "}
                              · {new Date(entry.at).toLocaleString()}
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p>No recorded review history. Earlier dates are unknown.</p>
                      )}
                    </details>
                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                      {" "}
                      <button
                        type="button"
                        aria-label={`${link.pinned ? "Unpin" : "Pin"} ${link.title}`}
                        aria-pressed={!!link.pinned}
                        className={
                          action + (link.pinned ? " text-forest bg-forest/5" : " text-muted")
                        }
                        onClick={() => onUpdate({ ...link, pinned: !link.pinned })}
                      >
                        <Pin
                          size={14}
                          aria-hidden="true"
                          fill={link.pinned ? "currentColor" : "none"}
                        />
                      </button>
                      <button
                        type="button"
                        aria-label={`${link.readingFavourite ? "Unfavourite" : "Favourite"} ${link.title}`}
                        aria-pressed={!!link.readingFavourite}
                        className={
                          action + (link.readingFavourite ? " text-amber-700" : " text-muted")
                        }
                        onClick={() =>
                          onUpdate({ ...link, readingFavourite: !link.readingFavourite })
                        }
                      >
                        <Star size={14} fill={link.readingFavourite ? "currentColor" : "none"} />
                      </button>
                      <select
                        aria-label={`Reading status for ${link.title}`}
                        value={currentStatus}
                        onChange={(e) =>
                          updateStatus(link, e.target.value as "unread" | "reading" | "read")
                        }
                        className="mr-auto rounded-lg border border-line bg-white px-2 py-1.5 text-[11px]"
                      >
                        <option value="unread">To review</option>
                        <option value="reading">Reviewing</option>
                        <option value="read">Reviewed</option>
                      </select>
                      <SavedLinkTask
                        link={link}
                        tasks={tasks}
                        onCreate={onCreateTask}
                        onOpen={onOpenTask}
                      />
                    </div>
                  </details>
                </article>
              );
            })
          ) : (
            <p className="rounded-xl bg-stone-50 p-4 text-xs text-muted">
              {readingLinks.length
                ? needsReview
                  ? "No due links match this view. Future reminders and links without dates stay in All saved."
                  : "No links match these filters."
                : "Save a reel, post, video or article to review later."}
            </p>
          )}
        </div>
      )}
      {editing && (
        <dialog
          ref={editDialog}
          aria-label="Edit saved link"
          onCancel={() => {
            setEditing(null);
            setMessage("");
          }}
          onClose={(event) => {
            if (editDialog.current === event.currentTarget && !event.currentTarget.open) {
              setEditing(null);
              if (editTrigger.current?.isConnected) editTrigger.current.focus();
            }
          }}
          className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-auto rounded-2xl border border-line bg-white p-4 text-ink backdrop:bg-black/40"
        >
          <h3 className="font-semibold">Edit saved link</h3>
          <form
            className="mt-4 space-y-3 rounded-xl border border-line p-4"
            onSubmit={(event) => {
              event.preventDefault();
              try {
                const parsed = savedLinkUrl(editing.url);
                if (
                  !parsed ||
                  !editing.title.trim() ||
                  (editing.readingReminderDate &&
                    !isSubscriptionDate(editing.readingReminderDate)) ||
                  duplicateSavedLink(
                    links.filter((link) => link.id !== editing.id && isReadingLink(link)),
                    editing.url,
                  )
                )
                  throw new Error();
                const current = links.find((link) => link.id === editing.id);
                if (!current) throw new Error();
                onUpdate({
                  ...current,
                  title: editing.title.trim(),
                  url: parsed.href,
                  subtitle: editing.subtitle,
                  readingReminderDate: editing.readingReminderDate || undefined,
                  readingText: editing.readingText,
                  readLater: true,
                  readingTags: readingTags(tagDraft),
                });
                setEditing(null);
                setMessage("Saved link updated.");
              } catch {
                setMessage("Enter a title and a valid, unique HTTP or HTTPS link.");
              }
            }}
          >
            <label className="block text-xs">
              Title
              <input
                autoFocus
                required
                maxLength={200}
                className="mt-1 w-full rounded-lg border border-line p-2"
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              />
            </label>
            <label className="block text-xs">
              URL
              <input
                required
                type="url"
                className="mt-1 w-full rounded-lg border border-line p-2"
                value={editing.url}
                onChange={(e) => setEditing({ ...editing, url: e.target.value })}
              />
            </label>
            <label className="block text-xs">
              Remind me on (optional)
              <input
                type="date"
                className="mt-1 w-full rounded-lg border border-line p-2"
                value={editing.readingReminderDate || ""}
                onChange={(e) =>
                  setEditing({ ...editing, readingReminderDate: e.target.value || undefined })
                }
              />
            </label>
            <p className="text-[11px] text-muted">
              Clear the date to remove the reminder. Reviewed links do not alert.
            </p>
            <label className="block text-xs">
              Notes (optional)
              <textarea
                aria-label="Notes (optional)"
                maxLength={2000}
                className="mt-1 w-full rounded-lg border border-line p-2"
                rows={2}
                value={editing.subtitle}
                onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
              />
            </label>
            <label className="block text-xs">
              Tags (comma separated)
              <input
                className="mt-1 w-full rounded-lg border border-line p-2"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                placeholder="react, learning, reference"
              />
            </label>
            <label className="block text-xs">
              Article text (optional, for reading time)
              <textarea
                aria-label="Article text (optional, for reading time)"
                className="mt-1 w-full rounded-lg border border-line p-2"
                rows={4}
                value={editing.readingText || ""}
                onChange={(e) => setEditing({ ...editing, readingText: e.target.value })}
              />
            </label>
            {message && (
              <p role="alert" className="text-xs text-red-700">
                {message}
              </p>
            )}
            <div className="flex gap-2">
              <button className={action}>Save changes</button>
              <button
                type="button"
                className={action}
                onClick={() => {
                  setEditing(null);
                  setMessage("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </dialog>
      )}
      {bulkOpen && (
        <dialog
          ref={bulkDialog}
          aria-labelledby="bulk-review-title"
          onCancel={() => setBulkOpen(false)}
          onClose={() => setBulkOpen(false)}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-white p-5 text-ink backdrop:bg-black/40"
        >
          <h3 id="bulk-review-title" className="font-semibold">
            Mark selected links reviewed?
          </h3>
          <p className="mt-2 text-xs text-muted">
            Only selected, unreviewed links in the current filtered view will change. Their
            reminders stop alerting. Use workspace Undo to restore their previous states.
          </p>
          <ul className="my-3 max-h-48 overflow-y-auto text-xs">
            {visible
              .filter(
                (link) =>
                  selected.includes(link.id) &&
                  readingStatus(link, legacyRead.includes(link.id)) !== "read",
              )
              .map((link) => (
                <li key={link.id} className="border-b border-line py-2">
                  {link.title}
                </li>
              ))}
          </ul>
          <div className="flex flex-wrap justify-end gap-2">
            <button autoFocus type="button" className={action} onClick={() => setBulkOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className={action + " bg-forest text-white"}
              disabled={
                !visible.some(
                  (link) =>
                    selected.includes(link.id) &&
                    readingStatus(link, legacyRead.includes(link.id)) !== "read",
                )
              }
              onClick={() => {
                const ids = visible
                  .filter(
                    (link) =>
                      selected.includes(link.id) &&
                      readingStatus(link, legacyRead.includes(link.id)) !== "read",
                  )
                  .map((link) => link.id);
                onBulkReview(ids);
                setSelected([]);
                setBulkOpen(false);
                setMessage(
                  `${ids.length} links marked reviewed. Use workspace Undo to restore them.`,
                );
              }}
            >
              Confirm reviewed
            </button>
          </div>
        </dialog>
      )}
      <p role="status" className="mt-2 text-xs text-muted">
        {!editing && message}
      </p>
      {deleting && (
        <dialog
          ref={confirm}
          aria-label="Delete saved link"
          onCancel={() => setDeleting(null)}
          className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-line bg-white p-5 backdrop:bg-black/40"
        >
          <h3 className="font-semibold">Delete saved link?</h3>
          <p className="mt-2 text-xs text-muted">
            {deleting.title} will be removed from Saved for Later. Quick Links stays separate.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button autoFocus type="button" className={action} onClick={() => setDeleting(null)}>
              Cancel
            </button>
            <button
              type="button"
              className={action + " text-red-700"}
              onClick={() => {
                onDelete(deleting.id);
                if (editing?.id === deleting.id) setEditing(null);
                setDeleting(null);
              }}
            >
              Delete link
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
