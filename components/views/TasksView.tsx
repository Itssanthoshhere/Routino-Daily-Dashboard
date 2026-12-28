"use client";
import { TaskDependencies } from "@/components/TaskDependencies";
import { DailyWorkload } from "@/components/DailyWorkload";
import { OpportunityBoard } from "@/components/OpportunityBoard";
import type { DashboardEvent } from "@/types/dashboard";
import { SectionSearchMatch } from "@/components/SectionSearchMatch";
import { sectionSearchMatches, taskSearchFields } from "@/lib/sectionSearch";
import { NoteSearchHighlight } from "@/components/NoteSearchHighlight";
import { workspaceScrollBehavior } from "@/lib/workspacePreferences";
import {
  inTaskInbox,
  normalizeTaskTags,
  taskTags,
  taskProjectGroups,
  type TaskBulkAction,
} from "@/lib/taskOrganization";
import { TaskBulkToolbar } from "@/components/TaskBulkToolbar";
import { TaskProjectsPanel } from "@/components/TaskProjectsPanel";
import { RecordDocuments } from "@/components/SubscriptionDocuments";
import { taskDueDay } from "@/lib/taskDates";
import { useAccountStorage } from "@/components/AccountStorage";

import { TaskFocusProgress } from "@/components/FocusWorkspace";
import { TaskActivityHistory } from "@/components/TaskActivityHistory";
import { TaskSnooze } from "@/components/TaskSnooze";
import { recurrenceLabel, type TaskRecurrence } from "@/lib/taskRecurrence";

import { useState, useMemo, useEffect } from "react";
import {
  ListTodo,
  Plus,
  Check,
  Circle,
  X,
  Search,
  Filter,
  AlertCircle,
  Trash2,
  ChevronDown,
  ChevronUp,
  CheckSquare,
  Plane,
  Clock,
  Calendar,
  ExternalLink,
} from "lucide-react";
import { Task } from "@/types/dashboard";
import { parseTaskQuickAdd, quickTaskContext, type TaskDetection } from "@/lib/taskQuickParse";
import { findTaskDuplicates, duplicateWarningKey } from "@/lib/taskDuplicates";
import { TaskDuplicateWarning } from "@/components/TaskDuplicateWarning";
import { TaskParsePreview } from "@/components/TaskParsePreview";
import { inferTaskCategory } from "@/lib/meeting";
import { renderLinkedText } from "@/lib/text-links";

