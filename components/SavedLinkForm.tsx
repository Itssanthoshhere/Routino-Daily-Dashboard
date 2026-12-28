"use client";
import { useSavedLinkTitle } from "@/hooks/useSavedLinkTitle";
import { sharedLinkDraft, type SharedLinkDraft } from "@/lib/sharedLink";
import { useState } from "react";
import type { QuickLink } from "@/types/dashboard";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
import { isSavedLinkRecord, readingTags } from "@/lib/noteOrganization";
import { duplicateSavedLink, savedLinkUrl } from "@/lib/savedLinks";

export function SavedLinkForm({
  links,
  initial,
  onSave,
  onCancel,
}: {
  links: QuickLink[];
  initial?: SharedLinkDraft;
  onSave: (link: QuickLink) => void;
  onCancel: () => void;
}) {
  const [url, setUrl] = useState(initial?.url || "");
  const { title, status: titleStatus, editTitle } = useSavedLinkTitle(url, initial?.title || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [tags, setTags] = useState("");
  const [reminderDate, setReminderDate] = useState("");
  const [error, setError] = useState("");
  const field =
    "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base sm:text-sm";
  const duplicate = savedLinkUrl(url)
    ? duplicateSavedLink(links.filter(isSavedLinkRecord), url)
    : undefined;
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = savedLinkUrl(url);
        if (!parsed) {
          setError("Enter a complete HTTP or HTTPS link without embedded credentials.");
          return;
        }
        if (reminderDate && !isSubscriptionDate(reminderDate)) {
          setError("Choose a valid reminder date.");
          return;
        }
        if (duplicate) {
          setError("This link is already in Saved for Later.");
          return;
        }
        onSave({
          id: `saved-${crypto.randomUUID()}`,
          title: title.trim() || parsed.hostname.replace(/^www\./, ""),
          url: parsed.href,
          subtitle: notes.trim(),
          savedAt: Date.now(),
          iconName: "link",
          available: true,
          readLater: true,
          readingStatus: "unread",
          read: false,
          readingTags: readingTags(tags),
          ...(reminderDate ? { readingReminderDate: reminderDate } : {}),
        });
      }}
    >
      <p className="text-xs leading-relaxed text-muted">
        Save a reel, post, video or article to review later. Links open in the original app or
        website; private posts still need access there.
      </p>
      <button
        type="button"
        className="btn-theme min-h-11 rounded-xl border border-line px-3 text-xs"
        onClick={async () => {
          try {
            const text = await navigator.clipboard.readText();
            const draft = sharedLinkDraft({ text });
            if (!draft) throw Error();
            setUrl(draft.url);
            if (!notes) setNotes(draft.notes);
            setError("");
          } catch {
            setError(
              "Clipboard access unavailable or no valid link found. Paste the link into the Link field.",
            );
          }
        }}
      >
        Paste copied link
      </button>
      <p className="text-[11px] text-muted">
        On iPhone: copy the link, then use Quick Capture → Save link. Share-sheet receiving depends
        on the installed browser.
      </p>
      <label className="block text-xs font-medium">
        Link
        <input
          autoFocus
          required
          type="url"
          maxLength={4000}
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            setError("");
          }}
          placeholder="https://www.instagram.com/reel/…"
          className={field}
        />
      </label>
      <label className="block text-xs font-medium">
        Title (optional)
        <input
          maxLength={200}
          value={title}
          onChange={(event) => editTitle(event.target.value)}
          placeholder="What did you save?"
          className={field}
        />
      </label>
      <p role="status" className="text-[11px] text-muted">
        {titleStatus === "loading"
          ? "Looking for a public page title…"
          : titleStatus === "suggested"
            ? "Suggested title — edit if needed."
            : titleStatus === "unavailable"
              ? "Title unavailable. Enter one, or save with the website name."
              : "For signed-in users, pasting a link looks up its public title."}
      </p>
      <label className="block text-xs font-medium">
        Why save this? (optional)
        <textarea
          maxLength={2000}
          rows={2}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="A reminder for later…"
          className={field}
        />
      </label>
      <label className="block text-xs font-medium">
        Tags (optional)
        <input
          maxLength={500}
          value={tags}
          onChange={(event) => setTags(event.target.value)}
          placeholder="learning, ideas, recipes"
          className={field}
        />
      </label>
      <label className="block text-xs font-medium">
        Remind me on (optional)
        <input
          type="date"
          value={reminderDate}
          onChange={(event) => setReminderDate(event.target.value)}
          className={field}
        />
      </label>
      <p className="text-[11px] leading-relaxed text-muted">
        Appears in Reminders on this date. Browser alerts require reminders enabled and Routino
        open; closed-app push is not supported. Leave blank for no reminder.
      </p>
      {duplicate && (
        <p role="status" className="text-xs text-amber-800">
          Already saved: {duplicate.title}. Find it in Saved for Later. Quick Links is managed
          separately.
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          disabled={!!duplicate}
          className="min-h-11 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          Save for later
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 rounded-xl border border-line px-4 py-2 text-xs"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
