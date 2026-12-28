"use client";

import { FocusGoalEditor, FocusHistory, useFocusWorkspace } from "@/components/FocusWorkspace";
import { useEffect, useRef, useState } from "react";
import {
  CalendarClock,
  ChevronDown,
  CheckCircle2,
  ArrowRight,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  Sparkles,
  Focus,
  CloudRain,
  Waves,
  Coffee,
  Trees,
  Plus,
  Minus,
} from "lucide-react";
import { playChime, playTick } from "@/lib/sound";
import { ambientSound, AmbientSoundType } from "@/lib/ambientSound";
import { FocusSlotFinder } from "@/components/FocusSlotFinder";
import { DashboardEvent, Task } from "@/types/dashboard";
import { FocusSlot } from "@/lib/focusSlots";

type FocusTimerModalProps = {
  isOpen: boolean;
  events?: DashboardEvent[];
  tasks?: Task[];
  onScheduleTask?: (task: Task, slot: FocusSlot) => void | Promise<void>;
  onClose: () => void;
  onCompleteTask?: (id: string) => void;
  onSessionComplete?: (minutes: number) => void;
};

const PRESETS = [
  { label: "Pomodoro", minutes: 25 },
  { label: "Deep Focus", minutes: 50 },
  { label: "Short Break", minutes: 5 },
  { label: "Long Break", minutes: 15 },
];

