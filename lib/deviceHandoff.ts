export type HandoffCheck = {
  id: "core" | "trackers";
  status: "ready" | "checking" | "attention";
  message: string;
};

export function deviceHandoffChecks(input: {
  signedIn: boolean;
  pendingLoaded: boolean;
  queueReadable: boolean;
  pendingCount: number;
  syncing: boolean;
  coreError: boolean;
  lastSyncedAt: string | null;
  trackerStatus?: string;
  trackerSavedAt?: string | null;
}): HandoffCheck[] {
  let core: HandoffCheck;
  if (!input.signedIn)
    core = { id: "core", status: "attention", message: "Sign in to confirm account sync." };
  else if (!input.pendingLoaded)
    core = { id: "core", status: "checking", message: "Checking this browser’s local save queue…" };
  else if (!input.queueReadable)
    core = {
      id: "core",
      status: "attention",
      message: "The local queue could not be inspected. Keep this browser’s recovery data.",
    };
  else if (input.syncing)
    core = { id: "core", status: "checking", message: "A core save is still in progress." };
  else if (input.coreError)
    core = {
      id: "core",
      status: "attention",
      message: "The last core save reported an error. Retry sync before switching devices.",
    };
  else if (input.pendingCount > 0)
    core = {
      id: "core",
      status: "attention",
      message: `${input.pendingCount} local core save item${input.pendingCount === 1 ? "" : "s"} remain.`,
    };
  else if (!input.lastSyncedAt)
    core = {
      id: "core",
      status: "attention",
      message: "No successful core database save is recorded in this session.",
    };
  else
    core = {
      id: "core",
      status: "ready",
      message: `No local core queue items. Last confirmed save: ${new Date(input.lastSyncedAt).toLocaleString()}.`,
    };

  let trackers: HandoffCheck;
  if (!input.signedIn)
    trackers = {
      id: "trackers",
      status: "attention",
      message: "Sign in to sync trackers across devices.",
    };
  else if (input.trackerStatus === "synced")
    trackers = {
      id: "trackers",
      status: "ready",
      message: input.trackerSavedAt
        ? `Database sync confirmed: ${new Date(input.trackerSavedAt).toLocaleString()}.`
        : "Tracker workspace is loaded from the account database.",
    };
  else if (input.trackerStatus === "loading" || input.trackerStatus === "syncing")
    trackers = {
      id: "trackers",
      status: "checking",
      message: `Tracker sync is ${input.trackerStatus}.`,
    };
  else if (input.trackerStatus === "local")
    trackers = {
      id: "trackers",
      status: "attention",
      message: "Tracker changes are saved only in this browser, not confirmed in the database.",
    };
  else
    trackers = {
      id: "trackers",
      status: "attention",
      message: `Tracker sync is ${input.trackerStatus || "not confirmed"}. Retry sync before switching devices.`,
    };
  return [core, trackers];
}
