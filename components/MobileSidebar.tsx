"use client";

import { UserGuideLink } from "@/components/UserGuideLink";
import { useEffect, useRef } from "react";
import {
  CalendarDays,
  Sparkles,
  X,
  Mail,
  MoreHorizontal,
  Keyboard,
  FolderOpen,
} from "lucide-react";
import { dashboardNavigation as navItems } from "@/lib/dashboardNavigation";
import { appConfig } from "@/lib/config";

type MobileSidebarProps = {
  isOpen: boolean;
  onClose: () => void;
  activeNav: string;
  onSelectNav: (label: string) => void;
  unreadCount: number | string | null;
  isConnected: boolean;
  isOutlookConnected?: boolean;
  onOpenPreferences?: () => void;
  onOpenShortcuts?: () => void;
};

export function MobileSidebar({
  isOpen,
  onClose,
  activeNav,
  onSelectNav,
  unreadCount,
  isConnected,
  isOutlookConnected = false,
  onOpenPreferences,
  onOpenShortcuts,
}: MobileSidebarProps) {
  const drawerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    drawerRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex xl:hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Workspace navigation"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onClose();
          }
          if (event.key !== "Tab") return;
          const controls = drawerRef.current?.querySelectorAll<HTMLElement>(
            "button:not(:disabled), a[href]",
          );
          if (!controls?.length) return;
          const first = controls[0],
            last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
        className="relative flex w-[280px] max-w-[85vw] flex-col bg-[#fbfcf8] p-6 shadow-2xl animate-in slide-in-from-left duration-200 overflow-y-auto max-h-[100dvh]"
      >
        <div className="flex items-center justify-between pb-6">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/favicon.svg" alt="Routino" className="h-9 w-9 rounded-[13px]" />
            <span className="text-[16px] font-bold tracking-tight">
              {appConfig.name.toLowerCase()}
              <span className="text-[#9eaaa1]">.</span>
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-[#edf0e9] hover:text-ink transition"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <p className="px-2 text-[10px] font-semibold uppercase tracking-[.16em] text-[#a2aaa2]">
          Workspace
        </p>

        <nav className="mt-3 space-y-1">
          {navItems.map(({ icon: Icon, label }) => (
            <button
              key={label}
              aria-current={activeNav === label ? "page" : undefined}
              onClick={() => {
                onSelectNav(label);
                onClose();
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] transition ${
                activeNav === label
                  ? "bg-[#fdf2f2] font-semibold text-forest"
                  : "text-[#77827b] hover:bg-[#f1f3ed]"
              }`}
            >
              <Icon size={16} />
              {label}
              {label === "Inbox" && unreadCount !== null && (
                <span
                  aria-label={
                    unreadCount === "—"
                      ? "48-hour unread count unavailable"
                      : `${unreadCount} unread in the last 48 hours`
                  }
                  title={
                    unreadCount === "—"
                      ? "48-hour unread count unavailable; refresh account sync"
                      : "Unread in the last 48 hours · Gmail excludes Promotions and Social"
                  }
                  className="ml-auto rounded-full bg-[#f0dfc4] px-2 py-0.5 text-[10px] font-bold text-[#9b6c2a]"
                >
                  {unreadCount}
                  <span className="ml-1 text-[8px] font-medium">48h</span>
                </span>
              )}
            </button>
          ))}
          {onOpenShortcuts && (
            <button
              onClick={() => {
                onClose();
                onOpenShortcuts();
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13px] text-[#77827b] hover:bg-[#f1f3ed] hover:text-ink transition"
            >
              <span className="flex items-center gap-3">
                <Keyboard size={16} />
                Shortcuts
              </span>
              <kbd className="rounded bg-[#f1f3ed] px-1.5 py-0.5 text-[9px] font-mono font-bold text-muted">
                ?
              </kbd>
            </button>
          )}
          <UserGuideLink onOpen={onClose} />
        </nav>

        <div className="mt-8">
          <p className="px-2 text-[10px] font-semibold uppercase tracking-[.16em] text-[#a2aaa2]">
            Connected apps
          </p>
          <div className="mt-3 space-y-1">
            <div className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[12px] text-[#58645c]">
              <span className="grid h-6 w-6 place-items-center rounded-lg bg-white text-[#4285f4] shadow-sm">
                <CalendarDays size={14} />
              </span>
              Google Calendar
              <span
                className={`ml-auto h-1.5 w-1.5 rounded-full ${
                  isConnected ? "bg-forest" : "bg-[#efbd60]"
                }`}
              />
            </div>
            <div className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[12px] text-[#58645c]">
              <span className="grid h-6 w-6 place-items-center rounded-lg bg-white text-[#d86b5b] shadow-sm">
                <Mail size={14} />
              </span>
              Gmail
              <span
                className={`ml-auto h-1.5 w-1.5 rounded-full ${
                  isConnected ? "bg-forest" : "bg-[#efbd60]"
                }`}
              />
            </div>
            <div className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[12px] text-[#58645c]">
              <span className="grid h-6 w-6 place-items-center rounded-lg bg-white text-[#6088d1] shadow-sm">
                <FolderOpen size={14} />
              </span>
              Google Drive
              <span
                className={`ml-auto h-1.5 w-1.5 rounded-full ${
                  isConnected ? "bg-forest" : "bg-[#efbd60]"
                }`}
              />
            </div>
            <div className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[12px] text-[#58645c]">
              <span className="grid h-6 w-6 place-items-center rounded-lg bg-white text-[#0078d4] shadow-sm">
                <CalendarDays size={14} />
              </span>
              Outlook Calendar
              <span
                className={`ml-auto h-1.5 w-1.5 rounded-full ${
                  isOutlookConnected ? "bg-forest" : "bg-[#efbd60]"
                }`}
              />
            </div>
            <div className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[12px] text-[#58645c]">
              <span className="grid h-6 w-6 place-items-center rounded-lg bg-white text-[#0078d4] shadow-sm">
                <Mail size={14} />
              </span>
              Outlook Mail
              <span
                className={`ml-auto h-1.5 w-1.5 rounded-full ${
                  isOutlookConnected ? "bg-forest" : "bg-[#efbd60]"
                }`}
              />
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-2xl bg-forest p-4 text-white">
          <div className="mb-2 flex items-center justify-between text-accent">
            <div className="flex items-center gap-2">
              <Sparkles size={15} />
              <span className="text-[11px] font-semibold">A calmer day</span>
            </div>
            {onOpenPreferences && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPreferences();
                }}
                className="rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white transition-colors"
                title="Preferences"
                aria-label="Preferences"
              >
                <MoreHorizontal size={15} />
              </button>
            )}
          </div>
          <p className="text-[11px] leading-relaxed text-white/70">
            Spend your hours intentionally on what matters.
          </p>
        </div>
      </div>
    </div>
  );
}
