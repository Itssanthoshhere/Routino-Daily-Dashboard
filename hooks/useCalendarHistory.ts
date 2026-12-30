"use client";
import { useEffect, useRef, useState } from "react";
import type { DashboardEvent } from "@/types/dashboard";
import {
  calendarMemory,
  clearCalendarMemory,
  rememberCalendar,
  readCalendarCache,
  writeCalendarCache,
} from "@/lib/calendarHistoryCache";
export type HistoryCoverage = {
  complete: boolean;
  catalogComplete: boolean;
  count: number;
  earliest: string | null;
  latest: string | null;
  sources: {
    name: string;
    calendar_id: string;
    complete: boolean;
    pages: number;
    last_checked_at: string | null;
    error: boolean;
  }[];
};
export type CalendarArchive = {
  enrolled: boolean;
  events: DashboardEvent[];
  coverage: HistoryCoverage | null;
  nextCursor: string | null;
  version?: string;
  unchanged?: boolean;
  checkpoint?: string;
};
type Archive = CalendarArchive;
export function useCalendarHistory(account: string | null, connected: boolean) {
  const [events, setEvents] = useState<DashboardEvent[]>([]),
    [coverage, setCoverage] = useState<HistoryCoverage | null>(null),
    [enrolled, setEnrolled] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [loaded, setLoaded] = useState(false);
  const retryReader = useRef<() => void>(() => {});
  const runner = useRef<(start: boolean) => void>(() => {});
  useEffect(() => {
    let active = true,
      running = false,
      hasSnapshot = false,
      snapshot: Archive | null = calendarMemory(account),
      timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    if (!snapshot || !connected) clearCalendarMemory();
    setEvents([]);
    setCoverage(null);
    setEnrolled(false);
    setLoaded(false);
    setError("");
    setBusy(false);
    if (!account || !connected) {
      setLoaded(true);
      return;
    }
    if (snapshot) {
      setEvents(snapshot.events);
      setCoverage(snapshot.coverage);
      setEnrolled(snapshot.enrolled);
      setLoaded(true);
      hasSnapshot = true;
    }
    const request = async (url: string, init?: RequestInit) => {
      const response = await fetch(url, {
        ...init,
        cache: "no-store",
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(init?.method === "POST" ? 55000 : 20000),
        ]),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Could not read calendar history.");
      return data;
    };
    const remember = (data: Archive, persist = true) => {
      snapshot = data;
      rememberCalendar(account!, data);
      if (persist) void writeCalendarCache(account!, data);
    };
    const read = async (first?: Archive) => {
      if (!first && snapshot?.checkpoint) {
        const originalCheckpoint = snapshot.checkpoint;
        const merged = new Map(snapshot.events.map((event) => [event.id, event]));
        let checkpoint = snapshot.checkpoint;
        let coverage = snapshot.coverage;
        const seen = new Set<string>();
        const deadline = Date.now() + 60000;
        while (true) {
          if (seen.has(checkpoint) || Date.now() >= deadline)
            throw Error("Calendar changes paused. Retry to continue.");
          seen.add(checkpoint);
          const delta = await request(
            "/api/calendar/history?incremental=1&checkpoint=" + encodeURIComponent(checkpoint),
          );
          if (delta.reset) break;
          if (!Array.isArray(delta.changes) || typeof delta.checkpoint !== "string")
            throw Error("Invalid calendar changes.");
          for (const change of delta.changes) {
            if (typeof change.id !== "string" || (change.event && change.event.id !== change.id))
              throw Error("Invalid calendar change.");
            if (change.event) merged.set(change.id, change.event);
            else merged.delete(change.id);
          }
          checkpoint = delta.checkpoint;
          coverage = delta.coverage;
          if (!delta.more) {
            if (!active) return snapshot;
            const next = { ...snapshot, events: Array.from(merged.values()), coverage, checkpoint };
            setEvents(next.events);
            setCoverage(next.coverage);
            setLoaded(true);
            remember(next, checkpoint !== originalCheckpoint);
            return next;
          }
        }
        // Expired checkpoints and source changes require a complete snapshot.
      }
      let data: Archive =
        first ||
        (await request(
          snapshot?.version
            ? "/api/calendar/history?knownVersion=" + encodeURIComponent(snapshot.version)
            : "/api/calendar/history?incremental=1",
        ));
      if (data.unchanged && snapshot) return snapshot;
      const all = [...data.events];
      const initial = data;
      const deadline = Date.now() + 60000;
      const publish = () => {
        if (!active || hasSnapshot) return;
        setEvents(Array.from(new Map(all.map((event) => [event.id, event])).values()));
        setCoverage(initial.coverage);
        setEnrolled(initial.enrolled);
        setLoaded(true);
      };
      publish();
      const seen = new Set<string>();
      while (data.nextCursor) {
        if (Date.now() >= deadline)
          throw Error(
            "Loading saved history took too long. Retry to read the remaining archive; no import is needed.",
          );
        if (seen.has(data.nextCursor))
          throw Error("Archive pagination paused. Retry to load all saved events.");
        seen.add(data.nextCursor);
        data = await request("/api/calendar/history?cursor=" + encodeURIComponent(data.nextCursor));
        all.push(...data.events);
        publish();
      }
      if (!active) return;
      setEvents(Array.from(new Map(all.map((event) => [event.id, event])).values()));
      setCoverage(initial.coverage);
      setEnrolled(initial.enrolled);
      setLoaded(true);
      hasSnapshot = true;
      remember({
        ...initial,
        events: Array.from(new Map(all.map((event) => [event.id, event])).values()),
        nextCursor: null,
      });
      return snapshot;
    };
    const run = async (start = false) => {
      if (!active || running) return;
      running = true;
      setBusy(true);
      setError("");
      clearTimeout(timer);
      try {
        const incremental = !!snapshot?.checkpoint;
        const data: Archive & { worked: boolean } = await request("/api/calendar/history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: start ? "start" : "continue",
            ...(incremental ? { incremental: true } : { knownVersion: snapshot?.version }),
          }),
        });
        const refreshed = await read(incremental || (start && data.enrolled) ? undefined : data);
        if (active)
          timer = setTimeout(
            () => void run(),
            data.worked && !refreshed?.coverage?.complete ? 500 : 300000,
          );
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Calendar sync paused.");
          setLoaded(true);
        }
      } finally {
        running = false;
        if (active) setBusy(false);
      }
    };
    runner.current = (start) => void run(start);
    const load = async () => {
      if (!active || running) return;
      running = true;
      setError("");
      let shouldSync = false;
      try {
        if (!snapshot) {
          const cached = await readCalendarCache(account!);
          if (!active) return;
          if (cached) {
            snapshot = cached;
            hasSnapshot = true;
            setEvents(cached.events);
            setCoverage(cached.coverage);
            setEnrolled(cached.enrolled);
            setLoaded(true);
          }
        }
        const data = await read();
        shouldSync = !!data?.enrolled;
      } catch {
        if (active) {
          setError(
            "Could not finish reading saved history. Retry loading; saved events and sync checkpoints are preserved.",
          );
          setLoaded(true);
        }
      } finally {
        running = false;
      }
      if (active && shouldSync) void run();
    };
    retryReader.current = () => void load();
    void load();
    const focus = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener("focus", focus);
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
      window.removeEventListener("focus", focus);
      runner.current = () => {};
      retryReader.current = () => {};
    };
  }, [account, connected]);
  return {
    events,
    coverage,
    enrolled,
    busy,
    error,
    loaded,
    start: () => runner.current(true),
    resume: () => runner.current(false),
    retry: () => retryReader.current(),
  };
}