type TasksViewProps = {
  onRenameProject?: (source: string, name: string, snapshot: string) => void;
  events?: DashboardEvent[];
  tasks: Task[];
  onBulkAction: (ids: string[], action: TaskBulkAction) => void;
  onUpdateTask: (id: string, updates: Partial<Task>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onRepeatAction?: (id: string, action: "skip" | "pause" | "resume") => void;
  onSnoozeTask?: (id: string, date: string) => void;
  onEditTask?: (task: Task) => void;
  onUpdateTaskRecurrence?: (id: string, recurrence: TaskRecurrence | undefined) => void;
  onAddTask: (task: Omit<Task, "id" | "checked" | "createdAt">) => void;
  onOpenTaskModal: () => void;
  onToggleSubTask?: (taskId: string, subtaskId: string) => void;
  highlightedTaskId?: string | null;
  taskOpenToken?: number;
  onOpenTask: (id: string) => void;
};

export function TasksView({
  events = [],
  tasks,
  onBulkAction,
  onUpdateTask,
  onRenameProject,
  onToggleTask,
  onDeleteTask,
  onEditTask,
  onSnoozeTask,
  onRepeatAction,
  onUpdateTaskRecurrence,
  onAddTask,
  onOpenTaskModal,
  onToggleSubTask,
  highlightedTaskId,
  taskOpenToken = 0,
  onOpenTask,
}: TasksViewProps) {
  const browserStore = useAccountStorage();
  const [tagFilter, setTagFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [captureInbox, setCaptureInbox] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<
    | "all"
    | "active"
    | "today"
    | "upcoming"
    | "priority"
    | "project"
    | "travel"
    | "completed"
    | "inbox"
  >("all");
  const [ignoredDetections, setIgnoredDetections] = useState<TaskDetection[]>([]);
  const [allowedDuplicate, setAllowedDuplicate] = useState<string | null>(null);
  const [quickTitle, setQuickTitle] = useState("");
  const [quickCategory, setQuickCategory] = useState<
    "work" | "personal" | "meeting" | "urgent" | "project" | "travel"
  >("work");
  const [hasUserChangedCategory, setHasUserChangedCategory] = useState(false);
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});
  const [savedViews, setSavedViews] = useState<string[]>([]);
  const [viewName, setViewName] = useState("");
  useEffect(() => {
    try {
      const value = JSON.parse(browserStore.getItem("routino_task_views") || "[]");
      if (Array.isArray(value)) setSavedViews(value.filter((item) => typeof item === "string"));
    } catch {}
  }, []);
  const saveView = () => {
    const name = viewName.trim();
    if (!name) return;
    const next = Array.from(new Set([...savedViews, name])).slice(-12);
    setSavedViews(next);
    setViewName("");
    try {
      browserStore.setItem("routino_task_views", JSON.stringify(next));
    } catch {}
  };

  const todayStr = new Intl.DateTimeFormat("en-CA").format(new Date());

  useEffect(() => {
    if (highlightedTaskId) {
      setSelectedFilter("all");
      setSearchQuery("");
      setTagFilter("");
      setProjectFilter("");
      setExpandedTasks((prev) => ({ ...prev, [highlightedTaskId]: true }));
      const timer = setTimeout(() => {
        const el = document.getElementById("task-row-" + highlightedTaskId);
        el?.scrollIntoView({ behavior: workspaceScrollBehavior(), block: "center" });
        el?.focus({ preventScroll: true });
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [highlightedTaskId, taskOpenToken]);

  const toggleExpand = (id: string) => {
    setExpandedTasks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const historyCount = tasks.filter((t) => t.checked).length;
  const skippedCount = tasks.filter((t) => t.skipped).length;
  const doneCount = tasks.filter((t) => t.checked && !t.skipped).length;
  const todayTasksCount = tasks.filter(
    (t) =>
      !t.checked &&
      !t.inbox &&
      (taskDueDay(t.dueDate)! === todayStr ||
        (!t.dueDate && t.meta.toLowerCase().includes("today"))),
  ).length;
  const upcomingTasksCount = tasks.filter(
    (t) => !t.checked && Boolean(t.dueDate && taskDueDay(t.dueDate)! > todayStr),
  ).length;
  const projectTasksCount = tasks.filter((t) => t.category === "project").length;
  const travelTasksCount = tasks.filter((t) => t.category === "travel").length;
  const progressPercent = tasks.length > 0 ? (doneCount / tasks.length) * 100 : 0;

  const handleTitleChange = (val: string) => {
    setQuickTitle(val);
    setAllowedDuplicate(null);
    setIgnoredDetections([]);
    if (!hasUserChangedCategory && val.trim().length > 0) {
      const detected = inferTaskCategory(val);
      setQuickCategory(detected);
    }
  };

  const parsedQuickTask = parseTaskQuickAdd(quickTitle, new Date(), ignoredDetections);

  const duplicates = findTaskDuplicates(parsedQuickTask.title, tasks);
  const warningKey = duplicateWarningKey(
    JSON.stringify([quickTitle, parsedQuickTask.title]),
    duplicates,
  );
  const duplicateAllowed = allowedDuplicate === warningKey;

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) {
      // If user clicks "+ Add" without entering a quick title, open the detailed task modal
      onOpenTaskModal();
      return;
    }

    if (!parsedQuickTask.title || (duplicates.length && !duplicateAllowed)) return;
    const finalCat = hasUserChangedCategory
      ? quickCategory
      : parsedQuickTask.category ||
        (ignoredDetections.includes("category") ? "work" : quickCategory);
    const catLabel =
      finalCat === "project"
        ? "Project"
        : finalCat === "travel"
          ? "Travel"
          : finalCat.charAt(0).toUpperCase() + finalCat.slice(1);

    onAddTask({
      title: parsedQuickTask.title,
      meta: quickTaskContext(parsedQuickTask, catLabel, captureInbox ? "Inbox" : "Today"),
      inbox: captureInbox && !parsedQuickTask.dueDate,
      tags: normalizeTaskTags(parsedQuickTask.tags),
      priority: parsedQuickTask.priority ?? finalCat === "urgent",
      category: finalCat,
      dueDate:
        parsedQuickTask.dueDate ||
        (captureInbox || ignoredDetections.includes("date") ? undefined : todayStr),
    });

    // Ensure the newly added task is visible in the filtered list
    if (
      selectedFilter === "completed" ||
      (selectedFilter === "priority" && finalCat !== "urgent") ||
      (selectedFilter === "project" && finalCat !== "project") ||
      (selectedFilter === "travel" && finalCat !== "travel")
    ) {
      setSelectedFilter("all");
    }

    setQuickTitle("");
    setAllowedDuplicate(null);
    setIgnoredDetections([]);
    setQuickCategory("work");
    setHasUserChangedCategory(false);
  };

  const filteredTasks = tasks.filter((t) => {
    if (tagFilter && !taskTags(t).includes(tagFilter)) return false;
    if (projectFilter && t.projectName?.trim().normalize("NFKC").toLowerCase() !== projectFilter)
      return false;
    const matchQuery = sectionSearchMatches(taskSearchFields(t), searchQuery);
    if (!matchQuery) return false;

    if (selectedFilter === "inbox") return inTaskInbox(t);
    if (selectedFilter === "active") return !t.checked;
    if (selectedFilter === "completed") return t.checked;
    if (selectedFilter === "priority") return t.priority;
    if (selectedFilter === "today")
      return (
        !t.checked &&
        !t.inbox &&
        (taskDueDay(t.dueDate)! === todayStr ||
          (!t.dueDate && t.meta.toLowerCase().includes("today")))
      );
    if (selectedFilter === "upcoming")
      return !t.checked && Boolean(t.dueDate && taskDueDay(t.dueDate)! > todayStr);
    if (selectedFilter === "project") return t.category === "project";
    if (selectedFilter === "travel") return t.category === "travel";
    return true;
  });

  const sortedTasks = useMemo(() => {
    return [...filteredTasks].sort((a, b) => {
      // Remaining (incomplete) tasks always on top
      if (!a.checked && b.checked) return -1;
      if (a.checked && !b.checked) return 1;

      // Secondary sorting for incomplete tasks: priority first, overdue first, due today next
      if (!a.checked && !b.checked) {
        if (a.priority && !b.priority) return -1;
        if (!a.priority && b.priority) return 1;

        const aOverdue = Boolean(a.dueDate && taskDueDay(a.dueDate)! < todayStr);
        const bOverdue = Boolean(b.dueDate && taskDueDay(b.dueDate)! < todayStr);
        if (aOverdue && !bOverdue) return -1;
        if (!aOverdue && bOverdue) return 1;

        const aToday = Boolean(taskDueDay(a.dueDate)! === todayStr);
        const bToday = Boolean(taskDueDay(b.dueDate)! === todayStr);
        if (aToday && !bToday) return -1;
        if (!aToday && bToday) return 1;
      }

      return 0;
    });
  }, [filteredTasks, todayStr]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center border-b border-line pb-5">
        <div>
          <h2 className="text-[20px] font-bold text-ink">Priorities & Tasks</h2>
          <p className="text-[12px] text-muted">
            Manage your daily intentions and track what matters today.
          </p>
        </div>
        <button
          onClick={onOpenTaskModal}
          className="flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-[12px] font-semibold text-white shadow-sm hover:bg-[#8b1116] transition self-start sm:self-auto"
        >
          <Plus size={14} /> Add Priority
        </button>
      </div>

      {/* Progress Card */}
      <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[14px] font-semibold text-ink">Daily Progress</h3>
            <p className="mt-0.5 text-[11px] text-muted">
              {doneCount} of {tasks.length} tasks completed ({Math.round(progressPercent)}%)
              {skippedCount ? ` · ${skippedCount} skipped` : ""}
            </p>
          </div>
          <span className="text-[22px] font-bold text-forest">{Math.round(progressPercent)}%</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#f0f2ed]">
          <div
            className="h-full rounded-full bg-forest transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Quick Add Bar */}
      <form
        onSubmit={handleQuickAdd}
        className="flex flex-col sm:flex-row gap-2 rounded-2xl border border-line bg-white p-2 shadow-sm focus-within:border-forest/50 focus-within:ring-2 focus-within:ring-forest/10 transition-all"
      >
        <input
          type="text"
          value={quickTitle}
          onChange={(e) => handleTitleChange(e.target.value)}
          placeholder="Try: Submit report tomorrow at 3pm !high #work"
          className="min-w-0 flex-1 bg-transparent px-3 text-[13px] text-ink outline-none placeholder:text-muted"
        />
        <div className="flex items-center gap-2">
          <select
            value={
              hasUserChangedCategory
                ? quickCategory
                : parsedQuickTask.category ||
                  (ignoredDetections.includes("category") ? "work" : quickCategory)
            }
            onChange={(e) => {
              setQuickCategory(
                e.target.value as "work" | "personal" | "meeting" | "urgent" | "project" | "travel",
              );
              setHasUserChangedCategory(true);
            }}
            className="flex-1 sm:flex-initial rounded-xl border border-line bg-[#fbfcf8] px-2.5 py-1.5 text-[11px] text-ink outline-none cursor-pointer hover:bg-[#f1f3ed] transition"
          >
            <option value="work">Work</option>
            <option value="project">Project / Product</option>
            <option value="travel">Travel / Flight</option>
            <option value="personal">Personal</option>
            <option value="meeting">Meeting</option>
            <option value="urgent">Urgent</option>
          </select>
          <button
            type="submit"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-forest px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-[#8b1116] transition cursor-pointer shadow-2xs active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            disabled={!!duplicates.length && !duplicateAllowed}
            title={quickTitle.trim() ? "Add task" : "Click to open task creation modal"}
          >
            <Plus size={13} /> Add
          </button>
        </div>
      </form>
      <label className="flex items-center gap-2 text-xs text-muted">
        <input
          type="checkbox"
          checked={captureInbox}
          onChange={(event) => setCaptureInbox(event.target.checked)}
        />
        Keep undated quick-adds in Task inbox
      </label>
      {quickTitle.trim() && (
        <TaskParsePreview
          text={quickTitle}
          parsed={parsedQuickTask}
          dismissed={!!ignoredDetections.length}
          onDismiss={(kind) => setIgnoredDetections((previous) => [...previous, kind])}
          onRestore={() => setIgnoredDetections([])}
        />
      )}

      <TaskDuplicateWarning
        onOpenTask={onOpenTask}
        tasks={duplicates}
        allowed={duplicateAllowed}
        onAllow={(allowed) => setAllowedDuplicate(allowed ? warningKey : null)}
      />

      <TaskDependencies tasks={tasks} onOpen={onOpenTask} />
      <DailyWorkload tasks={tasks} events={events} />
      <OpportunityBoard tasks={tasks} onOpen={onOpenTask} />
      <TaskProjectsPanel
        onRename={onRenameProject}
        tasks={tasks}
        onSelect={(project) => {
          setProjectFilter(project);
          setSelectedFilter("all");
          setSearchQuery("");
          setTagFilter("");
        }}
        onAdd={onOpenTaskModal}
      />
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <button
          className={`btn-theme rounded-lg border border-line px-3 py-2 ${selectedFilter === "inbox" ? "bg-forest text-white" : ""}`}
          onClick={() => setSelectedFilter("inbox")}
        >
          Task inbox ({tasks.filter(inTaskInbox).length})
        </button>
        <label>
          Tag
          <select
            aria-label="Filter task tag"
            className="ml-2 rounded-lg border border-line bg-white p-2"
            value={tagFilter}
            onChange={(event) => setTagFilter(event.target.value)}
          >
            <option value="">All tags</option>
            {Array.from(new Set(tasks.flatMap((task) => taskTags(task))))
              .sort()
              .map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
          </select>
        </label>
        <label>
          Project
          <select
            aria-label="Filter project group"
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
            className="ml-2 rounded-lg border border-line bg-white p-2"
          >
            <option value="">All projects</option>
            {taskProjectGroups(tasks).map((group) => (
              <option key={group.key} value={group.key}>
                {group.name}
              </option>
            ))}
          </select>
        </label>
        <button
          className="btn-theme rounded-lg border border-line p-2"
          onClick={() => {
            setSelectionMode(!selectionMode);
            setSelectedIds([]);
          }}
        >
          {selectionMode ? "Finish selecting" : "Select tasks"}
        </button>
      </div>
      {selectionMode && (
        <TaskBulkToolbar
          count={
            filteredTasks.filter(
              (task) => selectedIds.includes(task.id) && !task.checked && !task.skipped,
            ).length
          }
          onSelectVisible={() =>
            setSelectedIds(
              filteredTasks.filter((task) => !task.checked && !task.skipped).map((task) => task.id),
            )
          }
          onClear={() => setSelectedIds([])}
          onAction={(action) => {
            onBulkAction(
              filteredTasks
                .filter((task) => selectedIds.includes(task.id) && !task.checked && !task.skipped)
                .map((task) => task.id),
              action,
            );
            setSelectedIds([]);
          }}
        />
      )}
      {searchQuery.trim() && (
        <p role="status" className="text-xs text-muted">
          {filteredTasks.length} matching task{filteredTasks.length === 1 ? "" : "s"} · Current
          filters apply.{" "}
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="btn-theme-quiet min-h-10 rounded-lg px-2 underline"
          >
            Clear task search
          </button>
        </p>
      )}
      {/* Search and Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search tasks"
            maxLength={200}
            placeholder="Search tasks, projects or tags…"
            className="w-full rounded-xl border border-line bg-white pl-9 pr-3.5 py-2 text-[12px] text-ink outline-none focus:border-forest transition"
          />
        </div>

        <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-2 [&>button]:shrink-0 [&>div]:shrink-0 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <div className="flex items-center gap-1">
            <input
              aria-label="Saved task view name"
              value={viewName}
              onChange={(event) => setViewName(event.target.value)}
              placeholder="Save view…"
              className="w-24 rounded-lg border border-line bg-white px-2 py-1.5 text-[11px]"
            />
            <button
              type="button"
              onClick={saveView}
              className="btn-theme rounded-lg border border-line px-2 py-1.5 text-[11px]"
            >
              Save
            </button>
          </div>
          {savedViews.map((view) => (
            <button
              key={view}
              type="button"
              onClick={() => {
                setSearchQuery(view);
                setSelectedFilter("all");
              }}
              className="btn-theme rounded-xl border border-line bg-white px-3 py-1.5 text-[11px]"
            >
              {view}
            </button>
          ))}
          <button
            onClick={() => setSelectedFilter("all")}
            className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              selectedFilter === "all"
                ? "bg-forest text-white"
                : "bg-white border border-line text-muted hover:bg-[#f1f3ed]"
            }`}
          >
            All ({tasks.length})
          </button>
          <button
            onClick={() => setSelectedFilter("active")}
            className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              selectedFilter === "active"
                ? "bg-forest text-white"
                : "bg-white border border-line text-muted hover:bg-[#f1f3ed]"
            }`}
          >
            Active ({tasks.length - historyCount})
          </button>
          <button
            onClick={() => setSelectedFilter("today")}
            className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              selectedFilter === "today"
                ? "bg-forest text-white"
                : "bg-white border border-line text-muted hover:bg-[#f1f3ed]"
            }`}
          >
            Due Today ({todayTasksCount})
          </button>
          {upcomingTasksCount > 0 && (
            <button
              onClick={() => setSelectedFilter("upcoming")}
              className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                selectedFilter === "upcoming"
                  ? "bg-forest text-white"
                  : "bg-white border border-line text-muted hover:bg-[#f1f3ed]"
              }`}
            >
              Upcoming ({upcomingTasksCount})
            </button>
          )}
          {projectTasksCount > 0 && (
            <button
              onClick={() => setSelectedFilter("project")}
              className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                selectedFilter === "project"
                  ? "bg-[#7c3aed] text-white"
                  : "bg-white border border-[#ddd6fe] text-[#7c3aed] hover:bg-[#f5f3ff]"
              }`}
            >
              Projects ({projectTasksCount})
            </button>
          )}
          {travelTasksCount > 0 && (
            <button
              onClick={() => setSelectedFilter("travel")}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                selectedFilter === "travel"
                  ? "bg-[#0284c7] text-white"
                  : "bg-white border border-[#bae6fd] text-[#0284c7] hover:bg-[#f0f9ff]"
              }`}
            >
              <Plane size={11} /> Travel ({travelTasksCount})
            </button>
          )}
          <button
            onClick={() => setSelectedFilter("priority")}
            className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              selectedFilter === "priority"
                ? "bg-forest text-white"
                : "bg-white border border-line text-muted hover:bg-[#f1f3ed]"
            }`}
          >
            Priority
          </button>
          <button
            onClick={() => setSelectedFilter("completed")}
            className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              selectedFilter === "completed"
                ? "bg-forest text-white"
                : "bg-white border border-line text-muted hover:bg-[#f1f3ed]"
            }`}
          >
            History ({historyCount})
          </button>
        </div>
      </div>

      {/* Task List */}
      <div className="rounded-2xl border border-line bg-white shadow-card overflow-hidden">
        {sortedTasks.length === 0 ? (
          <div className="py-16 text-center">
            <ListTodo size={32} className="mx-auto text-muted/40 mb-3" />
            <p className="text-[13px] font-semibold text-ink">No tasks match your criteria</p>
            <p className="mt-1 text-[11px] text-muted">
              All clear! Add a new task above to get started.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#eff1ec]">
            {sortedTasks.map((task, idx) => {
              const hasSubtasks = Boolean(task.subtasks && task.subtasks.length > 0);
              const completedSubCount = task.subtasks?.filter((s) => s.completed).length || 0;
              const totalSubCount = task.subtasks?.length || 0;
              const isExpanded = expandedTasks[task.id];
              const blockedBy = (task.dependsOn || [])
                .map((id) => tasks.find((item) => item.id === id))
                .filter((item): item is Task => Boolean(item && !item.checked));
              const isFirstCompleted =
                task.checked &&
                (idx === 0 || !sortedTasks[idx - 1].checked) &&
                selectedFilter !== "completed";

              return (
                <div
                  key={task.id}
                  id={"task-row-" + task.id}
                  tabIndex={-1}
                  className={`transition duration-300 ${
                    task.id === highlightedTaskId
                      ? "ring-2 ring-forest/70 bg-[#f4f7ef] rounded-xl my-1 shadow-sm"
                      : ""
                  }`}
                >
                  {isFirstCompleted && (
                    <div className="bg-[#fafbf8] px-4 py-2 border-b border-[#eff1ec] flex items-center justify-between text-[10.5px] font-bold text-muted uppercase tracking-wider">
                      <span>
                        Completed / skipped ({sortedTasks.filter((t) => t.checked).length})
                      </span>
                    </div>
                  )}
                  <div className="group hover:bg-[#fbfcf9] transition">
                    <div className="flex flex-col items-stretch justify-between gap-3 p-4 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {selectionMode && (
                          <input
                            type="checkbox"
                            aria-label={`Select task: ${task.title}`}
                            disabled={task.checked || task.skipped}
                            checked={selectedIds.includes(task.id)}
                            onChange={(event) =>
                              setSelectedIds((previous) =>
                                event.target.checked
                                  ? [...previous, task.id]
                                  : previous.filter((id) => id !== task.id),
                              )
                            }
                          />
                        )}
                        <button
                          onClick={() => onToggleTask(task.id)}
                          aria-label={`${task.checked ? "Mark incomplete" : "Complete"}: ${task.title}`}
                          aria-pressed={task.checked}
                          className="grid h-11 w-11 shrink-0 place-items-center self-start rounded-xl hover:bg-forest/5 sm:h-5 sm:w-5"
                        >
                          <span
                            className={`grid h-5 w-5 place-items-center rounded-full border transition-all ${task.checked ? "border-forest bg-forest text-white" : "border-[#d6ddd4] text-transparent"}`}
                          >
                            {task.checked ? <Check size={12} /> : <Circle size={10} />}
                          </span>
                        </button>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-[13px] transition ${
                              task.checked ? "text-muted line-through" : "font-medium text-ink"
                            }`}
                          >
                            <NoteSearchHighlight text={task.title} query={searchQuery} />
                          </p>
                          <SectionSearchMatch
                            fields={taskSearchFields(task).filter(
                              (field) => field.label !== "Title",
                            )}
                            query={searchQuery}
                          />
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-muted">
                            <span>{task.meta}</span>
                            <TaskFocusProgress
                              taskId={task.id}
                              estimatedMinutes={task.estimatedMinutes}
                            />
                            {taskTags(task).includes("opportunity") && (
                              <span className="rounded bg-blue-50 px-2 py-0.5 text-blue-800">
                                {task.opportunityProgress?.stage || "To apply"}
                                {task.opportunityProgress?.followUpDate
                                  ? ` · Follow up ${task.opportunityProgress.followUpDate}`
                                  : ""}
                              </span>
                            )}
                            {inTaskInbox(task) && (
                              <span className="rounded bg-blue-50 px-2 py-0.5 text-blue-700">
                                Task inbox · undated
                              </span>
                            )}
                            {taskTags(task).map((tag) => (
                              <button
                                key={tag}
                                className="rounded-full bg-forest/5 px-2 py-0.5 text-forest hover:bg-forest/10"
                                onClick={() => setTagFilter(tag)}
                              >
                                #{tag}
                              </button>
                            ))}
                            {task.projectName && (
                              <span className="rounded bg-purple-50 px-2 py-0.5 text-purple-700">
                                {task.projectName}
                                {task.milestone ? ` · ${task.milestone}` : ""}
                              </span>
                            )}
                            {task.skipped && (
                              <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-800">
                                Skipped · not completed
                              </span>
                            )}
                            {task.recurrence && (
                              <span className="rounded bg-[#f0f2eb] px-2 py-0.5 font-semibold">
                                {recurrenceLabel(task.recurrence)}
                              </span>
                            )}
                            {!task.checked && onUpdateTaskRecurrence && (
                              <select
                                aria-label={`Repeat ${task.title}`}
                                className="max-w-32 rounded border border-line bg-white px-1 py-0.5 text-[10px]"
                                value={task.recurrence?.frequency || "none"}
                                onChange={(event) =>
                                  onUpdateTaskRecurrence(
                                    task.id,
                                    event.target.value === "none"
                                      ? undefined
                                      : {
                                          frequency: event.target
                                            .value as TaskRecurrence["frequency"],
                                          interval: 1,
                                          paused: task.recurrence?.paused,
                                          anchorDate: task.dueDate?.slice(0, 10),
                                        },
                                  )
                                }
                              >
                                <option value="none">Does not repeat</option>
                                <option value="daily">Daily</option>
                                <option value="weekdays">Weekdays</option>
                                <option value="weekly">Weekly</option>
                                <option value="monthly">Monthly</option>
                                <option value="yearly">Yearly</option>
                              </select>
                            )}
                            {!task.checked && onSnoozeTask && (
                              <TaskSnooze
                                title={task.title}
                                onSnooze={(date) => onSnoozeTask(task.id, date)}
                              />
                            )}
                            {task.recurrence && onRepeatAction && (
                              <>
                                {!task.checked && !task.recurrence.paused && (
                                  <button
                                    type="button"
                                    className="btn-theme-quiet rounded border border-line px-2 py-0.5"
                                    onClick={() => onRepeatAction(task.id, "skip")}
                                  >
                                    Skip this occurrence
                                  </button>
                                )}
                                {(!task.checked || task.recurrence.paused) && (
                                  <button
                                    type="button"
                                    className="btn-theme-quiet rounded border border-line px-2 py-0.5"
                                    onClick={() =>
                                      onRepeatAction(
                                        task.id,
                                        task.recurrence!.paused ? "resume" : "pause",
                                      )
                                    }
                                  >
                                    {task.recurrence.paused ? "Resume series" : "Pause series"}
                                  </button>
                                )}
                              </>
                            )}
                            {task.category && (
                              <span
                                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-bold uppercase text-[8px] ${
                                  task.category === "urgent"
                                    ? "bg-[#fce8e6] text-[#c05746]"
                                    : task.category === "project"
                                      ? "bg-[#f5f3ff] text-[#7c3aed] border border-[#ddd6fe]"
                                      : task.category === "travel"
                                        ? "bg-[#f0f9ff] text-[#0284c7] border border-[#bae6fd]"
                                        : task.category === "meeting"
                                          ? "bg-[#edf0ff] text-[#6d76b1]"
                                          : task.category === "personal"
                                            ? "bg-[#eaf3e9] text-[#648266]"
                                            : "bg-[#f1f2ee] text-[#808a81]"
                                }`}
                              >
                                {task.category === "travel" && <Plane size={9} />}
                                {task.category}
                              </span>
                            )}
                            {task.dueDate && (
                              <span
                                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-bold uppercase text-[8px] ${
                                  taskDueDay(task.dueDate)! < todayStr && !task.checked
                                    ? "bg-[#fef2f2] text-[#b91c1c] border border-[#fecaca]"
                                    : taskDueDay(task.dueDate)! === todayStr
                                      ? "bg-[#fffbeb] text-[#b45309] border border-[#fde68a]"
                                      : "bg-[#f8fafc] text-[#475569] border border-[#e2e8f0]"
                                }`}
                              >
                                <Clock size={8} />
                                {taskDueDay(task.dueDate)! < todayStr && !task.checked
                                  ? `Overdue (${task.dueDate})`
                                  : taskDueDay(task.dueDate)! === todayStr
                                    ? "Due Today"
                                    : `Due ${task.dueDate}`}
                              </span>
                            )}
                            {blockedBy.length > 0 && (
                              <span className="inline-flex rounded bg-amber-50 px-1.5 py-0.5 text-[8px] font-bold text-amber-800">
                                BLOCKED · {blockedBy.length} dependency
                                {blockedBy.length === 1 ? "" : "ies"}
                              </span>
                            )}
                            {hasSubtasks && (
                              <button
                                type="button"
                                onClick={() => toggleExpand(task.id)}
                                className="inline-flex items-center gap-1 rounded bg-[#f1f3ed] px-1.5 py-0.5 text-[9px] font-semibold text-[#5c6960] hover:bg-[#e2e6df] transition"
                              >
                                <CheckSquare size={10} />
                                {completedSubCount}/{totalSubCount} sub-steps
                                {isExpanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                              </button>
                            )}
                            {task.link && (
                              <a
                                href={task.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 rounded bg-[#f4f7ef] border border-forest/20 px-1.5 py-0.5 text-[9px] font-semibold text-forest hover:bg-[#ebf2e3] transition cursor-pointer"
                                title="Open original email"
                              >
                                <ExternalLink size={9} />
                                <span>Email</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {task.priority && !task.checked && (
                          <span className="rounded-md bg-[#fcf0e7] px-2 py-0.5 text-[9px] font-bold text-[#b4794e]">
                            PRIORITY
                          </span>
                        )}
                        {onEditTask && (
                          <button
                            onClick={() => onEditTask(task)}
                            aria-label={`Edit ${task.title}`}
                            className="rounded px-2 py-1.5 text-xs font-semibold text-muted hover:text-forest"
                          >
                            Edit
                          </button>
                        )}
                        <button
                          onClick={() => onDeleteTask(task.id)}
                          className="touch-action opacity-0 group-hover:opacity-100 p-1.5 text-muted hover:text-[#c05746] rounded transition"
                          aria-label="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {!!task.documents?.length && (
                      <div className="px-4 pb-3">
                        <RecordDocuments
                          recordName={task.title}
                          label="Attachments & reference links"
                          uploadLabel="Upload attachment"
                          documents={task.documents}
                          onChange={(documents) => onUpdateTask(task.id, { documents })}
                          disabled={false}
                          saveHint="Attachment references use task sync. Removing a reference retains the private file for recovery."
                        />
                      </div>
                    )}
                    {/* Expandable subtasks checklist */}
                    <TaskActivityHistory task={task} />
                    {hasSubtasks && isExpanded && (
                      <div className="bg-[#fafbf7] border-t border-[#f0f2eb] px-4 sm:px-12 py-2.5 space-y-1.5">
                        {task.subtasks!.map((st) => (
                          <div
                            key={st.id}
                            onClick={() => onToggleSubTask?.(task.id, st.id)}
                            className="flex items-center gap-2.5 py-1 text-[11px] cursor-pointer group/sub"
                          >
                            <span
                              className={`grid h-3.5 w-3.5 place-items-center rounded border transition ${
                                st.completed
                                  ? "border-forest bg-forest text-white"
                                  : "border-[#cfd6cd] bg-white group-hover/sub:border-forest"
                              }`}
                            >
                              {st.completed && <Check size={9} />}
                            </span>
                            <span
                              className={`transition flex-1 ${
                                st.completed ? "text-muted line-through" : "text-ink"
                              }`}
                            >
                              {renderLinkedText(st.title, st.link)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
