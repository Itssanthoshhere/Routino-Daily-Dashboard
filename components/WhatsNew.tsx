"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Gauge,
  EyeOff,
  Smartphone,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { currentRelease, releaseTimeline, getReleaseHighlights } from "@/lib/releaseNotes";
import {
  releaseDetailGroups,
  releaseDetailSentences,
  hasReleaseReadingGuide,
} from "@/lib/releaseDetails";
import { writeBrowserStorage } from "@/lib/accountStorage";

const updateIcons = [EyeOff, TrendingUp, Smartphone, Gauge];
const timelineSummaries: Record<string, string> = {
  "2026-12-01":
    "Clearer renewal decisions, payment evidence and subscription budgets, plus screen-sharing privacy, export reminders and mobile polish.",
  "2026-12-02":
    "Daily and weekly reviews, task-linked focus, repeat-date previews and clearer search. Quick Capture customisation, calendar booking previews and safer exports round out the day.",
  "2026-12-03":
    "Morning opportunity check-ins and application progress, plus a refreshed landing page with an interactive fictional dashboard, day-flow explorer and FAQ shortcuts.",
};
const highlights = getReleaseHighlights(currentRelease.updates);
function milestoneUpdates(milestone: (typeof releaseTimeline)[number]) {
  return releaseTimeline.find((item) => item.date === milestone.date) === milestone
    ? currentRelease.updates.filter((update) => update.date === milestone.date)
    : [];
}
const seenReleaseKey = "routino_seen_release_v1";

