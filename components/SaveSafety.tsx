"use client";
import { useEffect, useState } from "react";
import { browserQuotaPaused, quotaMessage } from "@/lib/databaseQuota";
import { pendingSaveSnapshot } from "@/lib/pendingSaveExport";
export function useQuotaPause(account?: string | null) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const check = () => setPaused(browserQuotaPaused(account));
    check();
    window.addEventListener("routino:database-quota", check);
    window.addEventListener("storage", check);
    return () => {
      window.removeEventListener("routino:database-quota", check);
      window.removeEventListener("storage", check);
    };
  }, [account]);
  return paused;
}
export function SaveSafety({
  email,
  syncing,
  error,
  confirmedAt,
  trackerStatus,
  inspection = 0,
}: {
  inspection?: number;
  email?: string | null;
  syncing?: boolean;
  error?: boolean;
  confirmedAt: string | null;
  trackerStatus?: string;
}) {
  const paused = useQuotaPause(email),
    [snapshot, setSnapshot] = useState<ReturnType<typeof pendingSaveSnapshot> | null>(null),
    [failure, setFailure] = useState(""),
    [message, setMessage] = useState("");
  useEffect(() => {
    const inspect = () => {
      try {
        setSnapshot(email ? pendingSaveSnapshot(localStorage, email) : null);
        setFailure("");
      } catch {
        setSnapshot(null);
        setFailure("Local pending changes could not be inspected. Keep browser storage intact.");
      }
    };
    inspect();
    window.addEventListener("storage", inspect);
    return () => window.removeEventListener("storage", inspect);
  }, [email, syncing, error, confirmedAt, trackerStatus, paused, inspection]);
  const pending = !!snapshot?.core || !!snapshot?.trackers;
  return (
    <section
      aria-label="Save confirmation and recovery"
      className="mt-4 rounded-2xl border border-line bg-[#f5f7f1] p-4 text-xs"
    >
      <h4 className="font-semibold">Save confirmation & recovery</h4>
      <p role="status" className="mt-2">
        {paused
          ? quotaMessage
          : !email
            ? "Device only. Sign in for database confirmation."
            : pending
              ? "Saved on this device. Pending changes are not yet confirmed in the database."
              : syncing
                ? "Checking database confirmation…"
                : error || trackerStatus === "error" || trackerStatus === "conflict"
                  ? "Database confirmation needs attention. An empty queue does not establish that sync succeeded."
                  : trackerStatus === "local"
                    ? "Local storage is active. Cross-device database sync is not confirmed."
                    : confirmedAt
                      ? `No pending local changes found. Last recorded database confirmation: ${new Date(confirmedAt).toLocaleString()}.`
                      : "No pending local changes found. Database sync has not been confirmed this session."}
      </p>
      <p className="mt-2 text-gray-700">
        Keep local storage until pending changes are confirmed. This export is a recovery file, not
        a cloud save.
      </p>
      <button
        type="button"
        disabled={!email || !snapshot || !pending}
        className="mt-3 min-h-10 rounded-xl border border-line bg-white px-3 py-2 font-semibold disabled:opacity-40"
        onClick={() => {
          try {
            if (!email) return;
            const fresh = pendingSaveSnapshot(localStorage, email);
            const url = URL.createObjectURL(
              new Blob([JSON.stringify(fresh, null, 2)], { type: "application/json" }),
            );
            const link = document.createElement("a");
            link.href = url;
            link.download = "routino-pending-changes.json";
            link.click();
            URL.revokeObjectURL(url);
            setMessage(
              "Pending changes exported locally. The queues were not cleared. Keep the file private.",
            );
          } catch (e) {
            setFailure(e instanceof Error ? e.message : "Could not export pending changes.");
          }
        }}
      >
        Export pending changes
      </button>
      {message && (
        <p role="status" className="mt-2">
          {message}
        </p>
      )}
      {failure && (
        <p role="alert" className="mt-2 text-red-700">
          {failure}
        </p>
      )}
    </section>
  );
}
