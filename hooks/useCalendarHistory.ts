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
};
export function useCalendarHistory(account: string | null, connected: boolean) {
  const [events, setEvents] = useState<DashboardEvent[]>([]),
    [coverage, setCoverage] = useState<HistoryCoverage | null>(null),
    [enrolled, setEnrolled] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [loaded, setLoaded] = useState(false);
  const runner = useRef<(start: boolean) => void>(() => {});
  useEffect(() => {
    let active = true,
      running = false,
      timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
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
    const request = async (url: string, init?: RequestInit) => {
      const response = await fetch(url, {
        ...init,
        cache: "no-store",
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(55000),
        ]),
      });
      const data = await response.json();
      if (!response.ok)
        throw Error(data.error || "Could not read calendar history.");
      return data;
    };
    const read = async (first?: Archive) => {
      let data: Archive = first || (await request("/api/calendar/history")),
        all = [...data.events];
      const initial = data;
      const seen = new Set<string>();
      while (data.nextCursor) {
        if (seen.has(data.nextCursor))
          throw Error(
            "Archive pagination paused. Retry to load all saved events.",
          );
        seen.add(data.nextCursor);
        data = await request(
          "/api/calendar/history?cursor=" + encodeURIComponent(data.nextCursor),
        );
        all.push(...data.events);
      }
      if (!active) return;
      setEvents(Array.from(new Map(all.map((event) => [event.id, event])).values()));
      setCoverage(initial.coverage);
      setEnrolled(initial.enrolled);
      setLoaded(true);
      return {...data,coverage:initial.coverage,enrolled:initial.enrolled};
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
            body: JSON.stringify({ action: start ? "start" : "continue" }),
          },
        );
        await read(data);
        if (active)
          timer = setTimeout(
            () => void run(),
            data.worked && !data.coverage?.complete ? 500 : 300000,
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
    void read()
      .then((data) => {
        if (active && data?.enrolled) void run();
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not read calendar history.",
          );
          setLoaded(true);
        }
      });
    const focus = () => {
      if (document.visibilityState === "visible" && !running)
        void read()
          .then((data) => {
            if (data?.enrolled) void run();
          })
          .catch(() => {});
    };
    window.addEventListener("focus", focus);
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
      window.removeEventListener("focus", focus);
      runner.current = () => {};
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
  };
}
