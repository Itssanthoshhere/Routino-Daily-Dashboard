"use client";
import { isManualTrackerRecords, type ManualTrackerRecords } from "@/lib/manualTrackers";

import { RestoreChanges } from "@/components/RestoreChanges";
import { buildRestorePreview, restoreFingerprint } from "@/lib/restorePreview";
import { workspaceValidationError } from "@/lib/workspaceValidation";
import { AccessibleDisplaySettings, OverviewSettings } from "@/components/WorkspacePreferences";
import type { WorkspacePreference } from "@/lib/workspacePreferences";
import type { SubscriptionBudget } from "@/lib/subscriptionPlanning";
import type { FocusRecord } from "@/lib/focusWorkspace";
import type { TaskTemplate } from "@/lib/taskTemplates";
import { DocumentStorageManager } from "@/components/DocumentStorageManager";
import { CalendarColorManager } from "@/components/CalendarColorManager";
import { BrowserReminderSettings } from "@/components/BrowserReminders";
import { KEYBOARD_SHORTCUTS } from "@/lib/keyboardShortcuts";

import { useState, useRef, useEffect, useMemo } from "react";
import {
  X,
  Settings,
  Download,
  Upload,
  Volume2,
  Trash2,
  ExternalLink,
  Timer,
  Cloud,
  Database,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  Keyboard,
} from "lucide-react";
import {
  estimateWorkspaceExportBytes,
  formatWorkspaceExportSize,
  requestWorkspaceExport,
  serializeBackupData,
} from "@/lib/backupFreshness";
import { appConfig } from "@/lib/config";
import { Task, DashboardEvent, QuickLink, Habit, KeepNote } from "@/types/dashboard";
import { RecycleBin } from "@/components/RecycleBin";
import { SyncHealth } from "@/components/SyncHealth";
import { ExternalBackups } from "@/components/ExternalBackups";
import { WorkspaceBackups } from "@/components/WorkspaceBackups";
import { OutlookConnectionCard } from "@/components/OutlookConnectionCard";

import { isSubscriptionList } from "@/lib/subscriptionValidation";
import { isAirtelData } from "@/lib/airtelValidation";
import type { AirtelData } from "@/types/airtel";
import type { Subscription } from "@/types/subscriptions";

type PreferencesModalProps = {
  workspacePreferences?: WorkspacePreference[];
  subscriptionBudgets?: SubscriptionBudget[];
  focusRecords?: FocusRecord[];
  taskTemplates?: TaskTemplate[];
  openDataToken?: number;
  subscriptions?: Subscription[];
  manualTrackerRecords?: ManualTrackerRecords;
  airtel?: AirtelData;
  isOpen: boolean;
  onClose: () => void;
  focusMinutes: number;
  onUpdateFocusMinutes: (mins: number) => void;
  tasks: Task[];
  customEvents: DashboardEvent[];
  quickLinks: QuickLink[];
  habits?: Habit[];
  notes?: KeepNote[];
  onImportData: (data: {
    workspacePreferences?: WorkspacePreference[];
    subscriptionBudgets?: SubscriptionBudget[];
    focusRecords?: FocusRecord[];
    taskTemplates?: TaskTemplate[];
    tasks?: Task[];
    customEvents?: DashboardEvent[];
    quickLinks?: QuickLink[];
    habits?: Habit[];
    subscriptions?: Subscription[];
    manualTrackerRecords?: ManualTrackerRecords;
    airtel?: AirtelData;
    notes?: KeepNote[];
    focusMinutes?: number;
    soundEnabled?: boolean;
  }) => boolean | void;
  onClearCompletedTasks: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  userEmail?: string | null;
  onSyncDatabase?: () => Promise<boolean>;
  isSyncing?: boolean;
  coreSaveError?: boolean;
  trackerSyncStatus?: string;
  trackerSavedAt?: string | null;
  lastSyncedAt?: string | null;
  dbSource?: string;
  onOutlookChange?: () => void;
};

