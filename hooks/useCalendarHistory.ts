"use client";
import { useEffect, useRef, useState } from "react";
import type { DashboardEvent } from "@/types/dashboard";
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
type Archive = {
  enrolled: boolean;
  events: DashboardEvent[];
  coverage: HistoryCoverage | null;
  nextCursor: string | null;
  version?: string;
  unchanged?: boolean;
};
let memoryArchive: { account: string; data: Archive } | null = null;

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
      snapshot: Archive | null = memoryArchive?.account === account ? memoryArchive.data : null,
      timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    if (memoryArchive?.account !== account || !connected) memoryArchive = null;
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
      setEvents(snapshot.events);setCoverage(snapshot.coverage);setEnrolled(snapshot.enrolled);setLoaded(true);hasSnapshot=true;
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
      if (!response.ok)
        throw Error(data.error || "Could not read calendar history.");
      return data;
    };
    const read = async (first?: Archive) => {
      let data: Archive = first || (await request("/api/calendar/history" + (snapshot?.version ? "?knownVersion=" + encodeURIComponent(snapshot.version) : "")));
      if (data.unchanged && snapshot) return snapshot;
      const all = [...data.events];
      const initial = data;
      const deadline = Date.now() + 60000;
      const publish = () => {
        if (!active || hasSnapshot) return;
        setEvents(Array.from(new Map(all.map(event => [event.id, event])).values()));
        setCoverage(initial.coverage);
        setEnrolled(initial.enrolled);
        setLoaded(true);
      };
      publish();
      const seen = new Set<string>();
      while (data.nextCursor) {
        if (Date.now() >= deadline) throw Error("Loading saved history took too long. Retry to read the remaining archive; no import is needed.");
        if (seen.has(data.nextCursor))
          throw Error(
            "Archive pagination paused. Retry to load all saved events.",
          );
        seen.add(data.nextCursor);
        data = await request(
          "/api/calendar/history?cursor=" + encodeURIComponent(data.nextCursor),
        );
        all.push(...data.events);
        publish();
      }
      if (!active) return;
      setEvents(Array.from(new Map(all.map((event) => [event.id, event])).values()));
      setCoverage(initial.coverage);
      setEnrolled(initial.enrolled);
      setLoaded(true);
      hasSnapshot = true;
      snapshot = { ...initial, events: Array.from(new Map(all.map(event => [event.id,event])).values()), nextCursor:null };
      memoryArchive = {account:account!,data:snapshot};
      return snapshot;
    };
    const run = async (start = false) => {
      if (!active || running) return;
      running = true;
      setBusy(true);
      setError("");
      clearTimeout(timer);
      try {
        const data: Archive & { worked: boolean } = await request(
          "/api/calendar/history",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: start ? "start" : "continue", knownVersion:snapshot?.version }),
          },
        );
        const refreshed = await read(data);
        if (active)
          timer = setTimeout(
            () => void run(),
            data.worked && !refreshed?.coverage?.complete ? 500 : 300000,
          );
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Calendar sync paused.",
          );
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
        const data = await read();
        shouldSync = !!data?.enrolled;
      } catch {
        if (active) {
          setError("Could not finish reading saved history. Retry loading; saved events and sync checkpoints are preserved.");
          setLoaded(true);
        }
      } finally { running = false; }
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
