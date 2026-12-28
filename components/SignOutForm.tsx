"use client";

import type { ReactNode } from "react";
import { useRef } from "react";
import { disconnectGoogle } from "@/app/actions";
import { clearCalendarCache } from "@/lib/calendarHistoryCache";

export function SignOutForm({ children }: { children: ReactNode }) {
  const cleared = useRef(false);
  return (
    <form
      action={disconnectGoogle}
      className="mt-6 space-y-2.5"
      onSubmit={async (event) => {
        if (!cleared.current) {
          event.preventDefault();
          const form = event.currentTarget;
          await clearCalendarCache();
          cleared.current = true;
          form.requestSubmit();
          return;
        }
        // Forget offline account selection, while preserving its saved records.
        try {
          localStorage.removeItem("routino_verified_workspace_account");
        } catch {}
      }}
    >
      {children}
    </form>
  );
}