export function FocusTimerModal({
  isOpen,
  onClose,
  onSessionComplete,
  events = [],
  tasks = [],
  onScheduleTask,
  onCompleteTask,
}: FocusTimerModalProps) {
  const { records, save } = useFocusWorkspace();
  const session = useRef<{ id: string; taskId?: string; taskTitle: string; break: boolean } | null>(
    null,
  );
  const completed = useRef(false);
  const [finished, setFinished] = useState<{
    taskId?: string;
    taskTitle: string;
    minutes: number;
  } | null>(null);
  const [taskError, setTaskError] = useState("");
  const deadline = useRef<number | null>(null);
  const [retrySave, setRetrySave] = useState(0);
  const [taskId, setTaskId] = useState("");
  const [isBreak, setIsBreak] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [showFinder, setShowFinder] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState(25);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [ambientType, setAmbientType] = useState<AmbientSoundType>("off");
  const [intention, setIntention] = useState("Deep work & intentional focus");
  const [isCustomPreset, setIsCustomPreset] = useState(false);
  const [customMinutesInput, setCustomMinutesInput] = useState("45");
  const [volume, setVolume] = useState(0.4);

  // Always terminate ambient sound cleanly on unmount
  useEffect(() => {
    return () => {
      ambientSound.stop();
    };
  }, []);

  // When preset changes, update timer and stop previous sound
  useEffect(() => {
    setFinished(null);
    setTaskError("");
    setTimeLeft(selectedPreset * 60);
    session.current = null;
    completed.current = false;
    deadline.current = null;
    setIsRunning(false);
    ambientSound.stop();
  }, [selectedPreset]);

  // Handle ambient sound playback strictly linked to running state
  useEffect(() => {
    if (isRunning && ambientType !== "off") {
      ambientSound.start(ambientType);
    } else {
      ambientSound.stop();
    }
  }, [isRunning, ambientType]);

  // Instantly kill sound whenever modal is closed
  useEffect(() => {
    if (!isOpen) {
      ambientSound.stop();
      if (deadline.current)
        setTimeLeft(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
      deadline.current = null;
      setIsRunning(false);
    }
  }, [isOpen]);

  // Wall-clock countdown survives background-tab timer throttling.
  useEffect(() => {
    if (!isRunning) return;
    if (deadline.current === null) deadline.current = Date.now() + timeLeft * 1000;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline.current! - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (!remaining) {
        setIsRunning(false);
        deadline.current = null;
        ambientSound.stop();
      }
    };
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [isRunning, timeLeft]);

  useEffect(() => {
    if (timeLeft !== 0 || !session.current || completed.current) return;
    const current = session.current;
    try {
      if (!current.break) {
        if (!records.some((r) => r.id === current.id))
          save([
            ...records,
            {
              id: current.id,
              kind: "session",
              taskId: current.taskId,
              taskTitle: current.taskTitle,
              minutes: selectedPreset,
              completedAt: new Date().toISOString(),
            },
          ]);
        completed.current = true;
        setFinished({
          taskId: current.taskId,
          taskTitle: current.taskTitle,
          minutes: selectedPreset,
        });
        onSessionComplete?.(selectedPreset);
      }
      completed.current = true;
      if (soundEnabled) {
        try {
          playChime();
        } catch {}
      }
      setSaveError("");
    } catch {
      setSaveError("Session could not be saved. Keep this timer open and retry.");
    }
  }, [timeLeft, records, save, selectedPreset, onSessionComplete, soundEnabled, retrySave]);

  if (!isOpen) return null;

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const formattedTime = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  const totalSeconds = Math.max(1, selectedPreset * 60);
  const progressPercent = Math.min(
    100,
    Math.max(0, ((totalSeconds - timeLeft) / totalSeconds) * 100),
  );

  const handleClose = () => {
    if (deadline.current)
      setTimeLeft(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
    deadline.current = null;
    setIsRunning(false);
    ambientSound.stop();
    onClose();
  };

  const handleReset = () => {
    setFinished(null);
    setTaskError("");
    setSaveError("");
    setIsRunning(false);
    ambientSound.stop();
    setTimeLeft(selectedPreset * 60);
    session.current = null;
    completed.current = false;
    deadline.current = null;
  };

  const handleTogglePlay = () => {
    if (saveError) return;
    setFinished(null);
    setTaskError("");
    if (soundEnabled && !isRunning) {
      playTick();
    }
    if (!session.current || timeLeft === 0) {
      const task = tasks.find((t) => t.id === taskId);
      session.current = {
        id: crypto.randomUUID(),
        taskId: task?.id,
        taskTitle: task?.title || intention,
        break: isBreak,
      };
      completed.current = false;
      if (timeLeft === 0) setTimeLeft(selectedPreset * 60);
    }
    const nextRunning = !isRunning;
    if (!nextRunning) {
      if (deadline.current)
        setTimeLeft(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
      deadline.current = null;
    }
    setIsRunning(nextRunning);
    if (!nextRunning) {
      ambientSound.stop();
    }
  };

  const handleSelectAmbient = (type: AmbientSoundType) => {
    setAmbientType(type);
    if (type === "off") {
      ambientSound.stop();
    } else if (isRunning) {
      ambientSound.start(type);
    }
  };

  // Add minutes dynamically to current timer session (e.g. +5m, +10m)
  const handleAddMinutes = (additionalMinutes: number) => {
    setFinished(null);
    setTaskError("");
    setSaveError("");
    if (soundEnabled) playTick();
    const nextMinutes = Math.min(360, Math.max(1, selectedPreset + additionalMinutes));
    const additionalSeconds = (nextMinutes - selectedPreset) * 60;
    session.current = null;
    completed.current = false;
    deadline.current = null;
    setTimeLeft((prev) => prev + additionalSeconds);
    setSelectedPreset(nextMinutes);
  };

  // Set custom minutes directly
  const handleApplyCustomMinutes = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(customMinutesInput, 10);
    if (!isNaN(parsed) && parsed > 0 && parsed <= 360) {
      setFinished(null);
      setTaskError("");
      setSaveError("");
      setIsRunning(false);
      ambientSound.stop();
      setIsBreak(false);
      session.current = null;
      completed.current = false;
      deadline.current = null;
      setSelectedPreset(parsed);
      setTimeLeft(parsed * 60);
      setIsCustomPreset(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Focus timer"
        className="relative w-full max-w-md rounded-2xl border border-line bg-[#fbfcf8] p-5 sm:p-6 shadow-2xl max-h-[92dvh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-forest text-accent shadow-sm">
              <Focus size={16} />
            </span>
            <div>
              <h3 className="text-[15px] font-semibold text-ink">Focus Timer</h3>
              <p className="text-[11px] text-muted">A calm space for uninterrupted flow</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-white text-muted hover:text-ink transition"
            aria-label="Close"
          >
            <X size={17} />
          </button>
        </div>

        {!finished && (
          <>
            <label className="mt-4 block rounded-xl border border-line bg-white p-3 text-[11px] font-medium text-muted">
              Link focus to a task
              <select
                disabled={isRunning || !!session.current}
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-line bg-[#fbfcf8] px-3 py-2 text-xs font-medium text-ink disabled:opacity-60"
              >
                <option value="">Unassigned focus</option>
                {tasks
                  .filter((t) => !t.checked && !t.skipped)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
              </select>
            </label>
            {saveError && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                {saveError}
                <button
                  type="button"
                  className="ml-2 min-h-10 underline"
                  onClick={() => setRetrySave((n) => n + 1)}
                >
                  Retry
                </button>
              </p>
            )}
            {/* Preset Selector */}
            {onScheduleTask && (
              <div className="mt-3">
                <button
                  type="button"
                  aria-expanded={showFinder}
                  aria-controls="focus-calendar-suggestions"
                  onClick={() => setShowFinder(!showFinder)}
                  className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-forest/20 bg-white px-3.5 py-3 text-left text-[11px] font-semibold text-forest shadow-sm transition hover:border-forest/40 hover:bg-[#fdf2f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2"
                >
                  <CalendarClock size={18} className="shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1">Find focus time in Calendar</span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className={`shrink-0 transition-transform ${showFinder ? "rotate-180" : ""}`}
                  />
                </button>
                {showFinder && (
                  <div id="focus-calendar-suggestions" className="mt-3">
                    <FocusSlotFinder
                      events={events}
                      tasks={tasks}
                      onScheduleTask={async (task, slot) => {
                        await onScheduleTask(task, slot);
                        setShowFinder(false);
                        onClose();
                      }}
                      onClose={() => setShowFinder(false)}
                    />
                  </div>
                )}
              </div>
            )}
            <div className="mt-4 grid grid-cols-5 gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  onClick={() => {
                    setIsCustomPreset(false);
                    setFinished(null);
                    setTaskError("");
                    setSaveError("");
                    session.current = null;
                    completed.current = false;
                    deadline.current = null;
                    setIsRunning(false);
                    setTimeLeft(preset.minutes * 60);
                    setIsBreak(preset.label.includes("Break"));
                    setSelectedPreset(preset.minutes);
                  }}
                  className={`rounded-xl py-2 px-1 text-center text-[10px] font-medium transition ${
                    !isCustomPreset &&
                    selectedPreset === preset.minutes &&
                    isBreak === preset.label.includes("Break")
                      ? "bg-forest font-semibold text-white shadow-sm"
                      : "bg-white border border-line text-[#5c6960] hover:bg-[#f1f3ed]"
                  }`}
                >
                  <span className="block truncate">{preset.label}</span>
                  <span className="block text-[9px] opacity-75 mt-0.5">{preset.minutes}m</span>
                </button>
              ))}
              <button
                onClick={() => setIsCustomPreset(!isCustomPreset)}
                className={`rounded-xl py-2 px-1 text-center text-[10px] font-medium transition ${
                  isCustomPreset
                    ? "bg-forest font-semibold text-white shadow-sm"
                    : "bg-white border border-line text-[#5c6960] hover:bg-[#f1f3ed]"
                }`}
              >
                <span className="block truncate">Custom</span>
                <span className="block text-[9px] opacity-75 mt-0.5">{selectedPreset}m</span>
              </button>
            </div>

            {/* Custom Duration Input Form */}
            {isCustomPreset && (
              <form
                onSubmit={handleApplyCustomMinutes}
                className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-white p-2.5 animate-in fade-in"
              >
                <span className="text-[11px] font-semibold text-ink whitespace-nowrap">
                  Duration (minutes):
                </span>
                <input
                  type="number"
                  min="1"
                  max="360"
                  autoFocus
                  value={customMinutesInput}
                  onChange={(e) => setCustomMinutesInput(e.target.value)}
                  className="w-16 rounded-lg border border-line bg-[#fbfcf9] px-2 py-1 text-center text-[12px] font-bold text-ink outline-none focus:border-forest"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-forest px-3 py-1 text-[11px] font-semibold text-white shadow-sm hover:bg-[#8b1116] transition ml-auto"
                >
                  Set Timer
                </button>
              </form>
            )}

            {/* Circular Progress & Digital Display */}
            <div className="my-5 flex flex-col items-center">
              <div className="relative flex h-44 w-44 sm:h-48 sm:w-48 items-center justify-center">
                {/* SVG Progress Circle */}
                <svg className="h-full w-full -rotate-90 transform" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="44"
                    className="stroke-[#edf0ea]"
                    strokeWidth="6"
                    fill="transparent"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="44"
                    className="stroke-forest transition-all duration-500 ease-out"
                    strokeWidth="6"
                    strokeDasharray="276.46"
                    strokeDashoffset={276.46 - (276.46 * progressPercent) / 100}
                    strokeLinecap="round"
                    fill="transparent"
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="font-mono text-[34px] sm:text-[38px] font-bold tracking-tight text-ink">
                    {formattedTime}
                  </span>
                  <span className="mt-1 flex items-center gap-1 rounded-full bg-[#fdf2f2] px-2.5 py-0.5 text-[9px] sm:text-[10px] font-semibold text-forest">
                    <Sparkles size={11} />
                    {isRunning ? "FOCUSING" : timeLeft === 0 ? "DONE" : "READY"}
                  </span>
                </div>
              </div>

              {/* Quick Extend Minutes Buttons */}
              <div className="mt-4 flex items-center gap-2">
                <span className="text-[10px] font-semibold text-muted uppercase tracking-wider">
                  Add Time:
                </span>
                <button
                  type="button"
                  onClick={() => handleAddMinutes(1)}
                  className="rounded-lg border border-line bg-white px-2 py-1 text-[10px] font-semibold text-[#5c6960] hover:bg-[#f1f3ed] hover:text-ink transition"
                  title="Add 1 minute"
                >
                  +1m
                </button>
                <button
                  type="button"
                  onClick={() => handleAddMinutes(5)}
                  className="rounded-lg border border-line bg-white px-2.5 py-1 text-[10px] font-semibold text-forest hover:bg-[#fdf2f2] transition"
                  title="Add 5 minutes"
                >
                  +5m
                </button>
                <button
                  type="button"
                  onClick={() => handleAddMinutes(10)}
                  className="rounded-lg border border-line bg-white px-2.5 py-1 text-[10px] font-semibold text-forest hover:bg-[#fdf2f2] transition"
                  title="Add 10 minutes"
                >
                  +10m
                </button>
                <button
                  type="button"
                  onClick={() => handleAddMinutes(15)}
                  className="rounded-lg border border-line bg-white px-2.5 py-1 text-[10px] font-semibold text-forest hover:bg-[#fdf2f2] transition"
                  title="Add 15 minutes"
                >
                  +15m
                </button>
              </div>
            </div>
          </>
        )}
        {finished && (
          <section aria-label="Focus session complete" className="py-5 sm:py-6">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-forest">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>Session complete</span>
            </div>
            <h4 className="mt-3 text-2xl font-semibold tracking-tight text-ink">
              Time well spent.
            </h4>
            <p className="mt-2 break-words text-sm text-muted">{finished.taskTitle}</p>
            <div className="my-5 flex items-end gap-2 rounded-2xl border border-forest/10 bg-forest/5 p-5">
              <span className="text-5xl font-semibold tracking-tight text-forest">
                {finished.minutes}
              </span>
              <span className="pb-1 text-xs font-medium text-muted">
                {finished.minutes === 1 ? "minute" : "minutes"} of focus recorded
              </span>
            </div>
            <p className="text-xs font-medium text-ink">What’s next?</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-forest px-3 py-3 text-xs font-semibold text-white hover:opacity-90"
                onClick={() => {
                  handleReset();
                  setIsBreak(false);
                  if (
                    finished.taskId &&
                    !tasks.some((t) => t.id === finished.taskId && !t.checked && !t.skipped)
                  )
                    setTaskId("");
                }}
              >
                <span>Continue</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn-theme flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3 py-3 text-xs font-semibold"
                onClick={() => {
                  handleReset();
                  setSelectedPreset(5);
                  setTimeLeft(300);
                  setIsBreak(true);
                }}
              >
                <Coffee size={14} aria-hidden="true" />
                <span>Take a break</span>
              </button>
            </div>
            {finished.taskId && onCompleteTask && (
              <button
                type="button"
                disabled={!tasks.some((t) => t.id === finished.taskId && !t.checked && !t.skipped)}
                className="btn-theme mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white px-3 py-3 text-xs font-semibold disabled:opacity-40"
                onClick={() => {
                  try {
                    onCompleteTask(finished.taskId!);
                    setTaskError("");
                  } catch {
                    setTaskError(
                      "Task could not be completed. Check storage and the task status, then retry. Your focus session is kept.",
                    );
                  }
                }}
              >
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>Mark task complete</span>
              </button>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Continue prepares another session. Breaks are 5 minutes. Both wait for you to press
              Start.
            </p>
            <p className="mt-2 text-[10px] text-muted">
              Saved locally · check sync status for account delivery. Breaks don’t count as focus.
            </p>
            {taskError && (
              <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700">
                {taskError}
              </p>
            )}
          </section>
        )}
        <details className="my-3 rounded-xl border border-line bg-white p-3">
          <summary className="cursor-pointer text-xs font-medium text-muted">
            Intention & sound
          </summary>
          <div className="pt-3">
            {/* Current Intention */}
            <div className="mb-3 rounded-xl border border-line bg-white p-3">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
                Focus Intention
              </label>
              <input
                type="text"
                value={intention}
                onChange={(e) => setIntention(e.target.value)}
                placeholder="What are you focusing on?"
                className="mt-1 w-full bg-transparent text-[12px] font-medium text-ink outline-none placeholder:text-[#a0aaa1]"
              />
            </div>

            {/* Ambient Soundscapes */}
            <div className="mb-4 rounded-xl border border-line bg-white p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                  Ambient Soundscape
                </span>
                <span className="text-[10px] text-forest font-medium">
                  {ambientType === "off"
                    ? "Off"
                    : ambientType === "rain"
                      ? "Gentle Rain"
                      : ambientType === "forest"
                        ? "Forest Breeze"
                        : ambientType === "waves"
                          ? "Ocean Waves"
                          : ambientType === "cafe"
                            ? "Cozy Café"
                            : "Deep Brown Noise"}
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSelectAmbient("off")}
                  className={`rounded-lg py-1.5 px-2 text-[10px] font-medium transition cursor-pointer text-center ${
                    ambientType === "off"
                      ? "bg-[#f1f3ed] text-ink font-semibold"
                      : "text-muted hover:bg-[#fafbf8]"
                  }`}
                >
                  None
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectAmbient("rain")}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 px-2 text-[10px] font-medium transition cursor-pointer ${
                    ambientType === "rain"
                      ? "bg-[#edf3ff] text-[#4f76b8] font-semibold ring-1 ring-[#4f76b8]/30"
                      : "text-muted hover:bg-[#fafbf8]"
                  }`}
                >
                  <CloudRain size={12} /> Rain
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectAmbient("forest")}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 px-2 text-[10px] font-medium transition cursor-pointer ${
                    ambientType === "forest"
                      ? "bg-[#f0fdf4] text-[#16a34a] font-semibold ring-1 ring-[#16a34a]/30"
                      : "text-muted hover:bg-[#fafbf8]"
                  }`}
                >
                  <Trees size={12} /> Forest
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectAmbient("waves")}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 px-2 text-[10px] font-medium transition cursor-pointer ${
                    ambientType === "waves"
                      ? "bg-[#e8f7f5] text-[#2d7d74] font-semibold ring-1 ring-[#2d7d74]/30"
                      : "text-muted hover:bg-[#fafbf8]"
                  }`}
                >
                  <Waves size={12} /> Waves
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectAmbient("cafe")}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 px-2 text-[10px] font-medium transition cursor-pointer ${
                    ambientType === "cafe"
                      ? "bg-[#fdf2f8] text-[#be185d] font-semibold ring-1 ring-[#be185d]/30"
                      : "text-muted hover:bg-[#fafbf8]"
                  }`}
                >
                  <Coffee size={12} /> Café
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectAmbient("brown")}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 px-2 text-[10px] font-medium transition cursor-pointer ${
                    ambientType === "brown"
                      ? "bg-[#fbefe5] text-[#a17652] font-semibold ring-1 ring-[#a17652]/30"
                      : "text-muted hover:bg-[#fafbf8]"
                  }`}
                >
                  <Sparkles size={12} /> Noise
                </button>
              </div>

              {/* Volume Slider */}
              {ambientType !== "off" && (
                <div className="mt-2.5 flex items-center gap-2 border-t border-black/[0.04] pt-2 animate-in fade-in">
                  <span className="text-[10px] text-muted shrink-0">Volume</span>
                  <input
                    type="range"
                    min="0.05"
                    max="1"
                    step="0.05"
                    value={volume}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setVolume(val);
                      ambientSound.setVolume(val);
                    }}
                    className="w-full accent-forest h-1 bg-black/10 rounded-lg cursor-pointer"
                  />
                  <span className="text-[10px] text-muted w-7 text-right shrink-0">
                    {Math.round(volume * 100)}%
                  </span>
                </div>
              )}
            </div>
          </div>
        </details>
        {/* Controls */}
        {!finished && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-[11px] text-muted hover:text-ink transition"
              title="Toggle sound chime"
            >
              {soundEnabled ? <Volume2 size={14} className="text-forest" /> : <VolumeX size={14} />}
              <span className="text-[10px]">{soundEnabled ? "Sound On" : "Muted"}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={handleReset}
                className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-white text-muted hover:text-ink transition"
                title="Reset timer"
              >
                <RotateCcw size={16} />
              </button>
              <button
                onClick={handleTogglePlay}
                className="flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-[12px] font-semibold text-white shadow transition hover:bg-[#8b1116]"
              >
                {isRunning ? (
                  <>
                    <Pause size={15} /> Pause
                  </>
                ) : (
                  <>
                    <Play size={15} fill="white" />{" "}
                    {timeLeft === 0 ? "Restart" : isBreak ? "Start Break" : "Start Focus"}
                  </>
                )}
              </button>
            </div>
          </div>
        )}
        <FocusGoalEditor />
        <FocusHistory />
      </div>
    </div>
  );
}
