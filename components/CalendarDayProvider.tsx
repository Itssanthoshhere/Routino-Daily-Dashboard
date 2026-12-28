"use client";

import { createContext, type ReactNode } from "react";

/** Serialized with the HTML so the first browser render uses the same calendar day. */
export const InitialCalendarDayContext = createContext<string | null>(null);

export function CalendarDayProvider({
  initialDay,
  children,
}: {
  initialDay: string;
  children: ReactNode;
}) {
  return (
    <InitialCalendarDayContext.Provider value={initialDay}>
      {children}
    </InitialCalendarDayContext.Provider>
  );
}
