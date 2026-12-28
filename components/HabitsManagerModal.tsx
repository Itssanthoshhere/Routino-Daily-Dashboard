"use client";
import { habitActive, habitPaused } from "@/lib/habitTargets";
import { DaysSinceHabitControls } from "@/components/DaysSinceHabitControls";
import { habitCounter, isTypingHabit, typingPracticeSummary } from "@/lib/habitCounter";
import { useLocalDay } from "@/hooks/useLocalDay";

import { useState } from "react";
import {
  X,
  Flame,
  Plus,
  Check,
  Pencil,
  Trash2,
  Sparkles,
  Trophy,
  Calendar,
  Book,
  Footprints,
  Droplets,
  Dumbbell,
  Coffee,
  Sun,
  Heart,
  Brain,
  CheckCircle2,
} from "lucide-react";
import { Habit } from "@/types/dashboard";
import { getLocalDateString } from "@/components/HabitTracker";

const iconMap: Record<string, React.ElementType> = {
  flame: Flame,
  book: Book,
  footprints: Footprints,
  droplets: Droplets,
  dumbbell: Dumbbell,
  coffee: Coffee,
  sun: Sun,
  heart: Heart,
  brain: Brain,
  check: CheckCircle2,
};

type HabitsManagerModalProps = {
  isOpen: boolean;
  onClose: () => void;
  habits: Habit[];
  onToggleHabit: (id: string) => void;
  onEditHabit: (habit: Habit) => void;
  onAddNewHabit: () => void;
  onDeleteHabit: (id: string) => void;
  onUpdateHabit?: (id: string, updates: Partial<Habit>) => void;
};

