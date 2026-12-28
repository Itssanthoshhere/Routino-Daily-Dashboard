"use client";
import { useContext, useEffect, useState } from "react";
import { Bookmark, ArrowUpRight, Plus } from "lucide-react";
import type { QuickLink } from "@/types/dashboard";
import { AccountStorageContext, useAccountStorage } from "@/components/AccountStorage";
import { isReadingLink, readingStatus } from "@/lib/noteOrganization";
import { dailySavedCandidate } from "@/lib/savedResurfacing";
import { savedReminderShortcut } from "@/lib/savedReminderShortcuts";
import { withSavedLinkStatus } from "@/lib/savedLinkHistory";
import { compareSavedLinks } from "@/lib/savedLinks";
/** Overview is a compact entry point; all management stays in the dedicated section. */
export function SavedLinksOverview({
  links,
  onOpen,
  onBrowse,
  onAdd,
  onUpdate,
}: {
  links: QuickLink[];
  onOpen: (id: string) => void;
  onBrowse: () => void;
  onAdd: () => void;
  onUpdate: (link: QuickLink) => void;
}) {
  const account = useContext(AccountStorageContext),
    storage = useAccountStorage();
  const [legacyRead, setLegacyRead] = useState<string[]>([]);
  useEffect(() => {
    try {
      const value = JSON.parse(storage.getItem("routino_read_later") || "[]");
      setLegacyRead(Array.isArray(value) ? value.filter((id) => typeof id === "string") : []);
    } catch {
      setLegacyRead([]);
    }
  }, [account]);
  const [pick, setPick] = useState<{ day: string; id: string; done: boolean } | null>(null),
    [notice, setNotice] = useState("");
  const now = new Date(),
    today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  useEffect(() => {
    let cached: typeof pick = null;
    try {
      const value = JSON.parse(storage.getItem("routino_daily_saved_pick") || "null");
      if (value?.day === today && typeof value.id === "string" && typeof value.done === "boolean")
        cached = value;
    } catch {
      /* Use a fresh suggestion when local state is unavailable. */
    }
    if (cached && (cached.done || links.some((link) => link.id === cached!.id))) {
      setPick(cached);
      return;
    }
    const candidate = dailySavedCandidate(links, today, legacyRead),
      next = candidate ? { day: today, id: candidate.id, done: false } : null;
    setPick(next);
    setNotice("");
    if (next)
      try {
        storage.setItem("routino_daily_saved_pick", JSON.stringify(next));
      } catch {
        setNotice("Suggestion is available for this visit; browser storage is unavailable.");
      }
  }, [account, today, links, legacyRead]);
  const resurfaced =
    pick && !pick.done
      ? links.find(
          (link) => link.id === pick.id && !!dailySavedCandidate([link], today, legacyRead),
        )
      : undefined;
  const finish = (reviewed: boolean) => {
    if (!resurfaced || !pick) return;
    try {
      onUpdate(
        reviewed
          ? withSavedLinkStatus(resurfaced, "read", Date.now(), legacyRead.includes(resurfaced.id))
          : { ...resurfaced, readingReminderDate: savedReminderShortcut(today, "tomorrow") },
      );
      const next = { ...pick, done: true };
      setPick(next);
      storage.setItem("routino_daily_saved_pick", JSON.stringify(next));
      setNotice(
        reviewed
          ? "Marked reviewed. Another suggestion will be available tomorrow."
          : "Snoozed until tomorrow.",
      );
    } catch {
      setNotice(
        "Check saved-link sync and browser storage; the suggestion could not be fully saved.",
      );
    }
  };
  const saved = links.filter(isReadingLink),
    waiting = saved.filter((link) => readingStatus(link, legacyRead.includes(link.id)) !== "read");
  const next =
    resurfaced ||
    waiting
      .filter((link) => !link.readingReminderDate || link.readingReminderDate <= today)
      .sort((a, b) => compareSavedLinks(a, b, "priority", legacyRead))[0];
  return (
    <section
      aria-label="Saved for Later overview"
      className="overview-standard-card rounded-2xl border border-line bg-white p-4 shadow-card"
    >
      <div className="flex items-center gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-forest/5 text-forest">
          <Bookmark size={16} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">Saved for Later</h3>
          <p className="mt-0.5 text-[11px] text-muted">
            {waiting.length} to review · {saved.length - waiting.length} reviewed
          </p>
        </div>
        <button
          type="button"
          aria-label="Save a link from Overview"
          className="btn-theme grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line"
          onClick={onAdd}
        >
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
      <div role="region" aria-label="Next saved item" tabIndex={0} className="overview-card-scroll">
        {next ? (
          <button
            type="button"
            aria-label={`Review ${next.title}`}
            onClick={() => onOpen(next.id)}
            className="saved-overview-next btn-theme mt-3 flex min-h-11 w-full items-center gap-2 rounded-xl bg-stone-50 p-2.5 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] text-muted">
                {resurfaced ? "Rediscover today · saved over a week ago" : "Next to review"}
              </span>
              <span className="mt-0.5 block truncate text-xs font-medium">{next.title}</span>
            </span>
            <ArrowUpRight size={14} className="shrink-0 text-forest" aria-hidden="true" />
          </button>
        ) : (
          <p className="mt-3 text-[11px] text-muted">
            {waiting.length
              ? "Your remaining links have future reminders."
              : saved.length
                ? "Nothing waiting to review."
                : "Save a reel, video or article for later."}
          </p>
        )}
        {resurfaced && (
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-theme min-h-11 rounded-lg border border-line px-3 text-xs"
              onClick={() => onOpen(resurfaced.id)}
            >
              Open suggestion
            </button>
            <button
              type="button"
              className="btn-theme min-h-11 rounded-lg border border-line px-3 text-xs"
              onClick={() => finish(false)}
            >
              Snooze until tomorrow
            </button>
            <button
              type="button"
              className="btn-theme min-h-11 rounded-lg border border-line px-3 text-xs"
              onClick={() => finish(true)}
            >
              Mark suggestion reviewed
            </button>
          </div>
        )}
        {notice && (
          <p role="status" className="mt-2 text-xs text-muted">
            {notice}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onBrowse}
        className="btn-theme-quiet self-start max-w-full text-left mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-[11px] font-semibold text-forest"
      >
        Open Saved for Later <ArrowUpRight size={12} aria-hidden="true" />
      </button>
    </section>
  );
}
