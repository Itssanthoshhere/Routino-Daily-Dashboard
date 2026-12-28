"use client";
import {
  databaseQuotaDetected,
  browserQuotaPaused,
  pauseBrowserQuota,
  quotaMessage,
} from "@/lib/databaseQuota";
import { startAdaptiveSync, type AdaptiveSync } from "@/lib/adaptiveSync";
import { createWorkspaceDeltaReader } from "@/lib/workspaceDeltaClient";
import { isManualTrackerRecords, type ManualTrackerRecords } from "@/lib/manualTrackers";
import { writeBrowserStorage } from "@/lib/accountStorage";

import { recordDeviceSave } from "@/lib/deviceSync";
import { useCallback, useEffect, useRef, useState } from "react";
import { undoKeyedRecords, undoRecords, undoMembership } from "@/lib/undoRecords";
import { emptyAirtelData, type AirtelData } from "@/types/airtel";
import type { Subscription } from "@/types/subscriptions";
import { isAirtelData } from "@/lib/airtelValidation";
import { isSubscriptionList } from "@/lib/subscriptionValidation";
import { isAssetDocuments } from "@/lib/assetDocuments";
import type { AssetDocuments } from "@/types/documents";

import { isAssetRecords } from "@/lib/assetRecords";
import type { AssetRecords } from "@/types/assets";
type Data = {
  manualTrackerRecords?: ManualTrackerRecords;
  assetRecords?: AssetRecords;
  subscriptions: Subscription[];
  airtel: AirtelData;
  subscriptionJournalImported: boolean;
  assetDocuments?: AssetDocuments;
};
type Status = "loading" | "synced" | "syncing" | "local" | "error" | "conflict";
const empty = (): Data => ({
  subscriptions: [],
  airtel: emptyAirtelData(),
  subscriptionJournalImported: false,
});
const valid = (data: Data) =>
  !!data &&
  (data.manualTrackerRecords === undefined || isManualTrackerRecords(data.manualTrackerRecords)) &&
  isSubscriptionList(data.subscriptions) &&
  isAirtelData(data.airtel) &&
  typeof data.subscriptionJournalImported === "boolean" &&
  (data.assetRecords === undefined || isAssetRecords(data.assetRecords)) &&
  (data.assetDocuments === undefined || isAssetDocuments(data.assetDocuments));

