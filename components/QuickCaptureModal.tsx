"use client";
import { TimeAwayControl } from "./TimeAway";

import { useState, useRef, useEffect } from "react";
import {
  X,
  Zap,
  CheckSquare,
  StickyNote,
  PenTool,
  Sparkles,
  Check,
  Plane,
  Mic,
  Timer,
  Link2,
} from "lucide-react";
import { SavedLinkForm } from "@/components/SavedLinkForm";
import { QuickCaptureSettings } from "@/components/QuickCaptureSettings";
import { useWorkspacePreferences } from "@/components/WorkspacePreferences";
import {
  quickCaptureActions,
  quickCapturePreference,
  visibleQuickCaptureActions,
  type QuickCaptureAction,
} from "@/lib/quickCapturePreferences";
import type { Task, KeepNote, QuickLink } from "@/types/dashboard";
import { normalizeTaskTags } from "@/lib/taskOrganization";
import { inferTaskCategory } from "@/lib/meeting";

import { parseTaskQuickAdd, quickTaskContext, type TaskDetection } from "@/lib/taskQuickParse";
import { findTaskDuplicates, duplicateWarningKey } from "@/lib/taskDuplicates";
import { TaskDuplicateWarning } from "@/components/TaskDuplicateWarning";
import { TaskParsePreview } from "@/components/TaskParsePreview";

