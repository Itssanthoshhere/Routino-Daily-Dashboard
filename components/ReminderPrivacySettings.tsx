"use client";
import { useEffect, useState } from "react";
import {
  defaultReminderPrivacy,
  parseReminderPrivacy,
  reminderPrivacyKey,
} from "@/lib/browserReminderPrivacy";
import { writeBrowserStorage } from "@/lib/accountStorage";
export function ReminderPrivacySettings({ email }: { email?: string | null }) {
  const [draft, setDraft] = useState({ ...defaultReminderPrivacy }),
    [message, setMessage] = useState("");
  useEffect(() => {
    setDraft({ ...defaultReminderPrivacy });
    setMessage("");
    if (email)
      try {
        setDraft(parseReminderPrivacy(localStorage.getItem(reminderPrivacyKey(email))));
      } catch {
        setMessage("Could not load browser settings.");
      }
  }, [email]);
  return (
    <details className="mt-3 rounded-lg border border-line p-3 text-xs">
      <summary className="min-h-8 cursor-pointer font-semibold">
        Quiet hours & private notification text
      </summary>
      <label className="mt-2 flex min-h-11 items-center gap-2">
        <input
          type="checkbox"
          checked={draft.quiet}
          onChange={(e) => setDraft({ ...draft, quiet: e.target.checked })}
        />
        Use quiet hours
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label>
          Quiet hours start
          <input
            aria-label="Quiet hours start"
            type="time"
            value={draft.start}
            onChange={(e) => setDraft({ ...draft, start: e.target.value })}
            className="mt-1 min-h-11 w-full rounded-lg border border-line p-2"
          />
        </label>
        <label>
          Quiet hours end
          <input
            aria-label="Quiet hours end"
            type="time"
            value={draft.end}
            onChange={(e) => setDraft({ ...draft, end: e.target.value })}
            className="mt-1 min-h-11 w-full rounded-lg border border-line p-2"
          />
        </label>
      </div>
      <label className="mt-2 flex min-h-11 items-center gap-2">
        <input
          type="checkbox"
          checked={draft.privateText}
          onChange={(e) => setDraft({ ...draft, privateText: e.target.checked })}
        />
        Hide names in browser notifications
      </label>
      <p className="mt-1 text-[10px] text-muted">
        Local time on this device. Equal start/end means quiet all day. Quiet alerts are not marked
        delivered; still-eligible items can alert later while Routino is open. In-app reminders stay
        available. These settings do not enable notifications.
      </p>
      <button
        type="button"
        disabled={!email}
        className="btn-theme mt-2 min-h-11 rounded-lg border border-line px-3"
        onClick={() => {
          if (!email) return;
          try {
            if (
              !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.start) ||
              !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.end)
            ) {
              setMessage("Choose valid start and end times.");
              return;
            }
            writeBrowserStorage(reminderPrivacyKey(email), JSON.stringify(draft));
            window.dispatchEvent(new Event("routino:reminder-settings"));
            setMessage("Notification privacy saved on this browser.");
          } catch {
            setMessage("Could not save notification privacy.");
          }
        }}
      >
        Save notification privacy
      </button>
      <p role="status" className="mt-2">
        {message}
      </p>
    </details>
  );
}
