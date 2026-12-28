"use client";

import { useEffect, useRef, useState } from "react";
import { pendingResumeChanges, resumeSyncStatus } from "@/lib/resumeSyncStatus";

type Props = {
  account: string | null;
  checking: boolean;
  saving: boolean;
  error: boolean;
  localOnly: boolean;
  checkedAt: number | null;
  trackerCheckedAt: number | null;
  onOpenSyncCenter: () => void;
};

/** Report actual core/tracker refreshes; never schedule a duplicate sync or write records. */
export function ResumeSyncStatus(props: Props) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const summaryRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      const details = detailsRef.current;
      if (details?.open && event.target instanceof Node && !details.contains(event.target))
        details.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !detailsRef.current?.open) return;
      event.preventDefault();
      detailsRef.current.open = false;
      summaryRef.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const [online, setOnline] = useState(true);
  const [now, setNow] = useState(0);
  const [queue, setQueue] = useState({
    pending: false,
    unreadable: false,
    account: undefined as string | null | undefined,
  });
  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine);
      setNow(Date.now());
      setQueue({
        ...pendingResumeChanges({ getItem: (key) => localStorage.getItem(key) }, props.account),
        account: props.account,
      });
    };
    update();
    const visible = () => {
      if (document.visibilityState === "visible") update();
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("storage", update);
    window.addEventListener("focus", update);
    window.addEventListener("pageshow", update);
    document.addEventListener("visibilitychange", visible);
    const interval = window.setInterval(visible, 30000);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("storage", update);
      window.removeEventListener("focus", update);
      window.removeEventListener("pageshow", update);
      document.removeEventListener("visibilitychange", visible);
      window.clearInterval(interval);
    };
  }, [
    props.account,
    props.checking,
    props.saving,
    props.error,
    props.checkedAt,
    props.trackerCheckedAt,
  ]);
  const status = resumeSyncStatus(
    {
      ...props,
      signedIn: !!props.account,
      online,
      checking: props.checking || queue.account !== props.account,
      pending: queue.account === props.account && queue.pending,
      error: props.error || (queue.account === props.account && queue.unreadable),
    },
    now,
  );
  const formatCheck = (value: number | null) =>
    value ? new Date(value).toLocaleString() : "Not checked this session";
  return (
    <details
      ref={detailsRef}
      className="workspace-resume-status relative w-full text-[10.5px]"
      onToggle={(event) => {
        if (!event.currentTarget.open) return;
        setOnline(navigator.onLine);
        setNow(Date.now());
        setQueue({
          ...pendingResumeChanges({ getItem: (key) => localStorage.getItem(key) }, props.account),
          account: props.account,
        });
      }}
    >
      <summary
        ref={summaryRef}
        className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
        aria-label={`Sync details: ${status.label}`}
      >
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${status.tone === "success" ? "bg-emerald-600" : status.tone === "warning" ? "bg-amber-600" : status.tone === "busy" ? "animate-pulse bg-forest" : "bg-slate-400"}`}
        />
        <span
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={status.tone === "warning" ? "text-amber-800" : "text-muted"}
        >
          {status.label}
        </span>
        <span aria-hidden="true" className="text-muted">
          ⌄
        </span>
      </summary>
      <div className="absolute left-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-3rem)] space-y-2 rounded-xl border border-line bg-white p-4 text-xs text-ink shadow-xl">
        <h3 className="font-semibold">Workspace sync</h3>
        <p>
          {online ? "Online" : "Offline"} ·{" "}
          {props.account ? "Account workspace" : "Local device only"}
        </p>
        <p>Workspace last checked: {formatCheck(props.checkedAt)}</p>
        <p>Trackers last checked: {formatCheck(props.trackerCheckedAt)}</p>
        <p>
          Pending changes:{" "}
          {queue.account !== props.account
            ? "Checking…"
            : queue.unreadable
              ? "Could not read this device’s queue"
              : queue.pending
                ? "Waiting to sync — see Sync Center for details"
                : "None in this device’s workspace and tracker queues"}
        </p>
        <button
          type="button"
          className="btn-theme rounded-lg border border-line px-3 py-2 font-semibold text-forest transition-colors"
          onClick={(event) => {
            event.currentTarget.closest("details")?.removeAttribute("open");
            props.onOpenSyncCenter();
          }}
        >
          Open Sync Center
        </button>
      </div>
    </details>
  );
}