function highlightMatches(text: string, terms: string[]) {
  if (!terms.length) return text;
  const escaped = Array.from(new Set(terms))
    .sort((a, b) => b.length - a.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(`(${escaped.join("|")})`, "gi");
  return text.split(pattern).map((part, index) =>
    index % 2 ? (
      <mark key={index} className="rounded-sm bg-[#f5dfb0] px-0.5 text-ink">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

function TimelineDetails({
  milestone,
  terms,
}: {
  milestone: (typeof releaseTimeline)[number];
  terms: string[];
}) {
  const sentences = releaseDetailSentences(milestone.details);
  const matches = terms.length
    ? sentences.filter((text) => terms.some((term) => text.toLowerCase().includes(term)))
    : [];
  return (
    <div className="mt-3 space-y-4 rounded-xl border border-line bg-white/70 p-4">
      {releaseDetailGroups(milestone).map((group) => (
        <section key={group.title}>
          <h5 className="text-xs font-semibold text-ink">{highlightMatches(group.title, terms)}</h5>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
            {group.items.map((item) => (
              <li key={item}>{highlightMatches(item, terms)}</li>
            ))}
          </ul>
        </section>
      ))}
      {hasReleaseReadingGuide(milestone.id) && (
        <details open={matches.length ? true : undefined} className="border-t border-line pt-3">
          <summary className="w-fit cursor-pointer rounded-md text-[11px] font-semibold text-muted hover:text-forest focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest">
            Technical notes &amp; full history
          </summary>
          <ul className="mt-3 list-disc space-y-2 pl-4 text-[11px] leading-relaxed text-muted">
            {(matches.length ? matches : sentences).map((sentence, index) => (
              <li key={index}>{highlightMatches(sentence, terms)}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function WhatsNew() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [timelineSearch, setTimelineSearch] = useState("");
  const searchTerms = timelineSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filteredTimeline = releaseTimeline.filter((milestone) => {
    const text =
      `${milestone.date} ${new Date(`${milestone.date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} ${milestone.title} ${milestone.details} ${releaseDetailGroups(
        milestone,
      )
        .map((group) => `${group.title} ${group.items.join(" ")}`)
        .join(" ")} ${milestoneUpdates(milestone)
        .map((update) => `${update.title} ${update.description}`)
        .join(" ")}`.toLowerCase();
    return searchTerms.every((term) => text.includes(term));
  });
  const [hasNewRelease, setHasNewRelease] = useState(false);
  useEffect(() => {
    const check = () => {
      try {
        setHasNewRelease(localStorage.getItem(seenReleaseKey) !== currentRelease.version);
      } catch {
        setHasNewRelease(true);
      }
    };
    check();
    const onStorage = (event: StorageEvent) => {
      if (event.key === seenReleaseKey || event.key === null) check();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const openReleaseNotes = () => {
    if (!dialog.current) return;
    dialog.current.showModal();
    setTimelineSearch("");
    setHasNewRelease(false);
    try {
      writeBrowserStorage(seenReleaseKey, currentRelease.version);
    } catch {
      /* Keep the panel usable; the badge may return after reopening the app. */
    }
  };
  return (
    <>
      <button
        type="button"
        className="btn-theme inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold"
        onClick={openReleaseNotes}
      >
        What’s new
        {hasNewRelease && (
          <span className="rounded-full bg-[#f8eded] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-forest">
            New
          </span>
        )}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="whats-new-title"
        aria-describedby="whats-new-description"
        className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-3xl border border-line bg-[#f7f7f2] p-0 text-ink shadow-2xl backdrop:bg-black/45 backdrop:backdrop-blur-sm sm:w-[calc(100%-3rem)]"
      >
        <header className="relative overflow-hidden border-b border-line bg-white px-5 pb-7 pt-6 sm:px-8 sm:pb-8 sm:pt-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[40px] border-[#f8eded]"
          />
          <button
            type="button"
            aria-label="Close What’s new"
            className="btn-theme absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full border border-line bg-white text-muted"
            onClick={() => dialog.current?.close()}
          >
            <X size={16} />
          </button>
          <div className="relative pr-10">
            <p className="mb-5 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-forest">
              <Sparkles size={14} /> Routino updates
            </p>
            <h2 id="whats-new-title" className="text-3xl font-bold tracking-tight sm:text-4xl">
              A little better,
              <br />
              every day.
            </h2>
            <p
              id="whats-new-description"
              className="mt-3 max-w-sm text-sm leading-relaxed text-muted"
            >
              Recent improvements, at a glance. Explore the timeline below for the full story.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-lg bg-forest px-2.5 py-1 font-semibold text-white">
                Release {currentRelease.version}
              </span>
              <span className="text-muted">{currentRelease.date}</span>
            </div>
          </div>
        </header>
        <section className="px-4 py-5 sm:px-6 sm:py-6" aria-labelledby="release-highlights-title">
          <div className="mb-3 flex items-center justify-between px-1">
            <h3 id="release-highlights-title" className="text-xs font-semibold text-muted">
              Highlights{highlights.dateRange && ` · ${highlights.dateRange}`}
            </h3>
            <span className="text-[10px] text-muted">
              {highlights.count} {highlights.count === 1 ? "highlight" : "highlights"}
            </span>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {highlights.items.map((update, index) => {
              const Icon = updateIcons[index] || Sparkles;
              return (
                <li
                  key={update.title}
                  className="rounded-2xl border border-line bg-white p-4 sm:p-5"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#f8eded] text-forest">
                      <Icon size={17} strokeWidth={1.7} />
                    </span>
                    <span aria-hidden="true" className="text-[10px] font-medium text-muted">
                      0{index + 1}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold leading-snug">{update.title}</h4>
                  <p className="mt-2 text-xs leading-relaxed text-muted">{update.description}</p>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 flex items-start gap-2 px-1 text-[11px] leading-relaxed text-muted">
            <Check size={14} className="mt-0.5 shrink-0 text-forest" />
            These updates are included in the app version loaded on this device. This panel doesn’t
            check for newer deployments; refresh or reopen after an update.
          </p>
        </section>
        <section
          className="border-t border-line px-5 py-7 sm:px-8"
          aria-labelledby="product-timeline-title"
        >
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-forest">
            The journey so far
          </p>
          <h3 id="product-timeline-title" className="mt-2 text-2xl font-bold tracking-tight">
            From the first day to today.
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Product milestones from the repository history, grouped by development day. Dates
            describe development, not deployment.
          </p>
          <div className="mt-4">
            <label htmlFor="timeline-search" className="mb-2 block text-xs font-semibold text-ink">
              Search the timeline
            </label>
            <div className="flex items-center gap-2">
              <input
                id="timeline-search"
                type="search"
                value={timelineSearch}
                onChange={(event) => setTimelineSearch(event.target.value)}
                placeholder="Try notes, backup or sync"
                maxLength={200}
                className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-base text-ink placeholder:text-xs placeholder:font-normal placeholder:tracking-normal placeholder:text-muted/70 sm:text-sm focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
              />
              {timelineSearch && (
                <button
                  type="button"
                  className="btn-theme rounded-lg border border-line bg-white px-3 py-2 text-xs font-semibold"
                  onClick={() => setTimelineSearch("")}
                >
                  Clear
                </button>
              )}
            </div>
            <p role="status" aria-live="polite" className="mt-2 text-[11px] text-muted">
              {filteredTimeline.length} of {releaseTimeline.length} milestones
              {searchTerms.length ? " match your search" : " shown"}
            </p>
          </div>
          {!filteredTimeline.length && (
            <p className="mt-5 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
              No matching milestones. Try a different feature or date, or clear your search.
            </p>
          )}
          <ol className="relative mt-7 ml-1 border-l border-line">
            {filteredTimeline.map((milestone) => (
              <li key={milestone.id} className="relative pb-7 pl-6 last:pb-0">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[5px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-[#f7f7f2] ${milestone.date === releaseTimeline[releaseTimeline.length - 1].date ? "bg-forest" : "bg-[#c8b6ac]"}`}
                />
                <time
                  dateTime={milestone.date}
                  className="text-[10px] font-semibold uppercase tracking-wider text-muted"
                >
                  {highlightMatches(
                    new Date(`${milestone.date}T12:00:00Z`).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      timeZone: "UTC",
                    }),
                    searchTerms,
                  )}
                </time>
                <h4 className="mt-1 text-sm font-bold text-ink">
                  {highlightMatches(milestone.title, searchTerms)}
                </h4>
                {milestone.details.length > 380 ? (
                  <>
                    <ul className="mt-3 space-y-3">
                      {milestoneUpdates(milestone).map((update) => (
                        <li key={update.title}>
                          <h5 className="text-xs font-semibold text-ink">
                            {highlightMatches(update.title, searchTerms)}
                          </h5>
                          <p className="mt-1 text-xs leading-relaxed text-muted">
                            {highlightMatches(update.description, searchTerms)}
                          </p>
                        </li>
                      ))}
                      {!milestoneUpdates(milestone).length && (
                        <li className="text-xs leading-relaxed text-muted">
                          {timelineSummaries[milestone.date] ||
                            milestone.details.split(/(?<=\.)\s/)[0]}
                        </li>
                      )}
                    </ul>
                    <details
                      key={`${milestone.id}:${timelineSearch.trim()}`}
                      open={searchTerms.length > 0 ? true : undefined}
                      className="mt-3"
                    >
                      <summary className="w-fit cursor-pointer rounded-md text-[11px] font-semibold text-forest hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest">
                        Read more
                      </summary>
                      <TimelineDetails milestone={milestone} terms={searchTerms} />
                    </details>
                  </>
                ) : (
                  <>
                    <p className="mt-2 text-xs leading-relaxed text-muted">
                      {highlightMatches(milestone.details, searchTerms)}
                    </p>
                    {searchTerms.length > 0 && milestoneUpdates(milestone).length > 0 && (
                      <ul className="mt-3 space-y-3">
                        {milestoneUpdates(milestone).map((update) => (
                          <li key={update.title}>
                            <h5 className="text-xs font-semibold text-ink">
                              {highlightMatches(update.title, searchTerms)}
                            </h5>
                            <p className="mt-1 text-xs leading-relaxed text-muted">
                              {highlightMatches(update.description, searchTerms)}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </li>
            ))}
          </ol>
        </section>
        <footer className="sticky bottom-0 flex items-center justify-between gap-4 border-t border-line bg-white px-5 py-4 sm:px-8">
          <p className="text-[11px] text-muted">Your day, a little smoother.</p>
          <button
            type="button"
            className="btn-theme-primary inline-flex shrink-0 items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-xs font-semibold text-white"
            onClick={() => dialog.current?.close()}
          >
            Back to workspace <ArrowUpRight size={14} />
          </button>
        </footer>
      </dialog>
    </>
  );
}
