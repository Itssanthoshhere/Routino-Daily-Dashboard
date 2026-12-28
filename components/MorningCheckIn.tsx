"use client";
import { useState } from "react";
import type { DashboardMail, Task } from "@/types/dashboard";
import {
  existingOpportunity,
  likelyOpportunity,
  opportunityLink,
  recentCheckInMail,
  type OpportunityDraft,
} from "@/lib/morningCheckIn";
const button =
  "transition-colors duration-150 hover:border-forest/40 hover:bg-[#fdf2f2] hover:text-[#8b1116] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:hover:border-line disabled:hover:bg-white disabled:hover:text-forest min-h-10 rounded-lg border border-line bg-white px-3 py-2 text-[11px] font-semibold text-forest";
export function MorningCheckIn({
  mail,
  tasks,
  onSave,
}: {
  mail: DashboardMail[];
  tasks: Task[];
  onSave: (draft: OpportunityDraft) => void;
}) {
  const [draft, setDraft] = useState<OpportunityDraft | null>(null);
  const [message, setMessage] = useState("");
  const recent = recentCheckInMail(mail);
  return (
    <section
      aria-label="Morning check-in"
      className="rounded-xl border border-line bg-[#fbfcf8] p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[13px] font-bold">Morning check-in</h3>
        <button
          type="button"
          className={button}
          onClick={() => {
            setDraft({
              title: "",
              source: "College Outlook",
              link: "https://outlook.office.com/mail/",
              deadline: "",
            });
            setMessage("");
          }}
        >
          Add role from Outlook
        </button>
      </div>
      <p className="mt-1 text-[11px] text-muted">
        Recent loaded Gmail · last 7 days. Hints are suggestions, not verified openings.
      </p>
      <nav
        aria-label="Morning message shortcuts"
        className="mt-3 grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:gap-2"
      >
        {[
          ["College Outlook", "https://outlook.office.com/mail/"],
          ["WhatsApp", "https://web.whatsapp.com/"],
          ["Instagram DMs", "https://www.instagram.com/direct/inbox/"],
        ].map(([label, url]) => (
          <a
            className={`${button} flex items-center justify-center px-1 text-center text-[10px] sm:px-3 sm:text-[11px]`}
            key={label}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {label} ↗
          </a>
        ))}
      </nav>
      <p className="mt-1 text-[10px] text-muted">External shortcuts · unread counts not checked.</p>
      <ul className="mt-3 divide-y divide-line">
        {recent.map((item) => {
          const link = opportunityLink(
            item.href || `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(item.id)}`,
          );
          const saved = existingOpportunity(
            { title: item.subject, source: "Gmail", link, deadline: "" },
            tasks,
          );
          return (
            <li key={item.id} className="py-2">
              <div className="flex flex-wrap items-center gap-2">
                {likelyOpportunity(item) && (
                  <span className="rounded bg-forest/10 px-2 py-0.5 text-[10px] font-semibold text-forest">
                    Possible opportunity
                  </span>
                )}
                <span className="min-w-0 break-words text-[10px] text-muted">{item.from}</span>
              </div>
              <a
                className="mt-1 block rounded break-words text-xs font-semibold transition-colors hover:text-forest hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2"
                href={link || "https://mail.google.com/"}
                target="_blank"
                rel="noopener noreferrer"
              >
                {item.subject || "Untitled message"} ↗
              </a>
              <p className="mt-1 line-clamp-1 break-words text-[11px] text-muted">{item.snippet}</p>
              <button
                type="button"
                disabled={!!saved}
                className={`${button} mt-2 disabled:opacity-60`}
                onClick={() => {
                  setDraft({ title: item.subject, source: "Gmail", link, deadline: "" });
                  setMessage("");
                }}
              >
                {saved ? "Already tracked" : "Save as opportunity"}
              </button>
            </li>
          );
        })}
      </ul>
      {!recent.length && (
        <p className="mt-3 text-xs text-muted">
          No recent Gmail messages in the loaded inbox. You can still review college Outlook or add
          a role manually.
        </p>
      )}
      {draft && (
        <form
          aria-label="Review opportunity"
          className="mt-3 space-y-2 rounded-xl border border-line bg-white p-3"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              onSave(draft);
              setDraft(null);
              setMessage(
                "Opportunity added to Tasks. Account sync follows your normal workspace save status.",
              );
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "Could not save opportunity.");
            }
          }}
        >
          <p className="text-xs font-semibold">Review before saving · {draft.source}</p>
          <label className="block text-[11px]">
            Role name
            <input
              required
              maxLength={200}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="mt-1 w-full min-w-0 rounded-lg border border-line p-2 text-xs"
            />
          </label>
          <label className="block text-[11px]">
            Source link
            <input
              required
              type="url"
              value={draft.link}
              onChange={(e) => setDraft({ ...draft, link: e.target.value })}
              className="mt-1 w-full min-w-0 rounded-lg border border-line p-2 text-xs"
            />
          </label>
          <label className="block text-[11px]">
            Application deadline (optional)
            <input
              type="date"
              value={draft.deadline}
              onChange={(e) => setDraft({ ...draft, deadline: e.target.value })}
              className="mt-1 w-full min-w-0 rounded-lg border border-line p-2 text-xs"
            />
          </label>
          <p className="text-[10px] text-muted">
            Creates an opportunity-tagged task only. Does not apply, send a message or change mail
            state.
          </p>
          <div className="flex gap-2">
            <button className={button} type="submit">
              Confirm save opportunity
            </button>
            <button
              className={button}
              type="button"
              onClick={() => {
                setDraft(null);
                setMessage("");
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {message && (
        <p role="status" className="mt-2 text-[11px]">
          {message}
        </p>
      )}
    </section>
  );
}
