"use client";

import { FocusPreferencesEditor, useFocusWorkspace } from "@/components/FocusWorkspace";
import { focusPreferences } from "@/lib/focusWorkspace";
import { localDay, taskDueDay } from "@/lib/taskDates";
import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Check, X } from "lucide-react";
import { DashboardEvent, Task } from "@/types/dashboard";
import { findFocusSlots, FocusSlot } from "@/lib/focusSlots";

type Props = {
  events: DashboardEvent[];
  tasks: Task[];
  onScheduleTask: (task: Task, slot: FocusSlot) => void | Promise<void>;
  onClose?: () => void;
};

export function FocusSlotFinder({ events, tasks, onScheduleTask, onClose }: Props) {
  const { records } = useFocusWorkspace();
  const preferences = useMemo(() => focusPreferences(records), [records]);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [duration, setDuration] = useState(30);
  const [now, setNow] = useState(() => new Date());
  const [reviewKey, setReviewKey] = useState("");
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [selectedTask, setSelectedTask] = useState(
    tasks.find((t) => !t.checked && !t.skipped)?.id || "",
  );
  const [selectedSlot, setSelectedSlot] = useState(0);

  const slots = useMemo(
    () => findFocusSlots(events, now, 7, duration, preferences),
    [events, now, duration, preferences],
  );
  const chosenSlot = slots[Math.min(selectedSlot, slots.length - 1)];
  const openTasks = tasks.filter(
    (task) =>
      !task.checked &&
      !task.skipped &&
      (!overdueOnly ||
        (!!taskDueDay(task.dueDate) && taskDueDay(task.dueDate)! < localDay(new Date()))),
  );

  const chosenTask = openTasks.find((task) => task.id === selectedTask);
  const selectionKey = JSON.stringify([chosenTask, chosenSlot, preferences, events]);
  const reviewing = !!chosenTask && !!chosenSlot && reviewKey === selectionKey;

  const format = (date: Date) =>
    new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);

  return (
    <div className="rounded-2xl border border-line bg-[#fbfcf8] p-4 sm:p-5 shadow-lg animate-in fade-in slide-in-from-top-2 duration-150">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CalendarClock size={17} className="text-forest" />
          <h3 className="font-semibold text-ink text-[13px]">Find focus time</h3>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-[#edf0e9] hover:text-ink transition cursor-pointer"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <p className="mt-1 text-[11px] text-muted">
        Calendar coverage may be incomplete. Suggestions use loaded events only, not guaranteed
        availability. Connected calendars are checked again before booking; availability can still
        change during creation.
      </p>

      {chosenTask?.estimatedMinutes && (
        <button
          type="button"
          disabled={saving}
          className="btn-theme mt-3 min-h-11 rounded-lg border border-line px-3 py-2 text-xs"
          onClick={() => {
            setDuration(chosenTask.estimatedMinutes!);
            setSelectedSlot(0);
            setReviewKey("");
          }}
        >
          Use task estimate · {chosenTask.estimatedMinutes} min
        </button>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Quick focus durations">
        {[15, 30, 60].map((minutes) => (
          <button
            key={minutes}
            type="button"
            aria-pressed={duration === minutes}
            disabled={saving}
            onClick={() => {
              setDuration(minutes);
              setSelectedSlot(0);
              setReviewKey("");
              setError("");
            }}
            className={`rounded-lg border px-3 py-2 text-[11px] font-medium ${duration === minutes ? "border-forest bg-[#eef5ee] text-forest" : "border-line bg-white text-ink"}`}
          >
            {minutes} min
          </button>
        ))}
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            setNow(new Date());
            setSelectedSlot(0);
            setReviewKey("");
            setError("");
          }}
          className="rounded-lg border border-line px-3 py-2 text-[11px] text-ink"
        >
          Refresh suggestions
        </button>
      </div>
      <FocusPreferencesEditor key={JSON.stringify(preferences)} />
      <label className="mt-3 flex items-center gap-2 text-[11px]">
        <input
          type="checkbox"
          checked={overdueOnly}
          onChange={(e) => {
            setOverdueOnly(e.target.checked);
            setSelectedTask("");
          }}
        />
        Suggest time for overdue tasks only
      </label>
      <p className="mt-1 text-[11px] text-muted">
        Choose a task and time, then approve the booking below. Task deadlines and repeat schedules
        stay unchanged.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-[11px] font-medium text-muted">
          Duration
          <select
            disabled={saving}
            value={duration}
            onChange={(e) => {
              setReviewKey("");
              setDuration(Number(e.target.value));
              setSelectedSlot(0);
            }}
            className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-2 text-xs text-ink outline-none focus:border-forest"
          >
            {Array.from(new Set([15, 25, 30, 45, 60, 90, duration]))
              .sort((a, b) => a - b)
              .map((value) => (
                <option key={value} value={value}>
                  {value} minutes
                </option>
              ))}
          </select>
        </label>

        <label className="text-[11px] font-medium text-muted">
          Task
          <select
            disabled={saving}
            value={selectedTask}
            onChange={(e) => {
              setSelectedTask(e.target.value);
              setReviewKey("");
            }}
            className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-2 text-xs text-ink outline-none focus:border-forest"
          >
            <option value="">Choose a task</option>
            {openTasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
        {slots.length ? (
          slots.map((slot, index) => (
            <button
              key={slot.start.toISOString()}
              type="button"
              disabled={saving}
              aria-pressed={Math.min(selectedSlot, slots.length - 1) === index}
              onClick={() => {
                setSelectedSlot(index);
                setReviewKey("");
              }}
              className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-[11px] transition cursor-pointer ${
                Math.min(selectedSlot, slots.length - 1) === index
                  ? "border-forest bg-[#eef5ee] font-medium"
                  : "border-line bg-white hover:bg-[#f5f7f2]"
              }`}
            >
              <span>
                {format(slot.start)} –{" "}
                {slot.end.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
              </span>
              {Math.min(selectedSlot, slots.length - 1) === index && (
                <Check size={14} className="text-forest shrink-0 ml-2" />
              )}
            </button>
          ))
        ) : (
          <p className="rounded-lg bg-white p-3 text-[11px] text-muted">
            No open block found for this duration in the next 7 days.
          </p>
        )}
      </div>

      {reviewing && (
        <div
          role="region"
          aria-label="Booking preview"
          className="mt-4 rounded-xl border border-forest/20 bg-white p-3 text-[11px]"
        >
          <p className="font-semibold text-ink">Review your focus session</p>
          <p className="mt-2 break-words text-ink">{chosenTask.title}</p>
          <p className="mt-1 text-muted">
            {format(chosenSlot.start)} –{" "}
            {chosenSlot.end.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} ·{" "}
            {chosenSlot.minutes} minutes
          </p>
          <p className="mt-1 text-muted">
            {Intl.DateTimeFormat().resolvedOptions().timeZone} · Primary Google Calendar
          </p>
          <p className="mt-2 text-muted">
            Approval creates a calendar event. Your task deadline and repeat schedule stay
            unchanged.
          </p>
          <button
            type="button"
            disabled={saving}
            onClick={() => setReviewKey("")}
            className="mt-2 font-semibold text-forest"
          >
            Back to suggestions
          </button>
        </div>
      )}
      <button
        type="button"
        disabled={saving || !openTasks.some((t) => t.id === selectedTask) || !slots.length}
        onClick={async () => {
          const task = openTasks.find((item) => item.id === selectedTask);
          if (task && chosenSlot) {
            if (chosenSlot.start.getTime() < Date.now()) {
              setNow(new Date());
              setReviewKey("");
              setError("That time has passed. Choose a refreshed suggestion.");
              return;
            }
            if (!reviewing) {
              setReviewKey(selectionKey);
              setError("");
              return;
            }
            setSaving(true);
            setError("");
            try {
              await onScheduleTask(task, chosenSlot);
            } catch (error) {
              setError(error instanceof Error ? error.message : "Could not schedule session");
            } finally {
              setSaving(false);
            }
          }
        }}
        className="mt-3.5 w-full rounded-xl bg-forest px-3.5 py-2.5 text-[11px] font-semibold text-white shadow-sm hover:bg-[#8b1116] transition disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
      >
        {saving
          ? "Checking calendars & scheduling…"
          : reviewing
            ? "Approve & schedule into Google Calendar"
            : "Review selected time"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-[11px] text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