export function PreferencesModal({
  workspacePreferences,
  subscriptionBudgets,
  focusRecords,
  taskTemplates,
  openDataToken = 0,
  isOpen,
  onClose,
  focusMinutes,
  onUpdateFocusMinutes,
  tasks,
  customEvents,
  quickLinks,
  habits,
  notes,
  subscriptions,
  airtel,
  manualTrackerRecords,
  onImportData,
  onClearCompletedTasks,
  soundEnabled,
  onToggleSound,
  userEmail,
  onSyncDatabase,
  isSyncing = false,
  lastSyncedAt,
  coreSaveError,
  trackerSyncStatus,
  trackerSavedAt,
  dbSource = "Local Cache",
  onOutlookChange,
}: PreferencesModalProps) {
  const [activeTab, setActiveTab] = useState<"general" | "data" | "shortcuts" | "about">("general");
  useEffect(() => {
    if (openDataToken) setActiveTab("data");
  }, [openDataToken]);
  const [copiedStatus, setCopiedStatus] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const exportAccount = useRef(userEmail?.trim().toLowerCase() || null);
  exportAccount.current = userEmail?.trim().toLowerCase() || null;
  useEffect(() => {
    setExportMessage("");
    setCopiedStatus(false);
  }, [userEmail, isOpen]);
  const [syncSuccessToast, setSyncSuccessToast] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [importReview, setImportReview] = useState<{
    name: string;
    data: Parameters<PreferencesModalProps["onImportData"]>[0];
    baseline: string;
    account?: string | null;
  } | null>(null);
  const [importConfirmed, setImportConfirmed] = useState(false);
  const [importError, setImportError] = useState("");
  const importGeneration = useRef(0);
  const currentImportData = {
    manualTrackerRecords,
    workspacePreferences,
    subscriptionBudgets,
    focusRecords,
    taskTemplates,
    focusMinutes,
    soundEnabled,
    tasks,
    customEvents,
    quickLinks,
    habits,
    notes,
    subscriptions,
    airtel,
  };
  const exportSize = useMemo(
    () =>
      isOpen
        ? estimateWorkspaceExportBytes(serializeBackupData(currentImportData), appConfig.name)
        : 0,
    [
      isOpen,
      manualTrackerRecords,
      workspacePreferences,
      subscriptionBudgets,
      focusRecords,
      taskTemplates,
      focusMinutes,
      soundEnabled,
      tasks,
      customEvents,
      quickLinks,
      habits,
      notes,
      subscriptions,
      airtel,
    ],
  );
  const importBaseline = restoreFingerprint(currentImportData);
  useEffect(() => {
    setImportConfirmed(false);
  }, [importBaseline]);
  useEffect(() => {
    importGeneration.current++;
    setImportReview(null);
    setImportConfirmed(false);
    setImportError("");
  }, [userEmail, isOpen]);

  if (!isOpen) return null;

  // Export all workspace data to a JSON file
  const handleExportData = async () => {
    if (exportBusy) return;
    const owner = exportAccount.current;
    setExportBusy(true);
    setExportMessage("");
    try {
      const tracked = await requestWorkspaceExport(
        currentImportData,
        owner,
        appConfig.name,
        () => exportAccount.current === owner,
      );
      if (exportAccount.current !== owner) return;
      setCopiedStatus(true);
      setExportMessage(
        tracked
          ? "Download requested. Check your downloads. Export history updated on this device."
          : "Download requested, but export history could not be saved. Check your downloads; freshness was not updated.",
      );
      setTimeout(() => setCopiedStatus(false), 2500);
    } catch (failure) {
      if (exportAccount.current === owner)
        setExportMessage(failure instanceof Error ? failure.message : "Export could not start.");
    } finally {
      setExportBusy(false);
    }
  };

  // Import workspace data from a JSON file
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = "";
    setImportError("");
    setImportConfirmed(false);
    setImportReview(null);
    if (file.size > 10 * 1024 * 1024) {
      setImportError("Choose a workspace JSON backup under 10 MB.");
      return;
    }
    const generation = ++importGeneration.current;
    const reader = new FileReader();
    reader.onload = (event) => {
      if (generation !== importGeneration.current) return;
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data)) {
          if (
            parsed.data.manualTrackerRecords !== undefined &&
            !isManualTrackerRecords(parsed.data.manualTrackerRecords)
          )
            throw new Error("Invalid manual tracker records");
          if (parsed.data.airtel !== undefined && !isAirtelData(parsed.data.airtel))
            throw new Error("Invalid Airtel records");
          if (
            parsed.data.subscriptions !== undefined &&
            !isSubscriptionList(parsed.data.subscriptions)
          ) {
            throw new Error("Invalid subscription data");
          }
          const imported = {
            workspacePreferences: parsed.data.workspacePreferences,
            subscriptionBudgets: parsed.data.subscriptionBudgets,
            focusRecords: parsed.data.focusRecords,
            taskTemplates: parsed.data.taskTemplates,
            tasks: parsed.data.tasks,
            customEvents: parsed.data.customEvents,
            quickLinks: parsed.data.quickLinks,
            habits: parsed.data.habits,
            notes: parsed.data.notes,
            subscriptions: parsed.data.subscriptions,
            airtel: parsed.data.airtel,
            manualTrackerRecords: parsed.data.manualTrackerRecords,
            focusMinutes: parsed.data.focusMinutes,
            soundEnabled: parsed.data.soundEnabled,
          };
          const supported = Object.fromEntries(
            Object.entries(imported).filter(([, value]) => value !== undefined),
          );
          if (!Object.keys(supported).length)
            throw new Error("No supported workspace records in this backup.");
          const invalid = workspaceValidationError(supported);
          if (invalid) throw new Error(invalid);
          setImportReview({
            name: file.name,
            data: supported,
            baseline: importBaseline,
            account: userEmail,
          });
        } else throw new Error("Choose a Routino workspace JSON backup.");
      } catch (error) {
        setImportError(error instanceof Error ? error.message : "Invalid workspace backup file.");
      }
    };
    reader.onerror = () => setImportError("Could not read the backup file. Nothing was restored.");
    reader.readAsText(file);
  };

  const handleManualSync = async () => {
    if (!onSyncDatabase) return;
    try {
      const saved = await onSyncDatabase();
      setSyncSuccessToast(saved);
      setTimeout(() => setSyncSuccessToast(false), 3000);
    } catch {
      // Ignored
    }
  };

  const completedCount = tasks.filter((t) => t.checked).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Preferences"
        className="relative w-full max-w-lg rounded-none sm:rounded-3xl border border-line bg-[#fbfcf8] p-4 sm:p-7 shadow-2xl overflow-hidden h-[100dvh] sm:h-auto max-h-[100dvh] sm:max-h-[90dvh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest text-accent shadow-sm">
              <Settings size={17} />
            </span>
            <div>
              <h3 className="text-[16px] font-bold text-ink">Preferences</h3>
              <p className="text-[11px] text-muted">Customize your daily routine and workspace</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-[#edf0e9] hover:text-ink transition"
            aria-label="Close"
          >
            <X size={17} />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto border-b border-line pb-3 shrink-0">
          <button
            onClick={() => setActiveTab("general")}
            className={`rounded-xl px-3.5 py-1.5 text-[11px] font-semibold transition ${
              activeTab === "general"
                ? "bg-forest text-white shadow-sm"
                : "text-muted hover:bg-[#f1f3ed] hover:text-ink"
            }`}
          >
            General & Routine
          </button>
          <button
            onClick={() => setActiveTab("data")}
            className={`rounded-xl px-3.5 py-1.5 text-[11px] font-semibold transition ${
              activeTab === "data"
                ? "bg-forest text-white shadow-sm"
                : "text-muted hover:bg-[#f1f3ed] hover:text-ink"
            }`}
          >
            Database & Sync
          </button>
          <button
            onClick={() => setActiveTab("shortcuts")}
            className={`rounded-xl px-3.5 py-1.5 text-[11px] font-semibold transition ${
              activeTab === "shortcuts"
                ? "bg-forest text-white shadow-sm"
                : "text-muted hover:bg-[#f1f3ed] hover:text-ink"
            }`}
          >
            Shortcuts
          </button>
          <button
            onClick={() => setActiveTab("about")}
            className={`rounded-xl px-3.5 py-1.5 text-[11px] font-semibold transition ${
              activeTab === "about"
                ? "bg-forest text-white shadow-sm"
                : "text-muted hover:bg-[#f1f3ed] hover:text-ink"
            }`}
          >
            About
          </button>
        </div>

        {/* Tab Content (Scrollable) */}
        <div className="mt-4 overflow-y-auto pr-1 space-y-4 flex-1">
          {/* Tab 1: General & Routine */}
          {activeTab === "general" && (
            <div className="space-y-4">
              <AccessibleDisplaySettings />
              <section className="rounded-2xl border border-line bg-white p-4">
                <h4 className="mb-3 text-sm font-semibold">Overview layout</h4>
                <OverviewSettings />
              </section>
              <section className="rounded-2xl border border-line bg-white p-4">
                <h4 className="text-sm font-semibold">Installed app shortcuts</h4>
                <p className="mt-2 text-xs text-muted">
                  Supported browsers can show Capture, Tasks, and Focus shortcuts from the installed
                  app icon. Availability depends on your browser and operating system.
                </p>
              </section>
              <BrowserReminderSettings email={userEmail} />
              {userEmail && <DocumentStorageManager />}
              <CalendarColorManager connected={Boolean(userEmail)} label="Colour events" />
              {/* Focus Duration Setting */}
              <div className="rounded-2xl border border-line bg-white p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-[12px] font-semibold text-ink flex items-center gap-1.5">
                      <Timer size={14} className="text-forest" /> Default Focus Session
                    </h4>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Set your target deep work block length
                    </p>
                  </div>
                  <span className="rounded-lg bg-[#fdf2f2] px-2.5 py-1 text-[11px] font-bold text-forest">
                    {focusMinutes}m
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {[25, 45, 60, 90].map((mins) => (
                    <button
                      key={mins}
                      onClick={() => onUpdateFocusMinutes(mins)}
                      className={`rounded-xl py-2 text-[11px] font-semibold transition ${
                        focusMinutes === mins
                          ? "bg-forest text-white shadow-sm"
                          : "border border-line bg-white text-muted hover:bg-[#f1f3ed]"
                      }`}
                    >
                      {mins} min
                    </button>
                  ))}
                </div>
              </div>

              {/* Audio Feedback Setting */}
              <div className="rounded-2xl border border-line bg-white p-4 flex items-center justify-between">
                <div>
                  <h4 className="text-[12px] font-semibold text-ink flex items-center gap-1.5">
                    <Volume2 size={14} className="text-forest" /> Audio Feedback
                  </h4>
                  <p className="mt-0.5 text-[11px] text-muted">
                    Pleasant synthesized chimes on task & timer completion
                  </p>
                </div>
                <button
                  onClick={onToggleSound}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    soundEnabled ? "bg-forest" : "bg-line"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      soundEnabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Clean Completed Tasks */}
              <div className="rounded-2xl border border-line bg-white p-4 flex items-center justify-between">
                <div>
                  <h4 className="text-[12px] font-semibold text-ink flex items-center gap-1.5">
                    <Trash2 size={14} className="text-[#a17652]" /> Clear Completed Tasks
                  </h4>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {completedCount > 0
                      ? `${completedCount} completed task${completedCount > 1 ? "s" : ""} can be archived`
                      : "No completed tasks to archive"}
                  </p>
                </div>
                <button
                  onClick={onClearCompletedTasks}
                  disabled={completedCount === 0}
                  className="rounded-xl border border-line bg-white px-3 py-1.5 text-[11px] font-semibold text-[#a17652] hover:bg-[#fbefe5] disabled:opacity-40 transition"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Tab 2: Database & Sync */}
          {activeTab === "data" && (
            <div className="space-y-4">
              {/* Account & Cloud Sync Status */}
              <div className="rounded-2xl border border-line bg-white p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#fdf2f2] text-forest">
                      <Database size={15} />
                    </span>
                    <div>
                      <h4 className="text-[12px] font-semibold text-ink">Account Database Sync</h4>
                      <p className="text-[11px] text-muted">
                        Persist tasks & events across devices
                      </p>
                    </div>
                  </div>
                  {userEmail ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#fdf2f2] px-2.5 py-0.5 text-[10px] font-semibold text-forest">
                      <CheckCircle2 size={11} /> Connected
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[10px] font-semibold text-[#92400e]">
                      <AlertCircle size={11} /> Local Only
                    </span>
                  )}
                </div>

                <div className="mt-3 rounded-xl bg-[#f8f9f5] p-3 text-[11px] space-y-1.5">
                  <div className="flex items-center justify-between text-muted">
                    <span>Target Account:</span>
                    <span className="font-semibold text-ink truncate max-w-[200px]">
                      {userEmail || "Not signed in"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-muted">
                    <span>Database Engine:</span>
                    <span className="font-semibold text-ink">{dbSource}</span>
                  </div>
                  {lastSyncedAt && (
                    <div className="flex items-center justify-between text-muted">
                      <span>Last Synced:</span>
                      <span className="text-ink">
                        {new Date(lastSyncedAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </span>
                    </div>
                  )}
                </div>

                {userEmail ? (
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      onClick={handleManualSync}
                      disabled={isSyncing}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-[11px] font-semibold text-white shadow-sm hover:bg-[#8b1116] disabled:opacity-50 transition"
                    >
                      <RefreshCw size={12} className={isSyncing ? "animate-spin" : ""} />
                      {isSyncing
                        ? "Syncing..."
                        : syncSuccessToast
                          ? "Synced!"
                          : "Sync with Database Now"}
                    </button>
                    <span className="text-[10px] text-muted">Automatic background sync active</span>
                  </div>
                ) : (
                  <p className="mt-2 text-[10px] text-[#808a81]">
                    Sign in with your Google account to automatically sync your routines across any
                    laptop, desktop, or mobile browser.
                  </p>
                )}
              </div>

              <SyncHealth
                email={userEmail}
                coreError={coreSaveError}
                syncing={isSyncing}
                trackerStatus={trackerSyncStatus}
                trackerSavedAt={trackerSavedAt}
                onRetry={onSyncDatabase}
              />
              <RecycleBin email={userEmail} />
              <WorkspaceBackups email={userEmail} />
              <ExternalBackups email={userEmail} />

              <OutlookConnectionCard
                googleConnected={Boolean(userEmail)}
                onConnectionChange={onOutlookChange}
              />

              {/* Manual Backup Download */}
              <div className="rounded-2xl border border-line bg-white p-4">
                <h4 className="text-[12px] font-semibold text-ink flex items-center gap-1.5">
                  <Download size={14} className="text-forest" /> Download JSON Backup
                </h4>
                <p className="mt-1 text-[11px] text-muted leading-relaxed">
                  Export a portable snapshot of loaded workspace data. Estimated JSON size ·{" "}
                  {formatWorkspaceExportSize(exportSize)}.
                </p>
                <button
                  disabled={exportBusy}
                  onClick={() => void handleExportData()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-[11px] font-semibold text-ink hover:bg-[#f1f3ed] transition"
                >
                  <Download size={13} />
                  {exportBusy
                    ? "Preparing export…"
                    : copiedStatus
                      ? "Download requested"
                      : "Export Workspace (JSON)"}
                </button>
                {exportMessage && (
                  <p role="status" className="mt-2 text-xs text-muted">
                    {exportMessage}
                  </p>
                )}
              </div>

              {/* Manual Backup Restore */}
              <div className="rounded-2xl border border-line bg-white p-4">
                <h4 className="text-[12px] font-semibold text-ink flex items-center gap-1.5">
                  <Upload size={14} className="text-[#6088d1]" /> Restore Workspace
                </h4>
                <p className="mt-1 text-[11px] text-muted leading-relaxed">
                  Upload a previously exported Routino JSON file to restore your tasks and setup.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-[11px] font-semibold text-ink hover:bg-[#f1f3ed] transition"
                >
                  <Upload size={13} /> Select Backup File
                </button>
                {importError && (
                  <p role="alert" className="mt-3 text-xs text-red-700">
                    {importError}
                  </p>
                )}
                {importReview && (
                  <div className="mt-4 space-y-3">
                    <p className="text-xs font-semibold">Review backup: {importReview.name}</p>
                    <p className="text-xs text-muted">
                      Only fields supported by workspace import are compared. Fields omitted from
                      this file stay unchanged. Uploads and provider mail/calendars are not
                      restored.
                    </p>
                    <RestoreChanges
                      preview={buildRestorePreview(currentImportData, {
                        ...currentImportData,
                        ...importReview.data,
                      })}
                    />
                    {importReview.baseline !== importBaseline && (
                      <p role="status" className="text-xs text-amber-800">
                        Your workspace changed since this preview.{" "}
                        <button
                          type="button"
                          className="underline"
                          onClick={() => {
                            setImportReview({
                              ...importReview,
                              baseline: importBaseline,
                              account: userEmail,
                            });
                            setImportConfirmed(false);
                          }}
                        >
                          Refresh comparison
                        </button>{" "}
                        before confirming.
                      </p>
                    )}
                    <label className="flex items-start gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={importConfirmed}
                        disabled={importReview.baseline !== importBaseline}
                        onChange={(e) => setImportConfirmed(e.target.checked)}
                      />
                      I reviewed the records and settings that this file would replace.
                    </label>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        className="btn-theme rounded-lg border border-line px-3 py-2 text-xs font-semibold disabled:opacity-40"
                        disabled={
                          !importConfirmed ||
                          importReview.baseline !== importBaseline ||
                          importReview.account !== userEmail
                        }
                        onClick={() => {
                          if (
                            !importConfirmed ||
                            importReview.baseline !== importBaseline ||
                            importReview.account !== userEmail
                          )
                            return;
                          try {
                            if (onImportData(importReview.data) === false) {
                              setImportError(
                                "Restore was not accepted. Resolve tracker sync or validation errors and try again.",
                              );
                              return;
                            }
                            setImportReview(null);
                            setImportConfirmed(false);
                            onClose();
                          } catch {
                            setImportError(
                              "Restore could not complete. Review sync status before trying again.",
                            );
                          }
                        }}
                      >
                        Restore reviewed changes
                      </button>
                      <button
                        type="button"
                        className="text-xs underline"
                        onClick={() => {
                          setImportReview(null);
                          setImportConfirmed(false);
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Shortcuts */}
          {activeTab === "shortcuts" && (
            <div className="space-y-3 text-[12px] text-ink leading-relaxed">
              <div className="rounded-2xl border border-line bg-white p-4">
                <h4 className="text-[12px] font-semibold text-ink flex items-center gap-1.5 mb-1">
                  <Keyboard size={14} className="text-forest" /> Quick Keyboard Cheatsheet
                </h4>
                <p className="text-[11px] text-muted">
                  Use single-key shortcuts outside text fields. Use ⌘ K on Mac or Ctrl K on
                  Windows/Linux for search.
                </p>
                <div className="mt-3 divide-y divide-[#f1f3ed]">
                  {KEYBOARD_SHORTCUTS.map((s) => (
                    <div
                      key={s.key}
                      className="flex items-center justify-between gap-3 py-2 text-[11px]"
                    >
                      <span className="text-ink font-medium">{s.description}</span>
                      <kbd className="shrink-0 whitespace-nowrap rounded-md border border-[#d6ddd4] bg-[#f7f8f4] px-2 py-0.5 font-mono font-bold text-ink">
                        {s.key}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 4: About */}
          {activeTab === "about" && (
            <div className="space-y-3 text-[12px] text-ink leading-relaxed">
              <div className="rounded-2xl border border-line bg-white p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[14px]">{appConfig.name}</span>
                  <span className="rounded-full bg-[#fdf2f2] px-2 py-0.5 text-[10px] font-bold text-forest">
                    v1.0.0
                  </span>
                </div>
                <p className="text-[11px] text-muted">{appConfig.tagline}</p>
                <div className="border-t border-line pt-2 text-[11px] text-[#5c6960] flex items-center justify-between">
                  <span>Architecture</span>
                  <span className="font-semibold text-ink">
                    Next.js · Tailwind · Auth.js · Cloud DB
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-[#fafbf8] p-4 flex items-start gap-3">
                <ShieldCheck size={18} className="text-forest mt-0.5 shrink-0" />
                <div>
                  <h5 className="font-semibold text-[11px] text-ink">Private & Secure</h5>
                  <p className="mt-0.5 text-[10px] text-muted leading-relaxed">
                    Your routines and tasks are tied directly to your authenticated Google account
                    session. OAuth refresh tokens are securely encrypted in server-side HTTP-only
                    cookies and never exposed.
                  </p>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <a
                  href="https://github.com/Itssanthoshhere/Routino-Daily-Dashboard"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-forest hover:underline"
                >
                  GitHub Repository <ExternalLink size={12} />
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-5 flex items-center justify-end border-t border-line pt-4 shrink-0">
          <button
            onClick={onClose}
            className="rounded-xl bg-forest px-4 py-2 text-[11px] font-semibold text-white shadow-sm hover:bg-[#8b1116] transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
