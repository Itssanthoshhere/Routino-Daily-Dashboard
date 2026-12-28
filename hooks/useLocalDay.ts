"use client";
import { useContext, useEffect, useState } from "react";
import { InitialCalendarDayContext } from "@/components/CalendarDayProvider";

/** Refresh date-based counters at local midnight and after a sleeping tab resumes. */
export function useLocalDay(): Date {
  const initialDay = useContext(InitialCalendarDayContext);
  // Local noon preserves the serialized day in any timezone; the existing effect
  // then switches to the browser clock and retains midnight/focus refreshes.
  const [now, setNow] = useState(() =>
    initialDay ? new Date(`${initialDay}T12:00:00`) : new Date(),
  );
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      const date = new Date();
      setNow(date);
      const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
      timer = setTimeout(refresh, midnight.getTime() - date.getTime() + 50);
    };
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return now;
}