export function useTrackerWorkspace(email?: string | null) {
  const [data, setData] = useState<Data>(empty);
  const [status, setStatus] = useState<Status>("loading");
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);
  const [durable, setDurable] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const refreshSequence = useRef(0);
  const refreshRead = useRef<{ generation: number; controller: AbortController } | null>(null);
  const refreshStarted = useRef(0);
  const readTag = useRef<string | null>(null);
  const readDurable = useRef(false);
  const adaptive = useRef<AdaptiveSync | undefined>(undefined);
  const deltaReader = useRef<{
    account: string;
    reader: ReturnType<typeof createWorkspaceDeltaReader>;
  } | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const state = useRef({
    data: empty(),
    revision: 0,
    pending: false,
    busy: false,
    blocked: false,
    ready: false,
    generation: 0,
  });
  const key = `routino_trackers_v2:${email?.trim().toLowerCase() || "guest"}`;
  const cache = useCallback(() => {
    const current = state.current;
    writeBrowserStorage(
      key,
      JSON.stringify({ data: current.data, revision: current.revision, pending: current.pending }),
    );
  }, [key]);

  const flush = useCallback(async () => {
    const current = state.current;
    if (!email || current.busy || current.blocked || !current.ready) return false;
    if (browserQuotaPaused(email)) {
      setStatus("error");
      setMessage(quotaMessage);
      return false;
    }
    const generation = current.generation;
    current.busy = true;
    try {
      while (current.pending && generation === state.current.generation) {
        if (browserQuotaPaused(email)) {
          setStatus("error");
          setMessage(quotaMessage);
          return false;
        }
        const snapshot = current.data;
        setStatus("syncing");
        const response = await fetch("/api/tracker-workspace", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            expectedAccount: email.trim().toLowerCase(),
            revision: current.revision,
            patch: snapshot,
          }),
        });
        const result = await response.json();
        if (generation !== state.current.generation) return false;
        if (!response.ok || !result.success) {
          if (databaseQuotaDetected(result)) pauseBrowserQuota(email);
          current.blocked = response.status === 409;
          setStatus(current.blocked ? "conflict" : "error");
          setMessage(result.error || "Saved locally; database sync failed.");
          return false;
        }
        recordDeviceSave(email, "tracker", result.savedAt || new Date().toISOString());
        current.revision = result.revision;
        current.pending = current.data !== snapshot;
        cache();
        readDurable.current = !!result.dbStatus?.configured;
        setDurable(readDurable.current);
        setSavedAt(result.savedAt);
        setCheckedAt(Date.now());
        setStatus(result.dbStatus?.configured ? "synced" : "local");
        setMessage(
          result.dbStatus?.configured
            ? "Saved to your account database."
            : "Saved to this server only. Configure a cloud database for cross-device sync.",
        );
      }
      return !current.pending;
    } catch {
      if (generation === state.current.generation) {
        setStatus("error");
        setMessage("Local copy preserved. Database sync failed; retry when connected.");
      }
      return false;
    } finally {
      current.busy = false;
    }
  }, [email, cache]);

  const refresh = useCallback(
    async (replaceLocal = false, force = false, full = false, shared?: Response) => {
      const current = state.current;
      if (!email || current.busy || (current.pending && !replaceLocal)) return false;
      if (browserQuotaPaused(email)) {
        setStatus("error");
        setMessage(quotaMessage);
        return false;
      }
      const generation = current.generation;
      if (
        !replaceLocal &&
        !force &&
        (refreshRead.current?.generation === generation ||
          Date.now() - refreshStarted.current < 1000)
      )
        return false;
      refreshRead.current?.controller.abort();
      const controller = new AbortController();
      refreshRead.current = { generation, controller };
      refreshStarted.current = Date.now();
      const timeout = window.setTimeout(() => controller.abort(), 20000);
      const sequence = ++refreshSequence.current;
      const revision = current.revision;
      setRefreshing(true);
      try {
        if (deltaReader.current?.account !== email)
          deltaReader.current = {
            account: email,
            reader: createWorkspaceDeltaReader("trackers", email),
          };
        const legacy = (delta: boolean) =>
          fetch("/api/tracker-workspace" + (delta ? "?delta=1" : ""), {
            cache: "no-store",
            signal: controller.signal,
            headers:
              !replaceLocal && !full && readTag.current
                ? { "If-None-Match": readTag.current }
                : undefined,
          });
        const response =
          shared ||
          (await deltaReader.current.reader.read(legacy, controller.signal, replaceLocal || full));
        if (!shared) adaptive.current?.publish(response);
        if (
          generation !== state.current.generation ||
          sequence !== refreshSequence.current ||
          revision !== current.revision
        )
          return false;
        if (response.status === 304) {
          if (!readTag.current || !current.ready)
            throw new Error("Tracker cache needs a fresh read.");
          if (current.pending || current.blocked) return false;
          setCheckedAt(Date.now());
          setStatus(readDurable.current ? "synced" : "local");
          setMessage(
            readDurable.current
              ? "Saved tracker records are unchanged."
              : "Server records are unchanged; cloud database is not configured.",
          );
          return true;
        }
        const result = await response.json();
        if (
          generation !== state.current.generation ||
          sequence !== refreshSequence.current ||
          revision !== current.revision
        )
          return false;
        if (!response.ok) {
          if (databaseQuotaDetected(result)) pauseBrowserQuota(email);
          throw new Error(result.error || "Could not load saved records.");
        }
        if (result.email !== email.trim().toLowerCase())
          throw new Error("The signed-in account changed. Refresh to load the correct workspace.");
        if (shared && result.revision < current.revision) return false;
        const server: Data = {
          manualTrackerRecords: result.data?.manualTrackerRecords,
          subscriptions: result.data?.subscriptions ?? [],
          airtel: result.data?.airtel ?? emptyAirtelData(),
          subscriptionJournalImported: result.data?.subscriptionJournalImported ?? false,
          assetRecords: result.data?.assetRecords ?? {},
          assetDocuments: result.data?.assetDocuments ?? {},
        };
        if (!valid(server))
          throw new Error(
            "Saved tracker records need repair. Existing data has not been overwritten.",
          );
        if (current.pending && !replaceLocal) return false;
        if (replaceLocal) {
          const previousCache = localStorage.getItem(key);
          if (previousCache) writeBrowserStorage(`${key}:previous-cache`, previousCache);
          if (current.pending)
            writeBrowserStorage(`${key}:conflict-backup`, JSON.stringify(current.data));
        }
        readTag.current = response.headers?.get("ETag") || null;
        current.data = server;
        current.revision = result.revision;
        current.pending = false;
        current.blocked = false;
        current.ready = true;
        cache();
        setCheckedAt(Date.now());
        setData(server);
        setReady(true);
        readDurable.current = !!result.dbStatus?.configured;
        setDurable(readDurable.current);
        setStatus(result.dbStatus?.configured ? "synced" : "local");
        setMessage(
          result.dbStatus?.configured
            ? "Loaded from your account database."
            : "Cloud database not configured. Cross-device sync is unavailable.",
        );
        return true;
      } catch (error) {
        if (generation === state.current.generation && sequence === refreshSequence.current) {
          setStatus("error");
          setMessage(
            error instanceof Error
              ? error.message
              : "Could not load records; local data preserved.",
          );
        }
        return false;
      } finally {
        window.clearTimeout(timeout);
        if (refreshRead.current?.controller === controller) refreshRead.current = null;
        if (generation === state.current.generation && sequence === refreshSequence.current)
          setRefreshing(false);
      }
    },
    [email, key, cache],
  );

  useEffect(() => {
    state.current = {
      data: empty(),
      revision: 0,
      pending: false,
      busy: false,
      blocked: false,
      ready: false,
      generation: state.current.generation + 1,
    };
    const current = state.current;
    readTag.current = null;
    readDurable.current = false;
    refreshSequence.current++;
    refreshRead.current?.controller.abort();
    refreshRead.current = null;
    refreshStarted.current = 0;
    setRefreshing(false);
    setCheckedAt(null);
    setData(current.data);
    setReady(false);
    setStatus("loading");
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (!valid(parsed.data) || !Number.isInteger(parsed.revision) || parsed.revision < 0)
          throw new Error("Invalid tracker cache. Export or repair it before editing.");
        current.data = parsed.data;
        current.revision = parsed.revision;
        current.pending = !!parsed.pending;
        current.ready = true;
        setData(current.data);
        setReady(true);
      }
    } catch {
      current.blocked = true;
      setStatus("error");
      setMessage(
        "Browser tracker cache could not be read. Reload saved records to recover; the existing cache is preserved.",
      );
      return;
    }
    if (!email) {
      current.ready = true;
      setReady(true);
      setStatus("local");
      setMessage("Saved in this browser. Sign in for cross-device sync.");
    } else if (current.pending) {
      void flush();
    }
    if (email)
      adaptive.current = startAdaptiveSync({
        account: email,
        scope: "trackers",
        check: (full) => (current.pending ? flush() : refresh(false, true, full)),
        receive: (response) => {
          const tag = response.headers.get("ETag");
          const result =
            response.status === 200 && tag && tag === readTag.current
              ? new Response(null, { status: 304, headers: response.headers })
              : response;
          void refresh(false, true, false, result);
        },
      });
    const onFocus = () => {
      if (current.pending) void flush();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") onFocus();
    };
    const onRestored = () => {
      if (current.pending) void flush();
      else void refresh(false, true);
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) onVisible();
    };
    const pendingRetry = email
      ? window.setInterval(() => {
          if (document.visibilityState === "visible" && current.pending) void flush();
        }, 30000)
      : undefined;
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("focus", onFocus);
    window.addEventListener("routino:workspace-restored", onRestored);
    window.addEventListener("online", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(pendingRetry);
      adaptive.current?.stop();
      adaptive.current = undefined;
      current.generation += 1;
      if (refreshRead.current?.generation === current.generation - 1)
        refreshRead.current.controller.abort();
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("routino:workspace-restored", onRestored);
      window.removeEventListener("online", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [key, email, refresh, flush]);

  const update = useCallback(
    (patch: Partial<Data>) => {
      const current = state.current;
      if (!current.ready || current.blocked) return false;
      const next = { ...current.data, ...patch };
      if (!valid(next)) {
        setMessage("Invalid records; no changes saved.");
        return false;
      }
      const previous = current.data;
      const pending = current.pending;
      current.data = next;
      current.pending = true;
      try {
        cache();
      } catch {
        current.data = previous;
        current.pending = pending;
        setStatus("error");
        setMessage("Browser storage is full or unavailable. Changes were not saved.");
        return false;
      }
      setData(next);
      if (email) void flush();
      else setStatus("local");
      return true;
    },
    [email, cache, flush],
  );

  const undo = useCallback(
    (before: Partial<Data>, after: Partial<Data>) => {
      const current = state.current.data;
      const patch: Partial<Data> = {};
      if (before.subscriptions && after.subscriptions) {
        const restored = undoRecords(
          current.subscriptions,
          before.subscriptions,
          after.subscriptions,
        );
        if (!restored) return false;
        patch.subscriptions = restored;
      }
      if (before.airtel && after.airtel) {
        const records = undoRecords(
          current.airtel.records,
          before.airtel.records,
          after.airtel.records,
        );
        const deletedIds = undoMembership(
          current.airtel.deletedIds,
          before.airtel.deletedIds,
          after.airtel.deletedIds,
        );
        if (!records || !deletedIds) return false;
        const familyMembers = undoRecords(
          current.airtel.familyMembers || [],
          before.airtel.familyMembers || [],
          after.airtel.familyMembers || [],
        );
        if (!familyMembers) return false;
        patch.airtel = {
          ...current.airtel,
          records,
          deletedIds,
          ...(before.airtel.familyMembers !== undefined || after.airtel.familyMembers !== undefined
            ? { familyMembers }
            : {}),
        };
      }
      if (before.assetRecords && after.assetRecords) {
        const restored = undoKeyedRecords(
          current.assetRecords || {},
          before.assetRecords,
          after.assetRecords,
        );
        if (!restored) return false;
        patch.assetRecords = restored;
      }
      if (before.assetDocuments && after.assetDocuments) {
        const restored = undoKeyedRecords(
          current.assetDocuments || {},
          before.assetDocuments,
          after.assetDocuments,
        );
        if (!restored) return false;
        patch.assetDocuments = restored;
      }
      return update(patch);
    },
    [update],
  );

  const importSubscriptions = useCallback(
    (detected: Subscription[]) => {
      const current = state.current;
      if (!current.ready || current.data.subscriptionJournalImported || !detected.length) return;
      const names = new Set(
        current.data.subscriptions.map((subscription) =>
          subscription.name.toLowerCase().replace(/[^a-z0-9]/g, ""),
        ),
      );
      update({
        subscriptions: [
          ...current.data.subscriptions,
          ...detected.filter(
            (subscription) => !names.has(subscription.name.toLowerCase().replace(/[^a-z0-9]/g, "")),
          ),
        ],
        subscriptionJournalImported: true,
      });
    },
    [update],
  );

  const downloadLocalCopy = useCallback(() => {
    const backup = localStorage.getItem(`${key}:conflict-backup`);
    const blob = new Blob(
      [
        JSON.stringify(
          {
            data: state.current.data,
            previousLocalDraft: backup ? JSON.parse(backup) : undefined,
            previousCache: localStorage.getItem(`${key}:previous-cache`) || undefined,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "routino-tracker-backup.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }, [key]);

  const retry = useCallback(
    async () => (state.current.pending ? flush() : refresh(false, true)),
    [refresh, flush],
  );

  return {
    ...data,
    update,
    undo,
    importSubscriptions,
    status,
    message,
    ready,
    durable,
    savedAt,
    refreshing,
    checkedAt,
    retry,
    reloadSaved: () => refresh(true),
    downloadLocalCopy,
  };
}
