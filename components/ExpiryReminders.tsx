"use client";
import { BellRing, ChevronDown } from "lucide-react";
import { useState } from "react";
import type { AirtelData } from "@/types/airtel";
import type { Subscription } from "@/types/subscriptions";
import type { AssetRecords } from "@/types/assets";
import { unifiedReminders, type UnifiedReminder } from "@/lib/unifiedReminders";
import { isReminderSnoozed, type ReminderSnooze } from "@/lib/reminderSnooze";

export function ExpiryReminders({
  subscriptions,
  airtel,
  assets = {},
  snoozes = [],
  onOpen,
}: {
  subscriptions: Subscription[];
  airtel: AirtelData;
  assets?: AssetRecords;
  snoozes?: ReminderSnooze[];
  onOpen: (reminder: UnifiedReminder) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [daysAhead, setDaysAhead] = useState(30);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const reminders = unifiedReminders([], subscriptions, airtel, assets, today, daysAhead).filter(
    (item) =>
      ["renewal", "expiry", "warranty"].includes(item.kind) &&
      Math.round((Date.parse(item.date) - Date.parse(today)) / 86400000) >= -30 &&
      !isReminderSnoozed(snoozes, item.id, item.date, now.getTime()),
  );
  const overdue = reminders.filter((item) => item.date < today).length;
  return (
    <section className="mb-5 overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 sm:flex-nowrap sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-800">
            <BellRing size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-[13px] font-semibold text-ink">Renewals & warranties</h3>
            <p className="mt-0.5 text-[11px] text-muted">
              {reminders.length} {reminders.length === 1 ? "reminder" : "reminders"} ·{" "}
              {overdue ? `${overdue} overdue` : `Next ${daysAhead} days`}
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="renewal-list"
          onClick={() => setExpanded((value) => !value)}
          className="flex min-h-11 w-full shrink-0 items-center justify-center gap-2 sm:w-auto rounded-xl border border-line bg-[#fafbf8] px-3 py-2 text-[11px] font-semibold text-ink transition hover:border-forest/30 hover:text-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
        >
          <span>{expanded ? "Hide reminders" : "View reminders"}</span>
          <ChevronDown size={14} aria-hidden="true" className={expanded ? "rotate-180" : ""} />
        </button>
      </div>
      <div
        id="renewal-list"
        hidden={!expanded}
        className="border-t border-line bg-[#fafbf8] px-4 pb-4 sm:px-5"
      >
        <label className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          Show
          <select
            aria-label="Upcoming renewals period"
            className="min-h-11 max-w-full rounded-lg border border-line bg-white p-2"
            value={daysAhead}
            onChange={(e) => setDaysAhead(Number(e.target.value))}
          >
            {[7, 30, 90].map((days) => (
              <option key={days} value={days}>
                Next {days} days
              </option>
            ))}
          </select>
        </label>
        <p className="mt-2 text-xs text-muted">
          Your recharge expiry, subscription renewals and gadget warranties. Includes overdue dates
          from the last 30 days; snoozed reminders stay in the reminders inbox.
        </p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {reminders.map((reminder) => {
            const daysLeft = Math.round((Date.parse(reminder.date) - Date.parse(today)) / 86400000);
            return (
              <li key={reminder.id}>
                <button
                  type="button"
                  onClick={() => onOpen(reminder)}
                  className="min-h-11 w-full rounded-xl border border-line bg-white p-3 text-left text-xs transition hover:border-forest/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                >
                  <span className="break-words font-semibold">{reminder.title}</span>
                  <span className="ml-2 text-xs text-amber-800">
                    {daysLeft < 0
                      ? `${-daysLeft} ${daysLeft === -1 ? "day" : "days"} overdue`
                      : daysLeft === 0
                        ? "Today"
                        : `In ${daysLeft} ${daysLeft === 1 ? "day" : "days"}`}
                  </span>
                  <p className="mt-1 break-words text-[11px] leading-relaxed text-muted">
                    {reminder.date} · {reminder.kind} · {reminder.detail}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
        {!reminders.length && (
          <p className="mt-3 text-sm text-muted">
            No recorded renewals or warranties due in this period.
          </p>
        )}
      </div>
    </section>
  );
}
