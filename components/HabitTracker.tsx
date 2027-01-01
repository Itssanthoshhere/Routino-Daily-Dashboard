"use client";
import { HabitQuickContext, type HabitPlanning } from "@/components/HabitPlanning";
import { habitActive, habitWeek } from "@/lib/habitTargets";
import {
  habitCheckInSummary,
  habitCounter,
  isTypingHabit,
  typingPracticeSummary,
} from "@/lib/habitCounter";
import { DaysSinceHabitControls } from "@/components/DaysSinceHabitControls";
import { TypingPracticeDialog } from "@/components/TypingPracticeDialog";
import { useLocalDay } from "@/hooks/useLocalDay";

import { useRef, useState } from "react";
import {
  Plus,
  Check,
  Flame,
  X,
  Pencil,
  Book,
  Footprints,
  Droplets,
  Dumbbell,
  Coffee,
  Sun,
  Heart,
  Brain,
  CheckCircle2,
  SlidersHorizontal,
  BarChart3,
} from "lucide-react";
import { Habit } from "@/types/dashboard";
import { HabitModal } from "@/components/HabitModal";
import { HabitsManagerModal } from "@/components/HabitsManagerModal";
import { WeeklyInsightsPanel } from "./WeeklyInsightsPanel";

export const HABIT_ICON_MAP: Record<string, React.ElementType> = {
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

type HabitTrackerProps = {
  habits: Habit[];
  onToggleHabit: (id: string) => void;
  onAddHabit: (name: string, icon?: string, planning?: HabitPlanning) => void;
  onUpdateHabit?: (id: string, updates: Partial<Habit>) => void;
  onDeleteHabit: (id: string) => void;
};

// Returns YYYY-MM-DD in local time
export function getLocalDateString(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function HabitTracker({
  habits,
  onToggleHabit,
  onAddHabit,
  onUpdateHabit,
  onDeleteHabit,
}: HabitTrackerProps) {
  const counterDate = useLocalDay();
  const practiceTrigger = useRef<HTMLButtonElement | null>(null);
  const [practiceHabitId, setPracticeHabitId] = useState<string | null>(null);
  const practiceHabit = habits.find((h) => h.id === practiceHabitId && !h.archived);
  const [showHabitModal, setShowHabitModal] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [showManagerModal, setShowManagerModal] = useState(false);
  const [showWeeklyInsights, setShowWeeklyInsights] = useState(false);

  const todayStr = getLocalDateString(counterDate);

  // Generate the last 7 days for the weekly mini progress bar
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(counterDate);
    d.setDate(d.getDate() - (6 - i));
    return {
      dateStr: getLocalDateString(d),
      dayLetter: new Intl.DateTimeFormat("en", { weekday: "narrow" }).format(d),
      isToday: i === 6,
    };
  });

  const handleOpenCreate = () => {
    setEditingHabit(null);
    setShowHabitModal(true);
  };

  const handleOpenEdit = (habit: Habit) => {
    setEditingHabit(habit);
    setShowHabitModal(true);
  };

  const handleSaveHabit = (
    data: HabitPlanning & {
      id?: string;
      name: string;
      icon?: string;
      streak?: number;
      completedDates?: string[];
    },
  ) => {
    if (data.id && onUpdateHabit) {
      onUpdateHabit(data.id, {
        target: data.target,
        pauses: data.pauses,
        completionNotes: data.completionNotes,
        name: data.name,
        icon: data.icon,
        streak: data.streak,
        ...(data.completedDates ? { completedDates: data.completedDates } : {}),
      });
    } else {
      onAddHabit(data.name, data.icon, {
        target: data.target,
        pauses: data.pauses,
        completionNotes: data.completionNotes,
      });
    }
    setShowHabitModal(false);
    setEditingHabit(null);
  };

  const activeHabits = habits.filter((h) => !h.archived);
  const dailyHabits = activeHabits.filter((h) => h.trackingMode !== "days-since");
  const completedTodayCount = dailyHabits.filter((h) => h.completedDates.includes(todayStr)).length;

  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-card sm:p-6 mb-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#fdf2f2] text-forest">
            <Flame size={16} />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[14px] font-semibold text-ink leading-tight">Habits & targets</h2>
              <span className="rounded-full bg-[#fdf2f2] px-2 py-0.5 text-[9px] font-bold text-forest">
                {completedTodayCount}/{dailyHabits.length} Done Today
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-muted">
              Small consistent daily wins build compound momentum
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setShowWeeklyInsights(!showWeeklyInsights)}
            title="Toggle weekly habit consistency insights"
            className={`flex items-center gap-1.5 rounded-xl border border-line px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              showWeeklyInsights
                ? "bg-forest text-white shadow-2xs"
                : "bg-[#fbfcf9] text-[#5c6960] hover:bg-[#f1f3ed] hover:text-ink"
            }`}
          >
            <BarChart3 size={13} />
            <span className="hidden sm:inline">
              {showWeeklyInsights ? "Hide Insights" : "Weekly Insights"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setShowManagerModal(true)}
            title="Open Habits Manager Modal"
            className="flex items-center gap-1.5 rounded-xl border border-line bg-[#fbfcf9] px-2.5 py-1.5 text-[11px] font-semibold text-[#5c6960] hover:bg-[#f1f3ed] hover:text-ink transition"
          >
            <SlidersHorizontal size={13} />
            <span className="hidden sm:inline">Manage</span>
          </button>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="flex items-center gap-1.5 rounded-xl border border-line bg-[#fbfcf9] px-3 py-1.5 text-[11px] font-semibold text-[#5c6960] hover:bg-[#f1f3ed] hover:text-ink transition"
          >
            <Plus size={13} /> Add Habit
          </button>
        </div>
      </div>

      {/* Habit Cards Grid */}
      <div
        className={`grid gap-3 ${
          activeHabits.length === 0
            ? "grid-cols-1"
            : activeHabits.length === 1
              ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
              : activeHabits.length === 2
                ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4"
                : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
        }`}
      >
        {activeHabits.map((habit) => {
          const typing = isTypingHabit(habit);
          const practice = typing ? typingPracticeSummary(habit, counterDate) : null;
          const daysSince = habit.trackingMode === "days-since";
          const checkIns = daysSince ? null : habitCheckInSummary(habit, todayStr);
          const week =
            !daysSince && !typing && habit.target?.frequency === "weekly"
              ? habitWeek(habit, todayStr)
              : null;
          const isDoneToday = daysSince
            ? habit.counterStartDate === todayStr
            : habit.completedDates.includes(todayStr);
          const IconComp = HABIT_ICON_MAP[habit.icon || "flame"] || Flame;

          return (
            <div
              key={habit.id}
              className={`group relative flex flex-col justify-between rounded-xl border p-3.5 transition-all duration-200 ${
                isDoneToday
                  ? "border-[#fecaca] bg-[#fffbfb] shadow-sm"
                  : "border-line bg-white hover:border-[#cbd5cc]"
              }`}
            >
              {/* Top row: Check toggle & Title */}
              <div className="flex items-start gap-2.5">
                {!typing && !daysSince && (
                  <button
                    type="button"
                    disabled={
                      !habitActive(habit, todayStr) && !habit.completedDates.includes(todayStr)
                    }
                    onClick={() => onToggleHabit(habit.id)}
                    aria-label={`Toggle habit ${habit.name}`}
                    className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-all ${
                      isDoneToday
                        ? "border-forest bg-forest text-white scale-110 shadow-sm"
                        : "border-[#d1d7ce] text-transparent hover:border-forest/60 bg-white"
                    }`}
                  >
                    <Check size={12} className={isDoneToday ? "opacity-100" : "opacity-0"} />
                  </button>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      onClick={() => handleOpenEdit(habit)}
                      title="Click to edit habit"
                      className={`cursor-pointer text-[12px] font-semibold truncate select-none hover:underline ${
                        isDoneToday ? "text-forest" : "text-ink"
                      }`}
                    >
                      {habit.name}
                    </span>
                    <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(habit)}
                        className="p-1 text-muted hover:text-ink rounded hover:bg-[#f1f3ed] transition"
                        aria-label={`Edit habit ${habit.name}`}
                        title="Edit habit"
                      >
                        <Pencil size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteHabit(habit.id)}
                        className="p-1 text-muted hover:text-[#c05746] rounded hover:bg-[#fef2f2] transition"
                        aria-label="Delete habit"
                        title="Delete habit"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-1 flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-start gap-1.5 rounded px-2 py-1 text-[9px] font-bold ${
                        typing
                          ? "bg-[#eef8f0] text-[#326345]"
                          : habit.streak > 0
                            ? "bg-[#fff7ed] text-[#c2410c]"
                            : "bg-[#f1f3ed] text-muted"
                      }`}
                    >
                      <IconComp
                        size={10}
                        className={`mt-0.5 shrink-0 ${!typing && habit.streak > 0 ? "fill-orange-500 text-orange-500" : ""}`}
                      />
                      <span className="min-w-0 leading-relaxed">
                        {daysSince || typing
                          ? habitCounter(habit, counterDate)
                          : `${checkIns!.total} total ${checkIns!.total === 1 ? "check-in" : "check-ins"}`}
                      </span>
                    </span>
                  </div>
                  {practice && (
                    <div className="mt-2 space-y-2">
                      <p className="text-[10px] text-muted">
                        This week: {practice.week} {practice.week === 1 ? "day" : "days"}{" "}
                        <span title="Monday through today">· Mon–Sun</span>
                      </p>
                      <button
                        type="button"
                        aria-pressed={isDoneToday}
                        title={
                          isDoneToday
                            ? "Undo today’s typing check-in"
                            : "Record typing practice for today"
                        }
                        disabled={!habitActive(habit, todayStr) && !isDoneToday}
                        onClick={() => onToggleHabit(habit.id)}
                        className="btn-theme inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-forest disabled:opacity-40"
                      >
                        <Check size={13} />
                        {isDoneToday ? "Practised today" : "Check in"}
                      </button>
                      {onUpdateHabit && (
                        <button
                          type="button"
                          onClick={(event) => {
                            practiceTrigger.current = event.currentTarget;
                            setPracticeHabitId(habit.id);
                          }}
                          className="btn-theme min-h-11 rounded-lg border border-line px-3 text-xs"
                        >
                          Practice tools
                        </button>
                      )}
                      {habit.target?.frequency === "weekly" && (
                        <p className="text-[10px] text-muted">
                          Weekly goal: {habitWeek(habit, todayStr).count}/
                          {habitWeek(habit, todayStr).required} eligible days
                        </p>
                      )}
                    </div>
                  )}
                  {checkIns && (
                    <div className="mt-2 space-y-1 text-[10px] text-muted">
                      {week && (
                        <p>
                          {week.excused
                            ? "Week paused"
                            : `${week.count}/${week.required} this week`}
                        </p>
                      )}
                      {habit.target?.frequency === "weekdays" && <p>Scheduled days</p>}
                      <p>
                        Current streak · {checkIns.streak} {checkIns.streakUnit}
                        {checkIns.streak === 1 ? "" : "s"}
                      </p>
                      <p>Last check-in · {checkIns.lastLabel || "None yet"}</p>
                      {onUpdateHabit && (
                        <button
                          type="button"
                          aria-label={`View history for ${habit.name}`}
                          onClick={() => handleOpenEdit(habit)}
                          className="btn-theme min-h-11 rounded-lg border border-line px-3 text-xs font-semibold text-forest"
                        >
                          View history
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {daysSince && onUpdateHabit && (
                <DaysSinceHabitControls
                  habit={habit}
                  today={todayStr}
                  onChange={(updates) => onUpdateHabit(habit.id, updates)}
                />
              )}
              {!daysSince && onUpdateHabit && (
                <HabitQuickContext
                  key={`${habit.id}:${todayStr}`}
                  habit={habit}
                  today={todayStr}
                  onChange={(updates) => onUpdateHabit(habit.id, updates)}
                />
              )}
              {/* Bottom row: Weekly 7-day mini progress dots */}
              {!daysSince && (
                <div className="mt-3 flex items-center justify-between border-t border-[#f1f3ed] pt-2">
                  <span className="text-[9px] font-medium text-[#929c93]">Past 7 days</span>
                  <div className="flex items-center gap-1">
                    {last7Days.map((day) => {
                      const completed = habit.completedDates.includes(day.dateStr);
                      return (
                        <span
                          key={day.dateStr}
                          title={`${day.dateStr}: ${completed ? "Done" : "Missed"}`}
                          className={`grid h-3.5 w-3.5 place-items-center rounded-sm text-[7px] font-bold transition-colors ${
                            completed
                              ? "bg-forest text-white"
                              : day.isToday
                                ? "border border-dashed border-[#c0cbbe] text-[#929c93]"
                                : "bg-[#edf0eb] text-[#a4aca2]"
                          }`}
                        >
                          {day.dayLetter}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Dashed "+ Add Habit" card when 1, 2, or 3 habits are present */}
        {activeHabits.length > 0 && activeHabits.length < 4 && (
          <button
            type="button"
            onClick={handleOpenCreate}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#dfe5dc] p-3 text-center hover:border-forest/40 hover:bg-[#fafbf8] transition group min-h-[92px]"
          >
            <span className="grid h-6 w-6 place-items-center rounded-lg bg-[#f1f3ed] text-[#5c6960] group-hover:bg-[#fdf2f2] group-hover:text-forest transition">
              <Plus size={13} />
            </span>
            <span className="text-[11px] font-semibold text-[#5c6960] group-hover:text-forest transition">
              Add habit
            </span>
            <span className="text-[9px] text-muted">Keep building momentum</span>
          </button>
        )}
      </div>

      {/* Collapsible 7-day Weekly Habit & Routine Insights */}
      {showWeeklyInsights && <WeeklyInsightsPanel habits={dailyHabits} />}

      {practiceHabit && onUpdateHabit && (
        <TypingPracticeDialog
          returnFocus={practiceTrigger.current}
          key={practiceHabit.id}
          habit={practiceHabit}
          today={todayStr}
          onChange={(updates) => onUpdateHabit(practiceHabit.id, updates)}
          onClose={() => setPracticeHabitId(null)}
        />
      )}
      {/* Habit Create / Edit Modal */}
      <HabitModal
        isOpen={showHabitModal}
        onClose={() => {
          setShowHabitModal(false);
          setEditingHabit(null);
        }}
        habit={editingHabit}
        onSaveHabit={handleSaveHabit}
        onDeleteHabit={onDeleteHabit}
      />

      {/* Habits Manager Modal (View, filter, manage, edit all habits in a modal) */}
      <HabitsManagerModal
        isOpen={showManagerModal}
        onClose={() => setShowManagerModal(false)}
        habits={habits}
        onUpdateHabit={onUpdateHabit}
        onToggleHabit={onToggleHabit}
        onEditHabit={(h) => {
          setShowManagerModal(false);
          handleOpenEdit(h);
        }}
        onAddNewHabit={() => {
          setShowManagerModal(false);
          handleOpenCreate();
        }}
        onDeleteHabit={onDeleteHabit}
      />
    </section>
  );
}
