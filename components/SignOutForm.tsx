"use client";

import type { ReactNode } from "react";
import { disconnectGoogle } from "@/app/actions";

export function SignOutForm({ children }: { children: ReactNode }) {
  return <form action={disconnectGoogle} className="mt-6 space-y-2.5" onSubmit={() => {
    // Forget offline account selection, while preserving its saved records.
    try { localStorage.removeItem("routino_verified_workspace_account"); } catch {}
  }}>{children}</form>;
}
