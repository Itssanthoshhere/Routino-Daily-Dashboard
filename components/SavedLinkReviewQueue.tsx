"use client";
import { SavedInstagramPreview } from "@/components/SavedInstagramPreview";
import { useEffect, useState } from "react";
import type { QuickLink } from "@/types/dashboard";
import { savedLinkUrl } from "@/lib/savedLinks";
type Session = {
  ids: string[];
  handled: string[];
  completed: number;
  kept: number;
  skipped: number;
  deadline: number | null;
};
export function SavedLinkReviewQueue({
  links,
  onReview,
  onActiveChange,
}: {
  links: QuickLink[];
  onReview: (link: QuickLink) => void;
  onActiveChange?: (active: boolean) => void;
}) {
  const [reviewNote, setReviewNote] = useState(""),
    [mode, setMode] = useState("five"),
    [session, setSession] = useState<Session | null>(null),
    [now, setNow] = useState(0);
  const active = !!session;
  useEffect(() => {
    onActiveChange?.(active);
  }, [active, onActiveChange]);
  useEffect(() => {
    if (!session?.deadline) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [session?.deadline]);
  const current = session?.ids
    .filter((id) => !session.handled.includes(id))
    .map((id) => links.find((link) => link.id === id))
    .find(Boolean);
  const expired = !!session?.deadline && now >= session.deadline;
  const finished = !!session && (!current || expired);
  const remaining = session?.deadline ? Math.max(0, Math.ceil((session.deadline - now) / 1000)) : 0;
  const button = "btn-theme min-h-11 rounded-lg border border-line bg-white px-3 py-2 text-xs";
  const start = () => {
    const time = Date.now();
    setNow(time);
    setSession({
      ids: (mode === "five" ? links.slice(0, 5) : links).map((link) => link.id),
      handled: [],
      completed: 0,
      kept: 0,
      skipped: 0,
      deadline: mode === "timed" ? time + 600000 : null,
    });
  };
  const advance = (action: "completed" | "kept" | "skipped") => {
    if (!session || !current || expired) return;
    if (session.deadline && Date.now() >= session.deadline) {
      setNow(Date.now());
      return;
    }
    if (action === "completed")
      onReview({ ...current, readingReviewNote: reviewNote.trim() || current.readingReviewNote });
    setReviewNote("");
    setSession((previous) =>
      previous
        ? {
            ...previous,
            handled: [...previous.handled, current.id],
            [action]: previous[action] + 1,
          }
        : null,
    );
  };
  return (
    <section
      className="mt-3 rounded-xl border border-line bg-white p-3 text-xs"
      aria-label="Saved link review queue"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">Review session</h3>
          <p className="mt-1 text-muted">A little time for what you saved.</p>
        </div>
        {session ? (
          <button
            type="button"
            className={button}
            onClick={() => {
              setReviewNote("");
              setSession(null);
            }}
          >
            Close review session
          </button>
        ) : (
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="saved-review-mode">
              Review session mode
            </label>
            <select
              id="saved-review-mode"
              className={button}
              value={mode}
              onChange={(event) => setMode(event.target.value)}
            >
              <option value="five">5 items</option>
              <option value="timed">10 minutes</option>
            </select>
            <button
              type="button"
              disabled={!links.length}
              className={`${button} disabled:opacity-50`}
              onClick={start}
            >
              Start review session
            </button>
          </div>
        )}
      </div>
      {session && (
        <div className="mt-3 space-y-3">
          <p role="status">
            {session.handled.length} of {session.ids.length} items reviewed
            {session.deadline
              ? ` · ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")} left`
              : ""}
          </p>
          <p className="text-muted">
            Uses unreviewed links in your filtered order at the start. Only Complete changes saved
            status. Keep for later and Skip leave it unchanged.
          </p>
          {finished ? (
            <div className="rounded-lg bg-[#f4f6f0] p-3">
              <h4 className="font-semibold">{expired ? "Time is up" : "Session finished"}</h4>
              <p className="mt-2">
                {session.completed} completed · {session.kept} kept for later · {session.skipped}{" "}
                skipped
              </p>
              <p className="mt-1 text-muted">
                Unfinished links remain saved. You can close this session and start another.
              </p>
            </div>
          ) : (
            current && (
              <div className="rounded-lg border border-line p-3">
                <h4 className="break-words font-semibold">{current.title}</h4>
                <p className="mt-2 break-words text-muted">{current.subtitle}</p>
                <label className="mt-3 block">
                  Optional review note
                  <textarea
                    aria-label="Session review note"
                    maxLength={2000}
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    className="mt-1 min-h-20 w-full rounded-xl border border-line bg-white p-2 text-base sm:text-xs"
                  />
                </label>
                <p className="mt-1 text-muted">
                  Saved only when you choose Complete. Skip and Keep discard this draft.
                </p>
                <SavedInstagramPreview
                  key={`${current.id}:${current.url}`}
                  url={current.url}
                  title={current.title}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {savedLinkUrl(current.url) && (
                    <a
                      href={savedLinkUrl(current.url)!.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={button}
                    >
                      Open original
                    </a>
                  )}
                  <button type="button" className={button} onClick={() => advance("completed")}>
                    Complete
                  </button>
                  <button type="button" className={button} onClick={() => advance("kept")}>
                    Keep for later
                  </button>
                  <button type="button" className={button} onClick={() => advance("skipped")}>
                    Skip
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </section>
  );
}
