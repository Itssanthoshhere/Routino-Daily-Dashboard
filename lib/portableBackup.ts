import { isManualTrackerRecords } from "@/lib/manualTrackers";
import { isAirtelData } from "@/lib/airtelValidation";
import { isSubscriptionList } from "@/lib/subscriptionValidation";
import { workspaceValidationError } from "@/lib/workspaceValidation";

export type PortableBackup = {
  data: Record<string, unknown>;
  appName: string | null;
  exportedAt: string | null;
};

/** Parse and validate exactly the supported fields used by the restore workflow. */
export function parsePortableBackup(text: string): PortableBackup {
  const parsed = JSON.parse(text);
  if (!parsed?.data || typeof parsed.data !== "object" || Array.isArray(parsed.data))
    throw new Error("Choose a Routino workspace JSON backup.");
  if (
    parsed.data.manualTrackerRecords !== undefined &&
    !isManualTrackerRecords(parsed.data.manualTrackerRecords)
  )
    throw new Error("Invalid manual tracker records");
  if (parsed.data.airtel !== undefined && !isAirtelData(parsed.data.airtel))
    throw new Error("Invalid Airtel records");
  if (parsed.data.subscriptions !== undefined && !isSubscriptionList(parsed.data.subscriptions))
    throw new Error("Invalid subscription data");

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
  const data = Object.fromEntries(
    Object.entries(imported).filter(([, value]) => value !== undefined),
  );
  if (!Object.keys(data).length) throw new Error("No supported workspace records in this backup.");
  const invalid = workspaceValidationError(data);
  if (invalid) throw new Error(invalid);
  return {
    data,
    appName: typeof parsed.appName === "string" ? parsed.appName : null,
    exportedAt:
      typeof parsed.exportedAt === "string" && Number.isFinite(Date.parse(parsed.exportedAt))
        ? parsed.exportedAt
        : null,
  };
}