export function HabitsManagerModal({
  isOpen,
  onClose,
  habits,
  onToggleHabit,
  onEditHabit,
  onAddNewHabit,
  onDeleteHabit,
  onUpdateHabit,
}: HabitsManagerModalProps) {
  const counterDate = useLocalDay();
  const [archiveView, setArchiveView] = useState("active");
  const [filter, setFilter] = useState<"all" | "completed" | "pending">("all");
  const todayStr = getLocalDateString(counterDate);

  if (!isOpen) return null;

  const scopedHabits = habits.filter((h) =>
    archiveView === "archived" ? h.archived : !h.archived,
  );
  const dailyHabits = scopedHabits.filter((h) => h.trackingMode !== "days-since");
  const completedTodayCount = dailyHabits.filter((h) => h.completedDates.includes(todayStr)).length;

  const filteredHabits = scopedHabits.filter((h) => {
    const isDone = h.completedDates.includes(todayStr);
    if (filter === "completed") return h.trackingMode !== "days-since" && isDone;
    if (filter === "pending") return h.trackingMode !== "days-since" && !isDone;
    return true;
  });

  const completionRate =
    dailyHabits.length > 0 ? Math.round((completedTodayCount / dailyHabits.length) * 100) : 0;

  // Best streak calculation
  const bestStreak = dailyHabits.reduce((max, h) => Math.max(max, h.streak), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Manage habits"
        className="relative w-full max-w-2xl rounded-2xl border border-line bg-[#fbfcf8] p-4 sm:p-6 shadow-2xl max-h-[92dvh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-3 sm:pb-4 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <span className="grid h-9 w-9 sm:h-10 sm:w-10 place-items-center rounded-xl bg-[#fdf2f2] text-forest shadow-sm">
              <Flame size={18} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[15px] sm:text-[16px] font-semibold text-ink">
                  Daily Micro-Habits
                </h3>
                <span className="rounded-full bg-[#fdf2f2] px-2 py-0.5 text-[9px] sm:text-[10px] font-bold text-forest">
                  {completedTodayCount}/{dailyHabits.length} Done Today
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-muted">
                Track consistency, edit streaks, and establish compound daily momentum
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-[#edf0e9] hover:text-ink transition"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 py-3 sm:py-4 shrink-0">
          <div className="rounded-xl border border-line bg-white p-2.5 sm:p-3">
            <span className="text-[9px] sm:text-[10px] font-semibold text-muted uppercase">
              Today&apos;s Progress
            </span>
            <div className="mt-0.5 sm:mt-1 flex items-baseline gap-2">
              <span className="text-lg sm:text-xl font-bold text-ink">{completionRate}%</span>
              <span className="text-[10px] sm:text-[11px] text-muted">completion</span>
            </div>
          </div>
          <div className="rounded-xl border border-line bg-white p-2.5 sm:p-3">
            <span className="text-[9px] sm:text-[10px] font-semibold text-muted uppercase">
              Best saved streak
            </span>
            <div className="mt-0.5 sm:mt-1 flex items-baseline gap-2">
              <span className="text-lg sm:text-xl font-bold text-[#c2410c] flex items-center gap-1">
                <Flame size={15} className="fill-orange-500" /> {bestStreak}
              </span>
              <span className="text-[10px] sm:text-[11px] text-muted">days</span>
            </div>
          </div>
          <div className="rounded-xl border border-line bg-white p-2.5 sm:p-3">
            <span className="text-[9px] sm:text-[10px] font-semibold text-muted uppercase">
              Total Habits
            </span>
            <div className="mt-0.5 sm:mt-1 flex items-baseline gap-2">
              <span className="text-lg sm:text-xl font-bold text-ink">{scopedHabits.length}</span>
              <span className="text-[10px] sm:text-[11px] text-muted">
                {archiveView === "archived" ? "archived" : "active"}
              </span>
            </div>
          </div>
        </div>

        {/* Filter bar & Add button */}
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between pb-3 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setFilter("all")}
              className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${
                filter === "all"
                  ? "bg-forest text-white"
                  : "bg-white border border-line text-muted hover:bg-[#f1f3ed]"
              }`}
            >
              All ({scopedHabits.length})
            </button>
            <button
              onClick={() => setFilter("pending")}
              className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${
                filter === "pending"
                  ? "bg-forest text-white"
                  : "bg-white border border-line text-muted hover:bg-[#f1f3ed]"
              }`}
            >
              Pending ({dailyHabits.length - completedTodayCount})
            </button>
            <button
              onClick={() => setFilter("completed")}
              className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${
                filter === "completed"
                  ? "bg-forest text-white"
                  : "bg-white border border-line text-muted hover:bg-[#f1f3ed]"
              }`}
            >
              Completed ({completedTodayCount})
            </button>
          </div>

          <button
            onClick={onAddNewHabit}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-sm hover:bg-[#8b1116] transition self-start sm:self-auto"
          >
            <Plus size={13} /> Add Habit
          </button>
        </div>

        <label className="mb-3 block text-xs">
          Habit view
          <select
            aria-label="Habit archive filter"
            value={archiveView}
            onChange={(e) => setArchiveView(e.target.value)}
            className="ml-2 min-h-11 rounded-lg border border-line bg-white p-2"
          >
            <option value="active">Active habits</option>
            <option value="archived">Archived habits</option>
          </select>
        </label>
        {/* Habit items list */}
        <div className="space-y-2 pr-1">
          {filteredHabits.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-[12px] font-medium text-muted">
                {filter === "completed"
                  ? "No habits completed yet today. Start with a quick win!"
                  : filter === "pending"
                    ? "All habits completed today! Outstanding work! 🎉"
                    : "No habits tracked yet. Create your first micro-habit!"}
              </p>
            </div>
          ) : (
            filteredHabits.map((habit) => {
              const daysSince = habit.trackingMode === "days-since";
              const isDoneToday = daysSince
                ? habit.counterStartDate === todayStr
                : habit.completedDates.includes(todayStr);
              const IconComp = iconMap[habit.icon || "flame"] || Flame;

              return (
                <div
                  key={habit.id}
                  className={`flex flex-col items-stretch justify-between gap-3 rounded-xl sm:flex-row sm:items-center border p-3.5 transition ${
                    isDoneToday
                      ? "border-[#fecaca] bg-[#fffbfb]"
                      : "border-line bg-white hover:border-[#cbd5cc]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3 sm:flex-1">
                    {!daysSince && (
                      <button
                        type="button"
                        disabled={
                          habit.archived ||
                          (!habitActive(habit, todayStr) &&
                            !habit.completedDates.includes(todayStr))
                        }
                        onClick={() => onToggleHabit(habit.id)}
                        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-all ${
                          isDoneToday
                            ? "border-forest bg-forest text-white shadow-sm"
                            : "border-[#d1d7ce] text-transparent hover:border-forest/60 bg-white"
                        }`}
                      >
                        <Check size={13} className={isDoneToday ? "opacity-100" : "opacity-0"} />
                      </button>
                    )}

                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#f4f6f1] text-[#4d5b51]">
                      <IconComp size={16} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[13px] font-semibold truncate ${
                          isDoneToday ? "text-forest" : "text-ink"
                        }`}
                      >
                        {habit.name}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span
                          className={`inline-flex items-start gap-1.5 rounded px-2 py-1 text-[9px] font-bold ${
                            habit.streak > 0
                              ? "bg-[#fff7ed] text-[#c2410c]"
                              : "bg-[#f1f3ed] text-muted"
                          }`}
                        >
                          <Flame
                            size={10}
                            className={`mt-0.5 shrink-0 ${habit.streak > 0 ? "fill-orange-500 text-orange-500" : ""}`}
                          />
                          <span className="min-w-0 leading-relaxed">
                            {habitCounter(habit, counterDate)}
                            {isTypingHabit(habit) && (
                              <span className="block font-normal text-muted">
                                This week: {typingPracticeSummary(habit, counterDate).week} days ·
                                Current streak: {typingPracticeSummary(habit, counterDate).streak}{" "}
                                days
                              </span>
                            )}
                            {habitPaused(habit, todayStr) ? " · Paused today" : ""}
                          </span>
                        </span>
                        <span className="text-[10px] text-muted">
                          {!daysSince && `${habit.completedDates.length} total logged`}
                        </span>
                      </div>
                      {daysSince && !habit.archived && onUpdateHabit && (
                        <DaysSinceHabitControls
                          habit={habit}
                          today={todayStr}
                          onChange={(updates) => onUpdateHabit(habit.id, updates)}
                        />
                      )}
                    </div>
                  </div>

                  {/* Actions: Archive, Edit & Delete */}
                  <div className="flex shrink-0 flex-wrap items-center gap-1 sm:ml-3">
                    {onUpdateHabit && (
                      <button
                        type="button"
                        aria-label={`${habit.archived ? "Restore" : "Archive"} habit ${habit.name}`}
                        className="btn-theme min-h-11 rounded-lg border border-line px-2 text-[11px]"
                        onClick={() => onUpdateHabit(habit.id, { archived: !habit.archived })}
                      >
                        {habit.archived ? "Restore" : "Archive"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditHabit(habit)}
                      title="Edit Habit"
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-[11px] font-medium text-ink hover:bg-[#f1f3ed] hover:border-forest/40 transition"
                    >
                      <Pencil size={12} />
                      <span className="hidden sm:inline">Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHabit(habit.id)}
                      title="Delete Habit"
                      className="rounded-lg p-1.5 text-muted hover:bg-[#fef2f2] hover:text-[#c05746] transition"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-line pt-3 mt-3 flex items-center justify-between text-[11px] text-muted shrink-0">
          <span>Click checkboxes to log today&apos;s completion</span>
          <button
            onClick={onClose}
            className="rounded-xl px-3 py-1.5 font-medium text-ink hover:bg-[#f1f3ed] transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