type CaptureType = QuickCaptureAction;
type Recognition = {
  start: () => void;
  stop: () => void;
  abort: () => void;
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

type QuickCaptureModalProps = {
  tasks: Task[];
  links: QuickLink[];
  onSaveLink: (link: QuickLink) => void;
  isOpen: boolean;
  onClose: () => void;
  onOpenTask: (id: string) => void;
  onOpenFocusTimer: () => void;
  onAddTask: (task: Task) => void;
  onAddNote: (note: Omit<KeepNote, "id" | "createdAt" | "updatedAt">) => void;
  onAppendScratchpad: (text: string) => void;
};

export function QuickCaptureModal({
  tasks,
  links,
  onSaveLink,
  isOpen,
  onClose,
  onOpenTask,
  onOpenFocusTimer,
  onAddTask,
  onAddNote,
  onAppendScratchpad,
}: QuickCaptureModalProps) {
  const { records } = useWorkspacePreferences();
  const availableActions = visibleQuickCaptureActions(quickCapturePreference(records));
  const firstAction = useRef(availableActions[0]);
  firstAction.current = availableActions[0];
  const [allowedDuplicate, setAllowedDuplicate] = useState<string | null>(null);
  const [captureInbox, setCaptureInbox] = useState(true);
  const [type, setType] = useState<CaptureType>("task");
  const [ignoredDetections, setIgnoredDetections] = useState<TaskDetection[]>([]);
  const [text, setText] = useState("");
  const [isPriority, setIsPriority] = useState<boolean | null>(null);
  const [manualCategory, setManualCategory] = useState<Task["category"] | null>(null);
  const [noteColor, setNoteColor] = useState<KeepNote["color"]>("default");
  const [savedSuccess, setSavedSuccess] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState("");
  useEffect(() => {
    if (!isOpen) {
      recognitionRef.current?.abort();
      setListening(false);
    }
    return () => {
      recognitionRef.current?.abort();
    };
  }, [isOpen]);
  const startVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const browser = window as typeof window & {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const Constructor = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Constructor) {
      setVoiceMessage(
        "Speech recognition is unavailable in this browser. You can still type your thought.",
      );
      return;
    }
    const recognition = new Constructor();
    recognitionRef.current = recognition;
    recognition.lang = navigator.language || "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join(" ")
        .trim();
      setText((previous) => [previous.trim(), transcript].filter(Boolean).join(" "));
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceMessage("Could not hear you. Check microphone permission and try again.");
    };
    recognition.onend = () => setListening(false);
    try {
      recognition.start();
      setListening(true);
      setVoiceMessage("");
    } catch {
      setVoiceMessage("Microphone could not start. Please try again.");
    }
  };

  useEffect(() => {
    if (isOpen) {
      setText("");
      setType(firstAction.current);
      setIgnoredDetections([]);
      setIsPriority(null);
      setManualCategory(null);
      setSavedSuccess(false);
      setAllowedDuplicate(null);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const actionsKey = availableActions.join(",");
  useEffect(() => {
    if (isOpen && !availableActions.includes(type) && !text.trim()) setType(firstAction.current);
  }, [isOpen, actionsKey, type, text]);
  const draftAction = !!text.trim() && type !== "focus" && !availableActions.includes(type);
  const displayedActions = draftAction ? [type, ...availableActions] : availableActions;
  const actionColumns =
    displayedActions.length === 1
      ? "grid-cols-1"
      : displayedActions.length === 2
        ? "grid-cols-2"
        : displayedActions.length === 3
          ? "grid-cols-2 sm:grid-cols-3"
          : displayedActions.length > 4
            ? "grid-cols-2 sm:grid-cols-3"
            : "grid-cols-2 sm:grid-cols-4";
  const actionIcons = {
    task: CheckSquare,
    note: StickyNote,
    scratchpad: PenTool,
    focus: Timer,
    link: Link2,
  };

  if (!isOpen) return null;

  const parsed = parseTaskQuickAdd(text, new Date(), ignoredDetections);
  const duplicates = findTaskDuplicates(parsed.title, tasks);
  const warningKey = duplicateWarningKey(JSON.stringify([text, parsed.title]), duplicates);
  const duplicateAllowed = allowedDuplicate === warningKey;
  const effectivePriority = isPriority ?? parsed.priority ?? false;
  const currentCategory: NonNullable<Task["category"]> =
    manualCategory ||
    parsed.category ||
    (text.trim()
      ? ignoredDetections.includes("category")
        ? "work"
        : inferTaskCategory(text.trim())
      : isPriority
        ? "urgent"
        : "work");

  const handleCapture = (e: React.FormEvent) => {
    e.preventDefault();
    if (type === "focus" || !text.trim() || (type === "task" && !parsed.title)) return;
    recognitionRef.current?.abort();

    if (type === "task") {
      if (duplicates.length && !duplicateAllowed) return;
      const catLabel =
        currentCategory === "project"
          ? "Project"
          : currentCategory === "travel"
            ? "Travel"
            : currentCategory.charAt(0).toUpperCase() + currentCategory.slice(1);
      onAddTask({
        id: "task-quick-" + Date.now(),
        title: parsed.title,
        meta: quickTaskContext(parsed, catLabel, captureInbox ? "Inbox" : "Today"),
        inbox: captureInbox && !parsed.dueDate,
        tags: normalizeTaskTags(parsed.tags),
        dueDate: parsed.dueDate,
        checked: false,
        priority: effectivePriority,
        category: currentCategory,
        createdAt: Date.now(),
      });
    } else if (type === "note") {
      onAddNote({
        title: text.trim().slice(0, 50),
        content: text.trim(),
        color: noteColor,
      });
    } else if (type === "scratchpad") {
      onAppendScratchpad(text.trim());
    }

    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      setAllowedDuplicate(null);
      onClose();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 backdrop-blur-sm p-4 pt-4 sm:pt-32 animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick capture"
        className="relative max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-9rem)] overflow-y-auto w-full max-w-lg rounded-2xl border border-line bg-[#fbfcf8] p-5 shadow-2xl animate-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-forest/10 text-forest">
              <Zap size={15} />
            </span>
            <div>
              <h3 className="text-[13px] font-bold text-ink">Quick Capture (Q)</h3>
              <p className="text-[10px] text-muted">Capture a thought or open your focus timer</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close quick capture"
            className="rounded-lg p-1 text-muted hover:bg-black/5 hover:text-ink transition cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Visible actions follow the synced layout. A hidden active draft remains reachable. */}
        <div
          role="group"
          aria-label="Quick Capture actions"
          className={`mt-3.5 grid ${actionColumns} gap-1 rounded-xl border border-black/5 bg-black/5 p-1 text-[11px] font-semibold`}
        >
          {displayedActions.map((id, index) => {
            const Icon = actionIcons[id];
            const label = quickCaptureActions.find((action) => action.id === id)!.label;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={type === id}
                className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-2 transition ${displayedActions.length === 3 && index === 2 ? "col-span-2 sm:col-span-1" : ""} ${type === id ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}
                onClick={() => {
                  if (id === "focus" || id === "link") {
                    recognitionRef.current?.abort();
                    setListening(false);
                  }
                  setType(id);
                }}
              >
                <Icon size={13} className="shrink-0 text-forest" aria-hidden="true" />
                <span>
                  {label}
                  {draftAction && id === type ? " · draft" : ""}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mb-3 rounded-xl border border-line p-2">
          <TimeAwayControl />
        </div>
        {draftAction && (
          <p className="mt-2 text-[10px] text-muted">
            This action is hidden in your layout. Its current draft stays available until you close
            or capture it.
          </p>
        )}
        {type === "link" ? (
          <section aria-label="Save a link" className="mt-4">
            {!text.trim() ? (
              <SavedLinkForm
                links={links}
                onCancel={onClose}
                onSave={(link) => {
                  onSaveLink(link);
                  onClose();
                }}
              />
            ) : (
              <>
                <p className="text-xs text-amber-800">
                  Your capture draft is still here. Switch back to save it, or clear it before
                  saving a link.
                </p>
                <button
                  type="button"
                  className="mt-3 min-h-11 rounded-lg border border-line px-3 py-2 text-xs"
                  onClick={() => setText("")}
                >
                  Clear capture draft
                </button>
              </>
            )}
          </section>
        ) : type === "focus" ? (
          <section
            aria-label="Quick Focus"
            className="mt-4 rounded-xl border border-line bg-white p-4"
          >
            <div className="flex items-center gap-2 text-forest">
              <Timer size={17} aria-hidden="true" />
              <h4 className="text-sm font-semibold">Make room for focus</h4>
            </div>
            <p className="mt-2 text-xs text-muted">
              Choose a duration in the focus timer. Nothing starts automatically.
            </p>
            {text.trim() && (
              <p className="mt-2 text-xs text-amber-800">
                Your capture draft is still here. Switch back to capture or clear it before opening
                Focus.
              </p>
            )}
            <button
              type="button"
              disabled={!!text.trim()}
              className="btn-theme-primary mt-3 rounded-lg bg-forest px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
              onClick={onOpenFocusTimer}
            >
              Open focus timer
            </button>
            {text.trim() && (
              <button
                type="button"
                className="btn-theme ml-2 rounded-lg border border-line px-3 py-2 text-xs"
                onClick={() => setText("")}
              >
                Clear capture draft
              </button>
            )}
          </section>
        ) : (
          <form onSubmit={handleCapture} className="mt-3.5 space-y-3">
            <button
              type="button"
              onClick={startVoice}
              aria-pressed={listening}
              className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs text-forest hover:bg-forest hover:text-white"
            >
              <Mic size={14} />
              {listening ? "Stop listening" : "Speak your thought"}
            </button>
            <p role="status" className="text-[10px] text-muted">
              {voiceMessage ||
                (listening
                  ? "Listening… your words will appear below."
                  : "Review your transcript before saving. Your browser may use its speech service to process audio.")}
            </p>
            <input
              ref={inputRef}
              aria-label="Capture text"
              type="text"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setAllowedDuplicate(null);
                setIgnoredDetections([]);
              }}
              placeholder={
                type === "task"
                  ? "What needs to get done? (Press Enter to save)..."
                  : type === "note"
                    ? "Jot note idea or snippet..."
                    : "Append to quick scratchpad..."
              }
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[13px] text-ink placeholder:text-muted/60 outline-none focus:border-forest shadow-2xs"
              autoFocus
            />

            {type === "task" && (
              <TaskParsePreview
                text={text}
                parsed={parsed}
                dismissed={!!ignoredDetections.length}
                onDismiss={(kind) => setIgnoredDetections((previous) => [...previous, kind])}
                onRestore={() => setIgnoredDetections([])}
              />
            )}

            {type === "task" && (
              <TaskDuplicateWarning
                onOpenTask={(id) => {
                  recognitionRef.current?.abort();
                  onClose();
                  onOpenTask(id);
                }}
                tasks={duplicates}
                allowed={duplicateAllowed}
                onAllow={(allowed) => setAllowedDuplicate(allowed ? warningKey : null)}
              />
            )}

            {type === "task" && (
              <label className="flex items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={captureInbox}
                  onChange={(event) => setCaptureInbox(event.target.checked)}
                />
                Keep undated captures in Task inbox
              </label>
            )}

            {/* Contextual Options */}
            <div className="flex items-center justify-between pt-1">
              {type === "task" ? (
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={effectivePriority}
                      onChange={(e) => setIsPriority(e.target.checked)}
                      className="rounded border-line text-forest focus:ring-forest cursor-pointer"
                    />
                    <span>High Priority</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-1">
                    {(["work", "personal", "project", "travel", "urgent"] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setManualCategory(cat)}
                        className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase transition cursor-pointer ${
                          currentCategory === cat
                            ? cat === "project"
                              ? "bg-[#7c3aed] text-white"
                              : cat === "travel"
                                ? "bg-[#0284c7] text-white"
                                : cat === "urgent"
                                  ? "bg-[#c05746] text-white"
                                  : "bg-forest text-white"
                            : "bg-black/5 text-muted hover:text-ink"
                        }`}
                      >
                        {cat === "travel" && <Plane size={9} />}
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              ) : type === "note" ? (
                <div className="flex items-center gap-1.5">
                  {(["default", "yellow", "green", "blue", "peach", "purple"] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNoteColor(c)}
                      className={`h-4 w-4 rounded-full border transition cursor-pointer ${
                        c === "yellow"
                          ? "bg-[#fef9c3]"
                          : c === "green"
                            ? "bg-[#ecfdf5]"
                            : c === "blue"
                              ? "bg-[#eff6ff]"
                              : c === "peach"
                                ? "bg-[#fff7ed]"
                                : c === "purple"
                                  ? "bg-[#faf5ff]"
                                  : "bg-white"
                      } ${noteColor === c ? "ring-2 ring-forest scale-110" : ""}`}
                    />
                  ))}
                </div>
              ) : (
                <span className="text-[10px] text-muted">
                  Will append to your Overview Scratchpad
                </span>
              )}

              <button
                type="submit"
                disabled={
                  !text.trim() ||
                  (type === "task" && (!parsed.title || (!!duplicates.length && !duplicateAllowed)))
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-1.5 text-[11px] font-bold text-white shadow-2xs hover:bg-[#8b1116] transition disabled:opacity-40 cursor-pointer"
              >
                {savedSuccess ? (
                  <>
                    <Check size={12} />
                    <span>Captured!</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={12} />
                    <span>Capture (Enter)</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
        <QuickCaptureSettings />
      </div>
    </div>
  );
}
