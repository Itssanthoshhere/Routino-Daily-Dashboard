"use client";
import { ExpenseDuplicates } from "@/components/ExpenseDuplicates";
import { CinemaTracker } from "@/components/CinemaTracker";
import { TypingPracticePanel } from "@/components/TypingPracticePanel";
import { isTypingHabit } from "@/lib/habitCounter";
import { journalExpensesCsv } from "@/lib/journalCsv";
import { withManualTrackers, type ManualTrackerRecords } from "@/lib/manualTrackers";
import { primaryJournalKey } from "@/lib/journalCatalog";
import { mergeTrackerSync } from "@/lib/trackerSyncState";
import { journalBudgetUsage } from "@/lib/journalBudget";
import { workspaceScrollBehavior } from "@/lib/workspacePreferences";
import type { UnifiedReminder } from "@/lib/unifiedReminders";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Zap,
  Wallet,
  Briefcase,
  Hourglass,
  Laptop,
  RefreshCw,
  ExternalLink,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  TrendingUp,
  Sparkles,
  ChevronRight,
  AlertCircle,
  Building2,
  MapPin,
  Check,
  X,
  CreditCard,
  DollarSign,
  Share2,
  GraduationCap,
  Award,
  Landmark,
  Key,
  ShieldCheck,
  Copy,
  Activity,
  Download,
  FileText,
  CheckSquare,
  Keyboard,
} from "lucide-react";
import type {
  DashboardEvent,
  TrackersData,
  TrackerEBReading,
  TrackerExpense,
  TrackerJobApplication,
  TrackerAntigravityToken,
  Habit,
} from "@/types/dashboard";
import { SEED_TRACKERS_DATA } from "@/lib/trackersSeed";

import { subscriptionsFromJournals } from "@/lib/subscriptionJournal";
import { AirtelRenewal } from "@/components/AirtelRenewal";
import { journalMonth } from "@/lib/journalMonth";
import { JournalSummaries, JournalSourceNotice } from "@/components/JournalSummaries";
import { MonthlySpending } from "@/components/MonthlySpending";
import { AirtelRechargeTracker } from "@/components/AirtelRechargeTracker";
import { SubscriptionManager } from "@/components/SubscriptionManager";
import type { AssetRecords } from "@/types/assets";
import type { TrackerPurchase } from "@/types/trackers";
import { useNoteConnections } from "@/components/NoteConnections";
import { AssetDetail } from "@/components/AssetDetail";
import { assetLinkId } from "@/lib/assetPlanning";
import { AssetManagement } from "@/components/AssetManagement";
import { DocumentLibrary } from "@/components/DocumentLibrary";
import { documentLibrary } from "@/lib/documentLibrary";
import { assetDocumentKey } from "@/lib/assetDocuments";
import type { AssetDocuments } from "@/types/documents";
import { emptyAirtelData, type AirtelData } from "@/types/airtel";
import type { Subscription } from "@/types/subscriptions";

export type TrackersTabKey =
  | "eb"
  | "expenses"
  | "cinema"
  | "typing"
  | "tokens"
  | "codex"
  | "investments"
  | "placements"
  | "life"
  | "purchases"
  | "subscriptions"
  | "airtel";
type TabKey = TrackersTabKey;

export type TrackersViewProps = {
  habits?: Habit[];
  calendarEvents?: DashboardEvent[];
  googleConnected?: boolean;
  expenseRequest?: { journalKey: string; expenseId: string; token: number };
  onExpenseRequestHandled?: (token: number) => void;
  manualTrackerRecords?: ManualTrackerRecords;
  onManualTrackerRecordsChange?: (records: ManualTrackerRecords) => boolean;
  reminderTarget?: UnifiedReminder | null;
  onReminderHandled?: () => void;
  assetRecords?: AssetRecords;
  onAssetRecordsChange?: (records: AssetRecords) => void;
  onAssetWarrantyReminder?: (key: string, name: string, date: string) => void;
  assetDocuments?: AssetDocuments;
  onAssetDocumentsChange?: (documents: AssetDocuments) => void;
  onRenewalTask?: (subscription: Subscription, date: string) => void;
  airtel?: AirtelData;
  onRechargeRenewal?: (patch: {
    airtel: AirtelData;
    subscriptions: Subscription[];
  }) => boolean | void;
  onAirtelChange?: (data: AirtelData) => void;
  trackerSyncStatus?: string;
  trackerSyncMessage?: string;
  onRetryTrackerSync?: () => void;
  onReloadTrackers?: () => void;
  onExportTrackerDraft?: () => void;
  onJournalSubscriptions?: (subscriptions: Subscription[]) => void;
  subscriptions?: Subscription[];
  onSubscriptionsChange?: (next: Subscription[]) => boolean | void;
  subscriptionsDisabled?: boolean;
  initialTab?: TrackersTabKey;
  tabChangeKey?: number;
  onTabChange?: (tab: TrackersTabKey) => void;
  onTypingHabitChange?: (habitId: string, updates: Partial<Habit>) => void;
};

function formatPlacementDate(dateStr?: string): string {
  if (!dateStr || !dateStr.trim()) return "Recently";
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split("-").map(Number);
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    return `${d} ${months[m - 1]} ${y}`;
  }
  return trimmed;
}

export type ExtractedActionLink = {
  url: string;
  label: string;
  type: "drive" | "form" | "test" | "meeting" | "github" | "generic";
};

export function extractActionLinks(text?: string): ExtractedActionLink[] {
  if (!text || !text.trim()) return [];

  const urlRegex = /(https?:\/\/[^\s,;)"'>]+)/gi;
  const matches = text.match(urlRegex);
  if (!matches) return [];

  const seen = new Set<string>();
  const links: ExtractedActionLink[] = [];

  for (const rawUrl of matches) {
    const url = rawUrl.replace(/[.,;!?)]+$/, "");
    if (seen.has(url)) continue;
    seen.add(url);

    const urlLower = url.toLowerCase();
    const urlIndex = text.indexOf(rawUrl);
    const precedingText =
      urlIndex > 0 ? text.substring(Math.max(0, urlIndex - 50), urlIndex).toLowerCase() : "";

    let label = "Open Link";
    let type: ExtractedActionLink["type"] = "generic";

    if (precedingText.includes("confirmation form") || precedingText.includes("confirm form")) {
      label = "Confirmation Form";
      type = "form";
    } else if (
      precedingText.includes("submission form") ||
      precedingText.includes("submit form") ||
      precedingText.includes("submit here")
    ) {
      label = "Submission Form";
      type = "form";
    } else if (
      precedingText.includes("task brief") ||
      precedingText.includes("assignment brief") ||
      precedingText.includes("problem statement")
    ) {
      label = "Open Task Brief";
      type = "drive";
    } else if (
      precedingText.includes("test link") ||
      precedingText.includes("oa link") ||
      precedingText.includes("assessment")
    ) {
      label = "Test Link";
      type = "test";
    } else if (
      urlLower.includes("drive.google.com") ||
      urlLower.includes("docs.google.com/document")
    ) {
      label = "Open Task Brief";
      type = "drive";
    } else if (urlLower.includes("forms.gle") || urlLower.includes("docs.google.com/forms")) {
      label = "Submission Form";
      type = "form";
    } else if (
      urlLower.includes("hackerrank.com") ||
      urlLower.includes("hackerearth.com") ||
      urlLower.includes("unstop.com") ||
      urlLower.includes("codility.com")
    ) {
      label = "Test Portal";
      type = "test";
    } else if (
      urlLower.includes("meet.google.com") ||
      urlLower.includes("zoom.us") ||
      urlLower.includes("teams.microsoft.com")
    ) {
      label = "Meeting Link";
      type = "meeting";
    } else if (urlLower.includes("github.com")) {
      label = "GitHub Repo";
      type = "github";
    } else {
      try {
        const host = new URL(url).hostname.replace(/^www\./, "");
        label = `Open ${host}`;
      } catch {
        label = "Open Link";
      }
    }

    links.push({ url, label, type });
  }

  return links;
}

function renderLinkIcon(type: ExtractedActionLink["type"]) {
  switch (type) {
    case "drive":
      return <FileText size={11} className="text-[#0284c7]" />;
    case "form":
      return <CheckSquare size={11} className="text-[#7c3aed]" />;
    case "test":
      return <Sparkles size={11} className="text-[#ea580c]" />;
    case "meeting":
      return <ExternalLink size={11} className="text-[#16a34a]" />;
    case "github":
      return <ExternalLink size={11} className="text-[#18181b]" />;
    default:
      return <ExternalLink size={11} className="text-forest" />;
  }
}

function getPlacementTimelineFreshness(
  appliedDateStr?: string,
  status = "",
): {
  label: string;
  badgeClass: string;
  daysAgo: number;
} {
  const isRejected = status.toLowerCase().includes("reject");
  const isOffer = status.toLowerCase().includes("offer");

  if (!appliedDateStr || !appliedDateStr.trim()) {
    return {
      label: "Date N/A",
      badgeClass: "bg-[#f1f3ed] text-[#475248] border border-[#e2e5dc]",
      daysAgo: 0,
    };
  }

  const trimmed = appliedDateStr.trim();
  let appDate: Date | null = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split("-").map(Number);
    appDate = new Date(y, m - 1, d);
  } else {
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) appDate = parsed;
  }

  if (!appDate) {
    return {
      label: formatPlacementDate(appliedDateStr),
      badgeClass: "bg-[#f1f3ed] text-[#475248] border border-[#e2e5dc]",
      daysAgo: 0,
    };
  }

  const now = new Date();
  const d1 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const d2 = new Date(appDate.getFullYear(), appDate.getMonth(), appDate.getDate());
  const diffMs = d1.getTime() - d2.getTime();
  const daysAgo = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (isOffer) {
    return {
      label: daysAgo <= 0 ? "Offer Today" : `Offer · ${daysAgo}d ago`,
      badgeClass: "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]",
      daysAgo,
    };
  }

  if (isRejected) {
    return {
      label: daysAgo <= 0 ? "Closed Today" : `Closed · ${daysAgo}d ago`,
      badgeClass: "bg-[#fef2f2] text-[#991b1b] border border-[#fecaca]",
      daysAgo,
    };
  }

  if (daysAgo <= 0) {
    return {
      label: "Applied Today · Active",
      badgeClass: "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]",
      daysAgo,
    };
  }
  if (daysAgo === 1) {
    return {
      label: "Applied 1d ago · Active",
      badgeClass: "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]",
      daysAgo,
    };
  }
  if (daysAgo <= 7) {
    return {
      label: `Applied ${daysAgo}d ago · Active`,
      badgeClass: "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]",
      daysAgo,
    };
  }
  if (daysAgo <= 21) {
    return {
      label: `Applied ${daysAgo}d ago · In Progress`,
      badgeClass: "bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]",
      daysAgo,
    };
  }
  if (daysAgo <= 45) {
    return {
      label: `Applied ${daysAgo}d ago · Aging`,
      badgeClass: "bg-[#fffbeb] text-[#b45309] border border-[#fde68a]",
      daysAgo,
    };
  }
  return {
    label: `Applied ${daysAgo}d ago · Stale`,
    badgeClass: "bg-[#fdf2f2] text-[#991b1b] border border-[#fecaca]",
    daysAgo,
  };
}

function getDeviceLifecycleBadge(
  daysSince?: number,
  product = "",
  model = "",
): { label: string; badgeClass: string } {
  const combined = `${product} ${model}`.toLowerCase();
  if (combined.includes("applecare")) {
    return {
      label: "AppleCare+ listed · Verify expiry",
      badgeClass: "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]",
    };
  }
  if (!daysSince || isNaN(daysSince) || daysSince <= 0) {
    return {
      label: "Recent Purchase",
      badgeClass: "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]",
    };
  }
  if (daysSince <= 365) {
    return {
      label: "< 1 Yr · Check warranty terms",
      badgeClass: "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]",
    };
  }
  if (daysSince <= 1095) {
    return {
      label: "1–3 Yrs · Mid Lifecycle",
      badgeClass: "bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]",
    };
  }
  return {
    label: "3+ Yrs · Mature / Replacement Horizon",
    badgeClass: "bg-[#fffbeb] text-[#b45309] border border-[#fde68a]",
  };
}

export function TrackersView({
  habits = [],
  calendarEvents = [],
  googleConnected = false,
  expenseRequest,
  onExpenseRequestHandled,
  manualTrackerRecords,
  onManualTrackerRecordsChange,
  reminderTarget,
  onReminderHandled,
  assetRecords = {},
  onAssetRecordsChange,
  onAssetWarrantyReminder,
  assetDocuments = {},
  onAssetDocumentsChange,
  onRenewalTask,
  initialTab,
  tabChangeKey,
  onTabChange,
  onTypingHabitChange,
  onJournalSubscriptions,
  subscriptions = [],
  onSubscriptionsChange,
  subscriptionsDisabled,
  airtel,
  onAirtelChange,
  onRechargeRenewal,
  trackerSyncStatus,
  trackerSyncMessage,
  onRetryTrackerSync,
  onReloadTrackers,
  onExportTrackerDraft,
}: TrackersViewProps = {}) {
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab || "eb");
  const typingHabit = habits.find((habit) => isTypingHabit(habit) && !habit.archived) ?? null;
  const today = (() => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  })();

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      });
    }
  }, [initialTab, tabChangeKey]);

  const handleTabSelect = (tab: TabKey) => {
    setActiveTab(tab);
    onTabChange?.(tab);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      });
    }
  };
  const [sourceData, setData] = useState<TrackersData>(SEED_TRACKERS_DATA);
  const data = useMemo(
    () => withManualTrackers(sourceData, manualTrackerRecords),
    [sourceData, manualTrackerRecords],
  );
  const [manualSaveError, setManualSaveError] = useState("");
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncStr, setLastSyncStr] = useState<string>("Just now");

  useEffect(() => {
    if (data.isLive && data.journals && !subscriptionsDisabled) {
      onJournalSubscriptions?.(
        subscriptionsFromJournals(data.journals, new Date().toLocaleDateString("en-CA")),
      );
    }
  }, [data, subscriptionsDisabled, onJournalSubscriptions]);

  // Filtering states
  const [selectedJournalKey, setSelectedJournalKey] = useState<string>("");
  const expenseSearchResultRef = useRef<HTMLDivElement>(null);
  const [focusedExpense, setFocusedExpense] = useState<string | null>(null);
  const appliedExpenseRequest = useRef<number | null>(null);
  const [expenseSearch, setExpenseSearch] = useState("");
  const [expenseMonthFilter, setExpenseMonthFilter] = useState("all");
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState("all");
  const [expenseVisibleCount, setExpenseVisibleCount] = useState<number>(50);
  const [ebCycleFilter, setEbCycleFilter] = useState("all");
  const [ebReadingsVisibleCount, setEbReadingsVisibleCount] = useState<number>(20);
  const [placementSearch, setPlacementSearch] = useState("");
  const [placementStatusFilter, setPlacementStatusFilter] = useState("all");
  const [placementSourceFilter, setPlacementSourceFilter] = useState("all");
  const [copiedJobId, setCopiedJobId] = useState<string | null>(null);

  const handleCopyJobDetails = useCallback((job: TrackerJobApplication) => {
    const lines = [
      `🏢 Company: ${job.company}`,
      `💼 Role: ${job.role}`,
      `📍 Location: ${job.location || "Remote / Co-located"}`,
      `🏷️ Status: ${job.status}`,
      `📅 Applied: ${formatPlacementDate(job.appliedDate)}`,
    ];
    if (job.recruiter) lines.push(`👤 Recruiter: ${job.recruiter}`);
    if (job.interviewStage) lines.push(`🎯 Stage: ${job.interviewStage}`);
    if (job.nextAction) lines.push(`⚡ Action Item: ${job.nextAction}`);
    if (job.lastUpdate) lines.push(`📝 Update: ${job.lastUpdate}`);
    if (job.notes) lines.push(`📌 Notes: ${job.notes}`);

    const extracted = extractActionLinks(`${job.notes || ""} ${job.lastUpdate || ""}`);
    if (extracted.length > 0) {
      lines.push("");
      lines.push("🔗 Action Links:");
      extracted.forEach((l) => lines.push(`- ${l.label}: ${l.url}`));
    }

    const textToCopy = lines.join("\n");
    navigator.clipboard.writeText(textToCopy);
    setCopiedJobId(job.id);
    setTimeout(() => {
      setCopiedJobId(null);
    }, 2000);
  }, []);

  // Purchases filters
  const { target: noteTarget } = useNoteConnections();
  useEffect(() => {
    if (noteTarget?.kind === "asset") {
      setPurchaseSearch("");
      setPurchaseBrandFilter("all");
    }
  }, [noteTarget]);
  const [selectedAssetKey, setSelectedAssetKey] = useState<string | null>(null);
  const [assetLinkError, setAssetLinkError] = useState("");
  const assetNavigation = useRef(0);
  const [reminderError, setReminderError] = useState("");
  const [assetFocus, setAssetFocus] = useState<UnifiedReminder | null>(null);
  useEffect(() => {
    if (!reminderTarget) return;
    setReminderError("");
    if (reminderTarget.target === "purchases" && reminderTarget.assetKey) {
      setActiveTab("purchases");
      const asset = data.purchases.find((p) => assetDocumentKey(p) === reminderTarget.assetKey);
      if (asset) {
        void openAssetDetail(asset);
        setSelectedAssetKey(reminderTarget.assetKey);
        setAssetFocus(reminderTarget);
        setAssetLinkError("");
        setPurchaseSearch("");
        setPurchaseBrandFilter("all");
        onReminderHandled?.();
      } else {
        setSelectedAssetKey(null);
        setAssetFocus(null);
        setAssetLinkError(
          "This asset is not available in the current sheet. Saved care records remain preserved.",
        );
        if (data.isLive) onReminderHandled?.();
      }
    } else if (reminderTarget.target === "airtel") {
      setActiveTab("airtel");
      if (reminderTarget.planId && reminderTarget.planId !== airtel?.plan?.id) {
        setReminderError(
          "The recharge plan changed since this reminder was created. Review recorded history for the original plan.",
        );
        onReminderHandled?.();
        return;
      }
      requestAnimationFrame(() =>
        document
          .getElementById("airtel-current-plan")
          ?.scrollIntoView({ block: "center", behavior: workspaceScrollBehavior() }),
      );
      onReminderHandled?.();
    }
  }, [reminderTarget, data.purchases, data.isLive, airtel?.plan?.id, onReminderHandled]);
  const openAssetDetail = async (asset: TrackerPurchase) => {
    const sequence = ++assetNavigation.current;
    try {
      const key = assetDocumentKey(asset);
      const hash = await assetLinkId(key);
      if (sequence !== assetNavigation.current) return;
      const url = new URL(window.location.href);
      url.searchParams.set("tab", "trackers");
      url.searchParams.set("sub", "purchases");
      url.searchParams.set("asset", hash);
      window.history.pushState({}, "", url.pathname + url.search);
      setSelectedAssetKey(key);
      setAssetLinkError("");
    } catch {
      setAssetLinkError("Could not open this private asset link.");
    }
  };
  const closeAssetDetail = () => {
    setAssetFocus(null);
    assetNavigation.current++;
    setSelectedAssetKey(null);
    setAssetLinkError("");
    const url = new URL(window.location.href);
    url.searchParams.delete("asset");
    window.history.pushState({}, "", url.pathname + url.search);
  };
  useEffect(() => {
    let active = true;
    const resolve = async () => {
      const hash = new URLSearchParams(window.location.search).get("asset");
      if (!hash) {
        setSelectedAssetKey(null);
        return;
      }
      const matches = await Promise.all(
        data.purchases.map(async (asset) => ({
          asset,
          hash: await assetLinkId(assetDocumentKey(asset)),
        })),
      );
      if (!active) return;
      const found = matches.filter((item) => item.hash === hash);
      if (found.length === 1) {
        setSelectedAssetKey(assetDocumentKey(found[0].asset));
        setActiveTab("purchases");
        setAssetLinkError("");
      } else {
        setSelectedAssetKey(null);
        setAssetLinkError(
          "This asset link is not available in the current workspace. Sign in to the same account and refresh your assets.",
        );
      }
    };
    void resolve().catch(() => {
      if (active) setAssetLinkError("Could not read this asset link.");
    });
    window.addEventListener("popstate", resolve);
    return () => {
      active = false;
      window.removeEventListener("popstate", resolve);
    };
  }, [data.purchases]);
  const selectedAsset = data.purchases.find(
    (asset) => assetDocumentKey(asset) === selectedAssetKey,
  );
  const [purchaseSearch, setPurchaseSearch] = useState("");
  const [purchaseBrandFilter, setPurchaseBrandFilter] = useState("all");
  const [purchaseSort, setPurchaseSort] = useState<
    "price-desc" | "price-asc" | "date-desc" | "date-asc"
  >("price-desc");

  // Shared token expiry filters
  const [tokenSearch, setTokenSearch] = useState("");
  const [tokenStatusFilter, setTokenStatusFilter] = useState("all");
  const [tokenProfileFilter, setTokenProfileFilter] = useState("all");
  const [tokenSort, setTokenSort] = useState<
    "cooldown-first" | "available-first" | "days-asc" | "email"
  >("cooldown-first");
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [tokenBatchCopied, setTokenBatchCopied] = useState<string | null>(null);

  useEffect(() => {
    setTokenSearch("");
    setTokenStatusFilter("all");
    setTokenProfileFilter("all");
    setCopiedEmail(null);
    setTokenBatchCopied(null);
  }, [activeTab]);

  const handleCopyEmail = (email: string) => {
    navigator.clipboard.writeText(email);
    setCopiedEmail(email);
    setTimeout(() => setCopiedEmail(null), 1800);
  };

  const handleCopyNextReady = (tokens: TrackerAntigravityToken[]) => {
    const readyList = tokens.filter((t) => t.isAvailable);
    if (readyList.length === 0) return;
    const next = readyList[0];
    navigator.clipboard.writeText(next.email);
    setCopiedEmail(next.email);
    setTokenBatchCopied(`Copied next ready: ${next.email}`);
    setTimeout(() => {
      setCopiedEmail(null);
      setTokenBatchCopied(null);
    }, 2500);
  };

  const handleCopyAllReady = (tokens: TrackerAntigravityToken[]) => {
    const readyEmails = tokens.filter((t) => t.isAvailable).map((t) => t.email);
    if (readyEmails.length === 0) return;
    navigator.clipboard.writeText(readyEmails.join("\n"));
    setTokenBatchCopied(`Copied ${readyEmails.length} ready emails!`);
    setTimeout(() => setTokenBatchCopied(null), 2500);
  };

  // Modals
  const [showAddReadingModal, setShowAddReadingModal] = useState(false);
  const [newReadingVal, setNewReadingVal] = useState("");
  const [newReadingCycle, setNewReadingCycle] = useState("Nov");
  const [newReadingDateTime, setNewReadingDateTime] = useState("");

  const openAddReadingModal = () => {
    setNewReadingVal("");
    setNewReadingCycle("Nov");
    setNewReadingDateTime(
      new Date().toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }),
    );
    setShowAddReadingModal(true);
  };

  const [showAddExpenseModal, setShowAddExpenseModal] = useState(false);
  const [newExpenseItem, setNewExpenseItem] = useState("");
  const [newExpenseAmount, setNewExpenseAmount] = useState("");
  const [newExpenseCategory, setNewExpenseCategory] = useState("Food and Grocery");
  const [newExpenseNotes, setNewExpenseNotes] = useState("");

  // Auto-sync preferences
  const [autoSyncIntervalSec, setAutoSyncIntervalSec] = useState<number>(30); // 30s background auto-sync
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(true);

  const syncSequence = useRef(0);

  // Sync handler (supports silent background sync without locking UI)
  const handleSync = useCallback(async (force = true, isSilent = false) => {
    const sequence = ++syncSequence.current;
    if (!isSilent) setIsSyncing(true);
    setSyncError(null);
    try {
      const res = await fetch(`/api/trackers/sync${force ? "?force=true" : ""}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (sequence !== syncSequence.current) return;
      if (json.success && json.data) {
        setData((previous) => mergeTrackerSync(previous, json.data));
        setLastSyncStr(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
        );
      } else {
        setSyncError(
          json.error || "Could not sync latest rows. Previously loaded data is unchanged.",
        );
      }
    } catch {
      if (sequence === syncSequence.current)
        setSyncError(
          "Network error while syncing Google Sheet. Previously loaded data is unchanged.",
        );
    } finally {
      if (sequence === syncSequence.current) setIsSyncing(false);
    }
  }, []);

  // 1. Initial sync on mount
  useEffect(() => {
    handleSync(false);
  }, [handleSync]);

  // 2. Active background polling interval (every 30s when tab is visible)
  useEffect(() => {
    if (!autoSyncEnabled || autoSyncIntervalSec <= 0) return;
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        handleSync(true, true);
      }
    }, autoSyncIntervalSec * 1000);
    return () => clearInterval(interval);
  }, [autoSyncEnabled, autoSyncIntervalSec, handleSync]);

  // 3. Tab Visibility & Window Focus: Sync automatically without refreshing when switching back from Google Sheets!
  useEffect(() => {
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        handleSync(true, true);
      }
    };

    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    return () => {
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [handleSync]);

  // Manual additions use the existing account-scoped, revision-checked tracker queue.
  const handleAddReading = (e: React.FormEvent) => {
    e.preventDefault();
    const meterReading = Number(newReadingVal);
    const date = newReadingDateTime.trim() ? new Date(newReadingDateTime) : new Date();
    if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now()) {
      setManualSaveError("Enter a valid reading date that is not in the future.");
      return;
    }
    const takenAt = date.toISOString();
    if (!Number.isFinite(meterReading) || meterReading < data.ebMeta.latestReading) {
      setManualSaveError("Enter a valid reading at least as high as the latest meter reading.");
      return;
    }
    const records = manualTrackerRecords || { expenses: [], readings: [] };
    if (
      !onManualTrackerRecordsChange?.({
        ...records,
        readings: [
          ...records.readings,
          {
            id: `manual-${crypto.randomUUID()}`,
            takenAt,
            meterReading,
            previousReading: data.ebMeta.latestReading,
            unitRate: data.ebMeta.currentRate,
            billingCycle: newReadingCycle,
          },
        ],
      })
    ) {
      setManualSaveError(
        "Reading was not saved. Check tracker storage and sync status, then retry.",
      );
      return;
    }
    setManualSaveError("");
    setShowAddReadingModal(false);
    setNewReadingVal("");
    setNewReadingDateTime("");
  };
  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(newExpenseAmount),
      now = new Date();
    if (!newExpenseItem.trim() || !Number.isFinite(amount) || amount <= 0) {
      setManualSaveError("Enter an item and a positive amount.");
      return;
    }
    const year = activeJournal.year;
    if (year !== now.getFullYear()) {
      setManualSaveError("Select the current year's journal to log a new expense.");
      return;
    }
    const dateStr = `${year}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const records = manualTrackerRecords || { expenses: [], readings: [] };
    const row = {
      id: `manual-${crypto.randomUUID()}`,
      journalKey: effectiveJournalKey,
      year,
      month: now.getMonth() + 1,
      day: now.getDate(),
      dateStr,
      amount,
      item: newExpenseItem.trim(),
      category: newExpenseCategory,
      notes: newExpenseNotes,
      balance: null,
    };
    if (!onManualTrackerRecordsChange?.({ ...records, expenses: [...records.expenses, row] })) {
      setManualSaveError(
        "Expense was not saved. Check tracker storage and sync status, then retry.",
      );
      return;
    }
    setManualSaveError("");
    setShowAddExpenseModal(false);
    setNewExpenseItem("");
    setNewExpenseAmount("");
    setNewExpenseNotes("");
  };

  // Export current journal expenses to CSV
  const handleExportExpensesCSV = () => {
    const list = filteredExpenses;
    if (list.length === 0) return;

    const url = URL.createObjectURL(
      new Blob([journalExpensesCsv(list)], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeJournal.key}-expenses.csv`;
    document.body.appendChild(link);
    try {
      link.click();
    } finally {
      link.remove();
      // Let the browser consume the download before releasing its temporary URL.
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  /* ── Computed values ── */
  // Journal sub-sections metadata
  const journalTabs = useMemo(
    () =>
      Object.values(data.journals || {})
        .sort(
          (a, b) =>
            Number(!!a.isPG) - Number(!!b.isPG) ||
            b.year - a.year ||
            Number(!!a.isFamPay) - Number(!!b.isFamPay),
        )
        .map((journal) => ({
          key: journal.key,
          label: journal.title,
          count: journal.expenses.length,
        })),
    [data.journals],
  );
  const effectiveJournalKey = data.journals?.[selectedJournalKey]
    ? selectedJournalKey
    : primaryJournalKey(data.journals || {});
  const activeJournal = useMemo(
    () =>
      data.journals?.[effectiveJournalKey] || {
        key: effectiveJournalKey,
        title: `${effectiveJournalKey} Journal`,
        year: Number(effectiveJournalKey),
        totalSpent: 0,
        totalIncome: 0,
        expenses: data.expenses,
      },
    [data.journals, effectiveJournalKey, data.expenses],
  );

  useEffect(() => {
    if (!expenseRequest || appliedExpenseRequest.current === expenseRequest.token) return;
    if (
      !data.journals?.[expenseRequest.journalKey]?.expenses.some(
        (row) => row.id === expenseRequest.expenseId,
      )
    )
      return;
    appliedExpenseRequest.current = expenseRequest.token;
    setActiveTab("expenses");
    setSelectedJournalKey(expenseRequest.journalKey);
    setExpenseSearch("");
    setExpenseMonthFilter("all");
    setExpenseCategoryFilter("all");
    setExpenseVisibleCount(50);
    setFocusedExpense(expenseRequest.expenseId);
    onExpenseRequestHandled?.(expenseRequest.token);
  }, [expenseRequest, data.journals, onExpenseRequestHandled]);

  useEffect(() => {
    if (!focusedExpense) return;
    const frame = requestAnimationFrame(() =>
      expenseSearchResultRef.current?.scrollIntoView({
        block: "center",
        behavior: workspaceScrollBehavior(),
      }),
    );
    return () => cancelAnimationFrame(frame);
  }, [focusedExpense, effectiveJournalKey]);

  // Expenses filtering & robust sorting (latest on top)
  const filteredExpenses = useMemo(() => {
    const rawList = activeJournal.expenses || [];
    const list = rawList.filter((exp) => {
      if (focusedExpense && exp.id !== focusedExpense) return false;
      const matchesSearch =
        exp.item.toLowerCase().includes(expenseSearch.toLowerCase()) ||
        exp.category.toLowerCase().includes(expenseSearch.toLowerCase()) ||
        (exp.notes && exp.notes.toLowerCase().includes(expenseSearch.toLowerCase()));
      if (!matchesSearch) return false;
      if (expenseMonthFilter !== "all" && journalMonth(exp) !== Number(expenseMonthFilter))
        return false;

      if (expenseCategoryFilter !== "all") {
        if (exp.category.trim().toLowerCase() !== expenseCategoryFilter.trim().toLowerCase())
          return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      // 1. If explicit year/month/day present, sort descending
      if (a.year && b.year && a.month && b.month && a.day && b.day) {
        const valA = a.year * 10000 + a.month * 100 + a.day;
        const valB = b.year * 10000 + b.month * 100 + b.day;
        if (valB !== valA) return valB - valA;
      }
      // 2. Parse date strings
      const tA = new Date(a.dateStr).getTime();
      const tB = new Date(b.dateStr).getTime();
      if (!isNaN(tA) && !isNaN(tB) && tB !== tA) {
        return tB - tA;
      }
      return 0;
    });
  }, [
    activeJournal.expenses,
    expenseSearch,
    expenseCategoryFilter,
    expenseMonthFilter,
    focusedExpense,
  ]);

  // Category Budgets sorted (active & highest budget on top)
  const sortedCategoryBudgets = useMemo(() => {
    return [...data.categoryBudgets].sort((a, b) => {
      if (a.budget > 0 && b.budget === 0) return -1;
      if (a.budget === 0 && b.budget > 0) return 1;
      return b.budget - a.budget;
    });
  }, [data.categoryBudgets]);

  // Unique expense categories for filter chips
  const expenseCategories = useMemo(() => {
    const set = new Set<string>();
    (activeJournal.expenses || []).forEach((e) => {
      if (e.category) set.add(e.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeJournal.expenses]);

  // Total expenses recorded in active journal
  const totalActiveJournalExpense = useMemo(() => {
    return (activeJournal.expenses || []).reduce((acc, curr) => acc + (curr.amount || 0), 0);
  }, [activeJournal.expenses]);

  const budgetMonth =
    expenseMonthFilter === "all" ? new Date().getMonth() + 1 : Number(expenseMonthFilter);
  const budgetMonthLabel = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(activeJournal.year, budgetMonth - 1, 1)));
  const budgetUsage = journalBudgetUsage(
    activeJournal,
    budgetMonth,
    data.budgetSync === "unavailable" ? 0 : data.totalMonthlyBudget,
  );
  const partialJournalSync =
    data.budgetSync === "unavailable" ||
    data.budgetSync === "stale" ||
    Object.values(data.journals || {}).some(
      (journal) =>
        journal.journalSync === "stale" ||
        journal.journalSync === "unavailable" ||
        journal.summarySync === "stale" ||
        journal.summarySync === "unavailable",
    );

  // Active journal category spending breakdown & percentages
  const activeJournalCategoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    let total = 0;
    (activeJournal.expenses || []).forEach((e) => {
      if (e.amount && e.amount > 0) {
        const cat = e.category || "General";
        map[cat] = (map[cat] || 0) + e.amount;
        total += e.amount;
      }
    });

    return Object.entries(map)
      .map(([category, amount]) => ({
        category,
        amount,
        percent: total > 0 ? Math.round((amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [activeJournal.expenses]);

  // EB readings filtered & sorted (recent on top to bottom)
  const filteredReadings = useMemo(() => {
    const list =
      ebCycleFilter === "all"
        ? data.ebReadings
        : data.ebReadings.filter(
            (r) => r.billingCycle.toLowerCase() === ebCycleFilter.toLowerCase(),
          );

    return [...list].sort((a, b) => {
      // Recent on top: highest meter reading first
      if (b.meterReading !== a.meterReading) {
        return b.meterReading - a.meterReading;
      }
      const tA = new Date(a.dateTimeStr).getTime();
      const tB = new Date(b.dateTimeStr).getTime();
      if (!isNaN(tA) && !isNaN(tB)) {
        return tB - tA;
      }
      return 0;
    });
  }, [data.ebReadings, ebCycleFilter]);

  // EB cycles sorted (latest cycle first: Nov, Oct, Sep, Aug)
  const sortedEbCycles = useMemo(() => {
    const cycleOrder: Record<string, number> = { nov: 4, dec: 5, oct: 3, sep: 2, aug: 1 };
    return [...data.ebCycles].sort((a, b) => {
      const orderA = cycleOrder[a.cycle.toLowerCase()] || 0;
      const orderB = cycleOrder[b.cycle.toLowerCase()] || 0;
      return orderB - orderA;
    });
  }, [data.ebCycles]);

  // Dynamic latest EB reading and timestamp from readings data or metadata
  const latestEbReadingItem = useMemo(() => {
    if (!data.ebReadings || data.ebReadings.length === 0) return null;
    return [...data.ebReadings].sort((a, b) => {
      if (b.meterReading !== a.meterReading) return b.meterReading - a.meterReading;
      const tA = new Date(a.dateTimeStr).getTime();
      const tB = new Date(b.dateTimeStr).getTime();
      if (!isNaN(tA) && !isNaN(tB)) return tB - tA;
      return 0;
    })[0];
  }, [data.ebReadings]);

  const displayLatestReading = latestEbReadingItem
    ? latestEbReadingItem.meterReading
    : data.ebMeta.latestReading;
  const displayLatestReadingDate =
    latestEbReadingItem?.dateTimeStr || data.ebMeta.latestReadingDate || "";

  // Dynamic running billing cycle metrics
  const runningEbCycle = useMemo(() => {
    return (
      data.ebCycles.find((c) => c.status === "Running" || c.cycle.toLowerCase() === "nov") ||
      data.ebCycles[data.ebCycles.length - 1]
    );
  }, [data.ebCycles]);

  // EB Smart Insights: daily burn rate, forecast, and roommate division
  const ebInsights = useMemo(() => {
    const cycle = runningEbCycle;
    const unitsUsed = cycle?.unitsUsed ?? 0;
    const rate = data.ebMeta.currentRate || 10;
    const people = cycle?.peopleSharing || 2;

    const now = new Date();
    const daysElapsed = Math.max(1, now.getDate());
    const burnRate = Number((unitsUsed / daysElapsed).toFixed(2));
    const projectedUnits = Math.max(unitsUsed, Math.round(burnRate * 30));
    const projectedTotal = projectedUnits * rate;
    const projectedShare = Math.round(projectedTotal / people);
    const projectedEndMeter = displayLatestReading + Math.max(0, projectedUnits - unitsUsed);

    return {
      daysElapsed,
      burnRate,
      projectedUnits,
      projectedTotal,
      projectedShare,
      projectedEndMeter,
    };
  }, [runningEbCycle, data.ebMeta.currentRate, displayLatestReading]);

  // Active placement applications (not rejected)
  const activeApplications = useMemo(() => {
    return (data.jobApplications || []).filter(
      (j) =>
        !j.status.toLowerCase().includes("reject") &&
        !j.status.toLowerCase().includes("not attend"),
    );
  }, [data.jobApplications]);

  // Unique placement statuses and sources
  const placementStatuses = useMemo(() => {
    const set = new Set<string>();
    (data.jobApplications || []).forEach((j) => {
      if (j.status) set.add(j.status);
    });
    return Array.from(set);
  }, [data.jobApplications]);

  const placementSources = useMemo(() => {
    const set = new Set<string>();
    (data.jobApplications || []).forEach((j) => {
      if (j.source) set.add(j.source);
    });
    return Array.from(set);
  }, [data.jobApplications]);

  // Placement applications filtered
  const filteredPlacements = useMemo(() => {
    return data.jobApplications.filter((job) => {
      const matchSearch =
        job.company.toLowerCase().includes(placementSearch.toLowerCase()) ||
        job.role.toLowerCase().includes(placementSearch.toLowerCase()) ||
        job.location.toLowerCase().includes(placementSearch.toLowerCase());
      if (!matchSearch) return false;

      if (placementStatusFilter !== "all") {
        if (placementStatusFilter === "active") {
          if (
            job.status.toLowerCase().includes("reject") ||
            job.status.toLowerCase().includes("not attend")
          ) {
            return false;
          }
        } else if (job.status.toLowerCase() !== placementStatusFilter.toLowerCase()) {
          return false;
        }
      }

      if (placementSourceFilter !== "all") {
        if (job.source.toLowerCase() !== placementSourceFilter.toLowerCase()) {
          return false;
        }
      }

      return true;
    });
  }, [data.jobApplications, placementSearch, placementStatusFilter, placementSourceFilter]);

  const activeTokenSource =
    (activeTab === "codex" ? data.codexTokens : data.antigravityTokens) || [];
  const activeTokenSummary =
    activeTab === "codex" ? data.codexTokenSummary : data.antigravityTokenSummary;

  // Token source filtered & sorted
  const filteredTokens = useMemo(() => {
    const list = activeTokenSource || [];
    return list
      .filter((t) => {
        const matchesSearch =
          t.email.toLowerCase().includes(tokenSearch.toLowerCase()) ||
          t.chromeProfile.toLowerCase().includes(tokenSearch.toLowerCase());
        if (!matchesSearch) return false;

        if (tokenStatusFilter === "available" && !t.isAvailable) return false;
        if (tokenStatusFilter === "cooldown" && t.isAvailable) return false;

        if (
          tokenProfileFilter !== "all" &&
          t.chromeProfile.toLowerCase() !== tokenProfileFilter.toLowerCase()
        ) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (tokenSort === "cooldown-first") {
          if (a.isAvailable !== b.isAvailable) return a.isAvailable ? 1 : -1;
          return a.daysLeft - b.daysLeft;
        }
        if (tokenSort === "available-first") {
          if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
          return a.daysLeft - b.daysLeft;
        }
        if (tokenSort === "days-asc") {
          return a.daysLeft - b.daysLeft;
        }
        return a.email.localeCompare(b.email);
      });
  }, [activeTokenSource, tokenSearch, tokenStatusFilter, tokenProfileFilter, tokenSort]);

  // Unique Chrome Profiles for tokens filter
  const tokenProfiles = useMemo(() => {
    const set = new Set<string>();
    (activeTokenSource || []).forEach((t) => {
      if (t.chromeProfile) set.add(t.chromeProfile);
    });
    return Array.from(set).sort();
  }, [activeTokenSource]);

  // Total purchases value
  const totalPurchaseValue = useMemo(() => {
    return data.purchases.reduce((acc, curr) => acc + (curr.price || 0), 0);
  }, [data.purchases]);

  // Top placement source computed dynamically
  const topPlacementSource = useMemo(() => {
    if (!data.jobApplications || data.jobApplications.length === 0) return "Superset";
    const counts: Record<string, number> = {};
    data.jobApplications.forEach((j) => {
      const src = j.source || "Superset";
      counts[src] = (counts[src] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "Superset";
  }, [data.jobApplications]);

  // Latest placement action computed dynamically
  const latestPlacementAction = useMemo(() => {
    const active = data.jobApplications.find((j) => j.nextAction || j.interviewStage || j.status);
    return active?.nextAction || active?.interviewStage || active?.status || "In Process";
  }, [data.jobApplications]);

  // Primary ecosystem / brand in purchases
  const primaryBrand = useMemo(() => {
    if (!data.purchases || data.purchases.length === 0) return "Apple";
    const counts: Record<string, number> = {};
    data.purchases.forEach((p) => {
      const b = p.brand || "Other";
      counts[b] = (counts[b] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "Apple";
  }, [data.purchases]);

  // Unique purchase brands for filter chips
  const purchaseBrands = useMemo(() => {
    const set = new Set<string>();
    (data.purchases || []).forEach((p) => {
      const b = p.brand?.trim();
      if (b && b !== "—" && b !== "-") set.add(b);
    });
    return Array.from(set).sort();
  }, [data.purchases]);

  // Filtered and sorted purchases
  const filteredPurchases = useMemo(() => {
    const list = data.purchases || [];
    return list
      .filter((p) => {
        const matchesSearch =
          p.product.toLowerCase().includes(purchaseSearch.toLowerCase()) ||
          p.brand.toLowerCase().includes(purchaseSearch.toLowerCase()) ||
          p.model.toLowerCase().includes(purchaseSearch.toLowerCase()) ||
          p.seller.toLowerCase().includes(purchaseSearch.toLowerCase()) ||
          p.location.toLowerCase().includes(purchaseSearch.toLowerCase());
        if (!matchesSearch) return false;

        if (purchaseBrandFilter !== "all") {
          if (p.brand.toLowerCase() !== purchaseBrandFilter.toLowerCase()) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (purchaseSort === "price-desc") return (b.price || 0) - (a.price || 0);
        if (purchaseSort === "price-asc") return (a.price || 0) - (b.price || 0);
        if (purchaseSort === "date-desc") {
          return (a.daysSinceDelivery || 0) - (b.daysSinceDelivery || 0);
        }
        if (purchaseSort === "date-asc") {
          return (b.daysSinceDelivery || 0) - (a.daysSinceDelivery || 0);
        }
        return 0;
      });
  }, [data.purchases, purchaseSearch, purchaseBrandFilter, purchaseSort]);

  // Count only confirmed warranties; purchase age is not a coverage guarantee.
  const activeWarrantyCount = (() => {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    return (data.purchases || []).filter((p) => {
      const end = assetRecords[assetDocumentKey(p)]?.warrantyEnd;
      return !!end && end >= today;
    }).length;
  })();

  // Investment allocation metrics & sponsor status breakdown
  const investmentSplit = useMemo(() => {
    const grand = data.investments?.grandTotal ?? 0;
    const uni = data.investments?.universityTotal ?? 0;
    const school = data.investments?.schoolTotal ?? 0;
    const uniPct = Number((grand > 0 ? (uni / grand) * 100 : 0).toFixed(1));
    const schoolPct = Number((grand > 0 ? (school / grand) * 100 : 0).toFixed(1));

    return {
      grand,
      uni,
      school,
      uniPct,
      schoolPct,
    };
  }, [data.investments]);

  return (
    <div className="min-w-0 space-y-6 animate-in fade-in duration-200">
      {reminderError && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
          {reminderError}
        </p>
      )}
      {/* ─── Header & Sync Controls ─── */}
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-[20px] font-bold text-ink tracking-tight">Trackers Hub</h2>
            {activeTab !== "subscriptions" && (
              <span
                title={`Live background auto-sync active (every ${autoSyncIntervalSec}s + on tab switch)`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] px-2.5 py-0.5 text-[10.5px] font-bold text-[#047857]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#10b981] animate-pulse" />
                Live Auto-Sync {autoSyncIntervalSec > 0 ? `(${autoSyncIntervalSec}s)` : "Active"}
              </span>
            )}
          </div>
          <p className="mt-1 text-[12px] text-muted">
            {activeTab === "subscriptions"
              ? "Manage recurring plans and spending with your saved workspace."
              : `Personal ledger, PG electricity, tokens, career & life metrics synced live from Google Sheets · Last synced: ${lastSyncStr}`}
          </p>
        </div>

        {activeTab !== "subscriptions" && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {/* Auto-Sync interval selector */}
            <div className="flex items-center gap-1.5 rounded-xl border border-line bg-white px-2.5 py-1.5 text-[11px] font-medium text-ink shadow-xs">
              <span className="text-muted text-[10.5px]">Auto:</span>
              <select
                value={autoSyncIntervalSec}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setAutoSyncIntervalSec(val);
                  setAutoSyncEnabled(val > 0);
                }}
                className="bg-transparent font-semibold text-forest focus:outline-none cursor-pointer"
              >
                <option value="15">15s (Fast)</option>
                <option value="30">30s (Default)</option>
                <option value="60">1m</option>
                <option value="300">5m</option>
                <option value="0">Off (Manual)</option>
              </select>
            </div>

            <a
              href={data.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-[12px] font-medium text-ink hover:bg-[#f8f9f5] transition shadow-xs"
            >
              <ExternalLink size={13} className="text-muted" /> Open Sheet
            </a>

            <button
              onClick={() => handleSync(true, false)}
              disabled={isSyncing}
              className="inline-flex items-center gap-2 rounded-xl bg-forest px-3.5 py-2 text-[12px] font-semibold text-white shadow-xs hover:bg-[#8b1116] transition disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw size={13} className={isSyncing ? "animate-spin" : ""} />
              {isSyncing ? "Syncing..." : "Sync Now"}
            </button>
          </div>
        )}
      </div>

      {(activeTab === "subscriptions" ||
        activeTab === "airtel" ||
        activeTab === "expenses" ||
        activeTab === "eb") && (
        <div
          className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border px-3 py-2 text-xs ${trackerSyncStatus === "synced" ? "border-emerald-100 bg-emerald-50/50" : trackerSyncStatus === "error" || trackerSyncStatus === "conflict" ? "border-amber-200 bg-amber-50/50" : "border-line bg-stone-50"}`}
          role="status"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${trackerSyncStatus === "synced" ? "bg-emerald-100/70 text-emerald-700" : trackerSyncStatus === "error" || trackerSyncStatus === "conflict" ? "bg-amber-100 text-amber-800" : "bg-white text-muted"}`}
            >
              {trackerSyncStatus === "synced" ? (
                <CheckCircle2 size={15} aria-hidden="true" />
              ) : trackerSyncStatus === "error" || trackerSyncStatus === "conflict" ? (
                <AlertCircle size={15} aria-hidden="true" />
              ) : (
                <Clock size={15} aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <span className="text-[11px] font-semibold text-ink">
                {trackerSyncStatus === "synced"
                  ? "Synced to account"
                  : trackerSyncStatus === "local"
                    ? "Saved locally"
                    : trackerSyncStatus}
              </span>
              {trackerSyncMessage && (
                <p className="mt-0.5 break-words text-[10px] leading-relaxed text-muted">
                  {trackerSyncStatus === "synced" &&
                  trackerSyncMessage === "Loaded from your account database."
                    ? "Loaded from your account"
                    : trackerSyncMessage}
                </p>
              )}
            </div>
          </div>
          {(trackerSyncStatus === "error" || trackerSyncStatus === "conflict") && (
            <div className="flex flex-wrap gap-2">
              {trackerSyncStatus === "error" && (
                <button
                  className="btn-theme min-h-11 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-forest"
                  onClick={onRetryTrackerSync}
                >
                  Retry save
                </button>
              )}
              <button
                className="btn-theme min-h-11 rounded-lg border border-line bg-white px-3 text-xs"
                onClick={onExportTrackerDraft}
              >
                Download local copy
              </button>
              <button
                className="btn-theme min-h-11 rounded-lg border border-line bg-white px-3 text-xs"
                onClick={onReloadTrackers}
              >
                Reload saved records
              </button>
            </div>
          )}
        </div>
      )}

      {syncError && (
        <div className="rounded-xl border border-[#fed7aa] bg-[#fffbeb] p-3 text-[12px] text-[#9a3412] flex items-center gap-2">
          <AlertCircle size={15} />
          <span>{syncError}</span>
        </div>
      )}

      {partialJournalSync && (
        <p
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
        >
          Some spreadsheet sources could not refresh. Last successful data is retained where
          available; unavailable sources are labelled. Sync Now retries them.
        </p>
      )}

      {/* ─── Navigation Tabs ─── */}
      <label className="block xl:hidden text-xs font-semibold">
        Choose tracker
        <select
          aria-label="Choose tracker"
          value={activeTab}
          onChange={(event) => handleTabSelect(event.target.value as TabKey)}
          className="mt-2 w-full rounded-xl border border-line bg-white px-3 py-3 text-base"
        >
          <option value="airtel">Airtel Recharge</option>
          <option value="subscriptions">Subscriptions</option>
          <option value="eb">PG Electricity (EB)</option>
          <option value="expenses">Expense &amp; Budget</option>
          <option value="cinema">Cinema</option>
          <option value="typing">Typing Progress</option>
          <option value="tokens">Antigravity Tokens</option>
          <option value="codex">Codex Tokens</option>
          <option value="investments">Investment Journal</option>
          <option value="placements">Placements &amp; Career</option>
          <option value="life">Time on Earth</option>
          <option value="purchases">Gadgets &amp; Assets</option>
        </select>
      </label>
      <div className="hidden xl:flex flex-wrap items-center gap-1.5 border-b border-line pb-3">
        {[
          {
            key: "airtel",
            label: "Airtel Recharge",
            icon: RefreshCw,
            count: airtel?.plan ? `${airtel.plan.validityDays} days` : "History",
          },
          {
            key: "subscriptions",
            label: "Subscriptions",
            icon: CreditCard,
            count: `${subscriptions.length}`,
          },
          {
            key: "eb",
            label: "PG Electricity (EB)",
            icon: Zap,
            count: `${displayLatestReading} units`,
          },
          {
            key: "expenses",
            label: "Expense & Budget",
            icon: Wallet,
            count: `₹${data.totalMonthlyBudget.toLocaleString()}`,
          },
          {
            key: "cinema",
            label: "Cinema",
            icon: FileText,
            count: "Reviews",
          },
          {
            key: "typing",
            label: "Typing Progress",
            icon: Keyboard,
            count: typingHabit?.completedDates.length ?? 0,
          },
          {
            key: "tokens",
            label: "Antigravity Tokens",
            icon: Key,
            count: `${data.antigravityTokenSummary?.available ?? (data.antigravityTokens || []).filter((t) => t.isAvailable).length} ready`,
          },
          {
            key: "codex",
            label: "Codex Tokens",
            icon: Key,
            count: `${data.codexTokenSummary?.available ?? 0} ready`,
          },
          {
            key: "investments",
            label: "Investment Journal",
            icon: TrendingUp,
            count: data.investments?.grandTotal
              ? `₹${(data.investments.grandTotal / 100000).toFixed(2)}L`
              : data.investments?.grandTotalFormatted || "₹0",
          },
          {
            key: "placements",
            label: "Placements & Career",
            icon: Briefcase,
            count: `${data.jobApplications.length}`,
          },
          {
            key: "life",
            label: "Time on Earth",
            icon: Hourglass,
            count: `${data.lifeStats.ageYears} yrs`,
          },
          {
            key: "purchases",
            label: "Gadgets & Assets",
            icon: Laptop,
            count: `${data.purchases.length}`,
          },
        ].map(({ key, label, icon: Icon, count }) => (
          <button
            key={key}
            onClick={() => handleTabSelect(key as TabKey)}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-[12px] font-semibold transition ${
              activeTab === key
                ? "bg-forest text-white shadow-xs"
                : "bg-white border border-line text-muted hover:bg-[#f1f3ed] hover:text-ink"
            }`}
          >
            <Icon size={14} />
            <span>{label}</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                activeTab === key ? "bg-white/20 text-white" : "bg-[#f0f2eb] text-[#6b756c]"
              }`}
            >
              {count}
            </span>
          </button>
        ))}
      </div>

      {activeTab === "cinema" && (
        <CinemaTracker
          data={data}
          records={manualTrackerRecords}
          events={calendarEvents}
          googleConnected={googleConnected}
          onChange={onManualTrackerRecordsChange}
        />
      )}
      {activeTab === "typing" &&
        (typingHabit ? (
          <TypingPracticePanel
            habit={typingHabit}
            today={today}
            onChange={(updates) => onTypingHabitChange?.(typingHabit.id, updates)}
          />
        ) : (
          <p className="rounded-xl border border-dashed border-line bg-white p-5 text-sm text-muted">
            Create or restore an active habit named “Typing” in the Habits area to use its practice
            calendar and progress tools here.
          </p>
        ))}
      {activeTab === "expenses" && (
        <ExpenseDuplicates
          journals={data.journals || {}}
          onOpen={(key, id) => {
            setSelectedJournalKey(key);
            setExpenseMonthFilter("all");
            setExpenseCategoryFilter("all");
            setExpenseSearch("");
            setExpenseVisibleCount(50);
            setFocusedExpense(id);
          }}
        />
      )}
      {activeTab === "expenses" && (
        <JournalSummaries
          journals={data.journals || {}}
          isLive={data.isLive}
          onOpen={(key, category, month) => {
            setExpenseMonthFilter(month ? String(month) : "all");
            setSelectedJournalKey(key);
            setFocusedExpense(null);
            setExpenseSearch("");
            setExpenseCategoryFilter(
              category
                ? data.journals?.[key]?.expenses.find(
                    (row) => row.category.trim().toLowerCase() === category.trim().toLowerCase(),
                  )?.category || category
                : "all",
            );
            setExpenseVisibleCount(50);
            handleTabSelect("expenses");
            requestAnimationFrame(() =>
              document
                .getElementById(category || month ? "expense-transactions" : "expense-journal-view")
                ?.scrollIntoView({ block: "start", behavior: workspaceScrollBehavior() }),
            );
          }}
        />
      )}

      {/* ═══════════════════════════════════════════════════════════
          TAB 1: PG ELECTRICITY (EB) METER TRACKER
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === "subscriptions" && onSubscriptionsChange && (
        <SubscriptionManager
          journals={data.isLive ? data.journals : undefined}
          reminderTarget={reminderTarget}
          onReminderHandled={onReminderHandled}
          onRenewalTask={onRenewalTask}
          airtel={airtel}
          subscriptions={subscriptions}
          onChange={onSubscriptionsChange}
          disabled={subscriptionsDisabled}
        />
      )}

      {activeTab === "airtel" && airtel && onRechargeRenewal && (
        <AirtelRenewal
          airtel={airtel}
          subscriptions={subscriptions}
          disabled={!!subscriptionsDisabled}
          onSave={onRechargeRenewal}
        />
      )}
      {activeTab === "airtel" && (
        <div id="airtel-plan-view">
          <AirtelRechargeTracker
            journals={data.journals || {}}
            isLive={data.isLive}
            saved={airtel || emptyAirtelData()}
            onChange={onAirtelChange}
            disabled={subscriptionsDisabled}
          />
        </div>
      )}

      {activeTab === "eb" && (
        <div className="space-y-6">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                Latest Reading
              </span>
              <p className="mt-1 text-[22px] font-bold text-ink tracking-tight">
                {displayLatestReading}{" "}
                <span className="text-[13px] font-normal text-muted">units</span>
              </p>
              {displayLatestReadingDate ? (
                <p className="mt-1 text-[10.5px] text-[#059669] flex items-center gap-1 font-medium">
                  <Clock size={11} /> {displayLatestReadingDate}
                </p>
              ) : null}
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                Current Rate
              </span>
              <p className="mt-1 text-[22px] font-bold text-ink tracking-tight">
                ₹{data.ebMeta.currentRate}{" "}
                <span className="text-[13px] font-normal text-muted">/ unit</span>
              </p>
              <p className="mt-1 text-[10.5px] text-muted">
                Was ₹{data.ebMeta.rateTillSep}/unit till Sep
              </p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                {runningEbCycle?.cycle || "Nov"} Running Cycle
              </span>
              <p className="mt-1 text-[22px] font-bold text-[#b45309] tracking-tight">
                {runningEbCycle?.unitsUsed ?? 0}{" "}
                <span className="text-[13px] font-normal text-muted">units</span>
              </p>
              <p className="mt-1 text-[10.5px] text-muted">
                Cost ₹{runningEbCycle?.computedCost ?? 0} ·{" "}
                {runningEbCycle?.peopleSharing
                  ? `${Math.round(100 / runningEbCycle.peopleSharing)}% split`
                  : "50% split"}
              </p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                My Share (Running)
              </span>
              <p className="mt-1 text-[22px] font-bold text-forest tracking-tight">
                ₹{runningEbCycle?.myShare ?? 0}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">
                {runningEbCycle?.peopleSharing || 2} People Sharing
              </p>
            </div>
          </div>

          {/* Smart EB Consumption & 30-Day Forecast */}
          <div className="rounded-2xl border border-line bg-linear-to-br from-[#fafbf7] to-white p-4 sm:p-5 shadow-card">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-line/60 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="grid h-8 w-8 place-items-center rounded-xl bg-[#ecfdf5] text-[#047857]">
                  <Activity size={16} />
                </div>
                <div>
                  <h4 className="text-[13px] font-bold text-ink">
                    Smart Consumption Insights & 30-Day Forecast
                  </h4>
                  <p className="text-[11px] text-muted">
                    Daily burn velocity and projected month-end settlement
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f0f2eb] px-2.5 py-1 text-[10.5px] font-semibold text-ink">
                50/50 Roommate Division
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 sm:grid-cols-4">
              <div>
                <span className="text-[10.5px] font-bold text-muted uppercase tracking-wider block">
                  Daily Burn Rate
                </span>
                <p className="mt-1 text-[20px] font-extrabold text-ink tracking-tight">
                  {ebInsights.burnRate}{" "}
                  <span className="text-[12px] font-normal text-muted">units/day</span>
                </p>
                <p className="text-[10px] text-muted mt-0.5">
                  Over past {ebInsights.daysElapsed} days of active readings
                </p>
              </div>

              <div>
                <span className="text-[10.5px] font-bold text-muted uppercase tracking-wider block">
                  Projected 30d Units
                </span>
                <p className="mt-1 text-[20px] font-extrabold text-[#b45309] tracking-tight">
                  ~{ebInsights.projectedUnits}{" "}
                  <span className="text-[12px] font-normal text-muted">units</span>
                </p>
                <p className="text-[10px] text-muted mt-0.5">
                  Projected final meter reading: ~{ebInsights.projectedEndMeter}
                </p>
              </div>

              <div>
                <span className="text-[10.5px] font-bold text-muted uppercase tracking-wider block">
                  Projected Total Bill
                </span>
                <p className="mt-1 text-[20px] font-extrabold text-ink tracking-tight">
                  ₹{ebInsights.projectedTotal}
                </p>
                <p className="text-[10px] text-muted mt-0.5">
                  At ₹{data.ebMeta.currentRate}/unit for full room
                </p>
              </div>

              <div>
                <span className="text-[10.5px] font-bold text-muted uppercase tracking-wider block">
                  Projected My Share
                </span>
                <p className="mt-1 text-[20px] font-extrabold text-forest tracking-tight">
                  ₹{ebInsights.projectedShare}
                </p>
                <p className="text-[10px] text-[#059669] font-medium mt-0.5">
                  Roommate share: ₹{ebInsights.projectedTotal - ebInsights.projectedShare}
                </p>
              </div>
            </div>
          </div>

          {/* Billing Cycles Cards */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[14px] font-bold text-ink">Billing Cycles History</h3>
              <span className="text-[11px] text-muted">50/50 split with roommate</span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {sortedEbCycles.map((cyc) => (
                <div
                  key={cyc.cycle}
                  className="rounded-2xl border border-line bg-white p-5 shadow-card flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg bg-[#f0f2eb] px-2.5 py-1 text-[12px] font-bold text-ink">
                        {cyc.cycle} Cycle
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider ${
                          cyc.status === "Paid"
                            ? "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]"
                            : "bg-[#fffbeb] text-[#b45309] border border-[#fde68a]"
                        }`}
                      >
                        {cyc.status}
                      </span>
                    </div>

                    <div className="mt-3.5 space-y-2">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[11.5px] text-muted">Units Consumed</span>
                        <span className="text-[13px] font-bold text-ink">
                          {cyc.unitsUsed} units
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-[11.5px] text-muted">Total Billed</span>
                        <span className="text-[13px] font-semibold text-ink">
                          ₹{cyc.billedAmount ?? cyc.computedCost}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between pt-2.5 mt-2 border-t border-line/70">
                        <span className="text-[12px] font-bold text-forest">My Share (Paid)</span>
                        <span className="text-[14px] font-extrabold text-forest">
                          ₹{cyc.myShare}
                        </span>
                      </div>
                    </div>
                  </div>

                  {cyc.notes && (
                    <div className="mt-3.5 rounded-xl border border-line/70 bg-[#fafbf7] px-3.5 py-2.5">
                      <p
                        className="text-[11px] leading-relaxed text-muted line-clamp-3"
                        title={cyc.notes}
                      >
                        {cyc.notes}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Meter Readings Table */}
          <div className="rounded-2xl border border-line bg-white shadow-card overflow-hidden">
            <div className="p-4 border-b border-line flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-[#fbfcf8]">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-[13px] font-bold text-ink">Meter Photo & Reading Logs</h4>
                  <span className="rounded-full bg-[#ecfdf5] border border-[#a7f3d0] px-2 py-0.5 text-[9.5px] font-bold text-[#047857]">
                    Recent on top
                  </span>
                </div>
                <p className="text-[11px] text-muted">
                  Showing {Math.min(ebReadingsVisibleCount, filteredReadings.length)} of{" "}
                  {filteredReadings.length} readings (most recent on top)
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 bg-white border border-line rounded-xl px-2 py-1 text-[11px]">
                  <span className="text-muted">Cycle:</span>
                  {["all", "Nov", "Oct", "Sep", "Aug"].map((c) => (
                    <button
                      key={c}
                      onClick={() => setEbCycleFilter(c)}
                      className={`px-2 py-0.5 rounded-lg text-[10.5px] font-semibold transition ${
                        ebCycleFilter === c ? "bg-forest text-white" : "text-muted hover:text-ink"
                      }`}
                    >
                      {c.toUpperCase()}
                    </button>
                  ))}
                </div>

                <button
                  onClick={openAddReadingModal}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#8b1116] transition"
                >
                  <Plus size={12} /> Log Reading
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-line bg-[#fafbf7] text-[10.5px] font-bold uppercase tracking-wider text-muted">
                    <th className="py-2.5 px-4">Date & Time</th>
                    <th className="py-2.5 px-4 text-right">Meter Reading</th>
                    <th className="py-2.5 px-4 text-right">Units Consumed</th>
                    <th className="py-2.5 px-4 text-right">Computed Cost</th>
                    <th className="py-2.5 px-4 text-right">Units / Day</th>
                    <th className="py-2.5 px-4 text-center">Cycle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eff1ec]">
                  {filteredReadings.slice(0, ebReadingsVisibleCount).map((row) => (
                    <tr key={row.id} className="hover:bg-[#fbfcf9] transition">
                      <td className="py-2.5 px-4 font-medium text-ink">{row.dateTimeStr}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-ink">
                        {row.meterReading.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-muted">
                        {row.unitsUsed !== null && row.unitsUsed !== undefined
                          ? `+${row.unitsUsed.toFixed(2)}`
                          : "—"}
                      </td>
                      <td className="py-2.5 px-4 text-right font-semibold text-forest">
                        {row.cost !== null && row.cost !== undefined
                          ? `₹${row.cost.toFixed(1)}`
                          : "—"}
                      </td>
                      <td className="py-2.5 px-4 text-right text-muted">
                        {row.unitsPerDay !== null && row.unitsPerDay !== undefined
                          ? `${row.unitsPerDay.toFixed(2)}/d`
                          : "—"}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <span className="rounded px-2 py-0.5 text-[10px] font-bold bg-[#f1f3ed] text-[#475248]">
                          {row.billingCycle}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredReadings.length > ebReadingsVisibleCount && (
              <div className="p-3 text-center border-t border-line bg-[#fbfcf8]">
                <button
                  onClick={() => setEbReadingsVisibleCount((prev) => prev + 20)}
                  className="rounded-xl border border-line bg-white px-4 py-1.5 text-[11px] font-semibold text-ink hover:bg-[#f1f3ed] transition shadow-xs"
                >
                  Show More (Showing {Math.min(ebReadingsVisibleCount, filteredReadings.length)} of{" "}
                  {filteredReadings.length})
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          TAB 2: EXPENSES & BUDGET TRACKER
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === "expenses" && (
        <div id="expense-journal-view" className="scroll-mt-24 space-y-6">
          <MonthlySpending
            embedded
            subscriptions={subscriptions}
            airtel={airtel || emptyAirtelData()}
            journals={data.isLive ? data.journals : {}}
          />
          {/* Sub-Section Journal Selector */}
          <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <div>
                <h3 className="text-[13.5px] font-bold text-ink">Expense Journals & Archives</h3>
                <p className="text-[11px] text-muted">
                  Select yearly ledger or FamPay / PG journals
                </p>
              </div>
              <span className="text-[11px] font-semibold text-forest bg-[#f0f2eb] px-2.5 py-1 rounded-lg self-start sm:self-auto">
                Viewing: {activeJournal.title}
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-thin">
              {journalTabs.map((j) => (
                <button
                  key={j.key}
                  onClick={() => {
                    setSelectedJournalKey(j.key);
                    setFocusedExpense(null);
                    setExpenseMonthFilter("all");
                    setExpenseVisibleCount(50);
                    setExpenseCategoryFilter("all");
                  }}
                  className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-[11.5px] font-semibold whitespace-nowrap transition cursor-pointer ${
                    effectiveJournalKey === j.key
                      ? "bg-forest text-white shadow-xs"
                      : "bg-[#fbfcf9] border border-line text-muted hover:bg-[#f1f3ed] hover:text-ink"
                  }`}
                >
                  <span>{j.label}</span>
                  {j.count > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[9.5px] font-bold ${
                        effectiveJournalKey === j.key
                          ? "bg-white/20 text-white"
                          : "bg-[#eff1ec] text-[#556056]"
                      }`}
                    >
                      {j.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <JournalSourceNotice journal={activeJournal} />
          {activeJournal.journalSync === "unavailable" ? (
            <p className="rounded-xl border border-line bg-white p-4 text-sm">
              This journal could not be loaded. Retry sync or choose another journal; its balance
              and transactions are unavailable.
            </p>
          ) : (
            <>
              {/* Top KPI Cards for Selected Journal */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
                  <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                    Total Recorded Spent
                  </span>
                  <p className="mt-1 text-[22px] font-bold text-ink tracking-tight">
                    ₹{(activeJournal.totalSpent || totalActiveJournalExpense).toLocaleString()}
                  </p>
                  <p className="mt-1 text-[10.5px] text-muted">In {activeJournal.title}</p>
                </div>

                <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
                  <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                    Journal Entries
                  </span>
                  <p className="mt-1 text-[22px] font-bold text-forest tracking-tight">
                    {activeJournal.expenses.length}
                  </p>
                  <p className="mt-1 text-[10.5px] text-muted">Recorded debits & credits</p>
                </div>

                <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
                  <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                    Latest Balance
                  </span>
                  <p className="mt-1 text-[22px] font-bold text-ink tracking-tight">
                    {activeJournal.latestBalance !== null &&
                    activeJournal.latestBalance !== undefined
                      ? `₹${activeJournal.latestBalance.toLocaleString()}`
                      : "—"}
                  </p>
                  <p className="mt-1 text-[10.5px] text-muted">As per latest transaction</p>
                </div>

                <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
                  <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                    Total Income / Credits
                  </span>
                  <p className="mt-1 text-[22px] font-bold text-[#059669] tracking-tight">
                    ₹{(activeJournal.totalIncome || 0).toLocaleString()}
                  </p>
                  <p className="mt-1 text-[10.5px] text-muted">Recorded credits</p>
                </div>
              </div>

              {/* Monthly Budget Burn-down Bar & Category Distribution */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-card space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[14px] font-bold text-ink">Monthly Budget Burn-down</h3>
                    <p className="text-[11px] text-muted">
                      {budgetMonthLabel} · {budgetUsage.source}
                      {budgetUsage.stale ? " (last successful data)" : ""} ·{" "}
                      {data.budgetSync === "unavailable"
                        ? "Monthly limit unavailable"
                        : `Monthly limit ₹${data.totalMonthlyBudget.toLocaleString()}`}
                      {data.budgetSync === "stale" ? " (last successful limit)" : ""}
                    </p>
                  </div>
                  <label className="text-xs font-semibold">
                    Budget month
                    <select
                      aria-label="Budget month"
                      value={budgetMonth}
                      onChange={(event) => {
                        setExpenseMonthFilter(event.target.value);
                        setExpenseVisibleCount(50);
                      }}
                      className="ml-2 rounded-lg border border-line bg-white p-2"
                    >
                      {Array.from({ length: 12 }, (_, index) => (
                        <option key={index + 1} value={index + 1}>
                          {new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(
                            new Date(Date.UTC(2026, index, 1)),
                          )}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                        (budgetUsage.percent ?? 0) / 100 > 0.9
                          ? "bg-[#fef2f2] text-[#b91c1c] border border-[#fecaca]"
                          : (budgetUsage.percent ?? 0) / 100 > 0.7
                            ? "bg-[#fffbeb] text-[#b45309] border border-[#fde68a]"
                            : "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]"
                      }`}
                    >
                      {budgetUsage.percent == null
                        ? "No monthly limit"
                        : `${budgetUsage.percent}% utilized`}
                    </span>
                    <span className="text-[12px] font-semibold text-ink">
                      {budgetUsage.remaining == null
                        ? "Set a monthly limit"
                        : `₹${budgetUsage.remaining.toLocaleString()} left`}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-muted">
                  ₹{(budgetUsage.spent ?? 0).toLocaleString()} recorded for {budgetMonthLabel}.{" "}
                  {budgetUsage.source === "Full journal debits"
                    ? "No Summary value for this month; using its full journal debits, including transfers recorded as debits."
                    : "Uses this month’s Summary pivot plus any separately saved manual records, not the full-year total."}{" "}
                  Current planned monthly limit; historical budget changes are not recorded.
                </p>
                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="h-3 w-full bg-[#f0f2eb] rounded-full overflow-hidden p-0.5">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        (budgetUsage.percent ?? 0) / 100 > 0.9
                          ? "bg-[#ef4444]"
                          : (budgetUsage.percent ?? 0) / 100 > 0.7
                            ? "bg-[#f59e0b]"
                            : "bg-[#10b981]"
                      }`}
                      style={{
                        width: `${Math.min(100, Math.max(0, Math.round(((budgetUsage.percent ?? 0) / 100) * 100)))}%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[10.5px] text-muted font-medium">
                    <span>₹0</span>
                    <span>₹{(data.totalMonthlyBudget * 0.5).toLocaleString()} (50%)</span>
                    <span>Limit: ₹{data.totalMonthlyBudget.toLocaleString()}</span>
                  </div>
                </div>

                {/* Category Distribution Pills */}
                {activeJournalCategoryBreakdown.length > 0 && (
                  <div className="pt-2 border-t border-line/60">
                    <span className="text-[11px] font-semibold text-muted block mb-2">
                      Top Spending Categories in this Journal:
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {activeJournalCategoryBreakdown.map((item) => (
                        <div
                          key={item.category}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-[#fafbf7] px-3 py-1 text-[11px]"
                        >
                          <span className="font-semibold text-ink">{item.category}</span>
                          <span className="font-bold text-forest">
                            ₹{item.amount.toLocaleString()}
                          </span>
                          <span className="rounded-full bg-[#f0f2eb] px-1.5 py-0.2 text-[9px] font-bold text-[#556056]">
                            {item.percent}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Category Budgets Grid (for 2026 or active budget) */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-[14px] font-bold text-ink">Category Monthly Budgets</h3>
                    <p className="text-[11px] text-muted">
                      Planned budget limits for each spending category
                    </p>
                  </div>
                  <button
                    onClick={() => setShowAddExpenseModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-[11px] font-semibold text-white hover:bg-[#8b1116] transition"
                  >
                    <Plus size={13} /> Log Expense
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {sortedCategoryBudgets.map((cb) => (
                    <div
                      key={cb.category}
                      className="rounded-xl border border-[#eff1ec] bg-[#fbfcf9] p-3.5 flex items-center justify-between"
                    >
                      <div>
                        <p className="text-[12.5px] font-semibold text-ink">{cb.category}</p>
                        <p className="text-[11px] text-muted mt-0.5">
                          Budget: ₹{cb.budget.toLocaleString()}
                        </p>
                      </div>
                      <span className="rounded-lg bg-white border border-line px-2.5 py-1 text-[12px] font-bold text-forest shadow-2xs">
                        ₹{cb.budget}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Transactions Ledger */}
              <div className="rounded-2xl border border-line bg-white shadow-card overflow-hidden">
                <div className="p-4 border-b border-line flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-[#fbfcf8]">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4
                        id="expense-transactions"
                        className="scroll-mt-24 text-[13px] font-bold text-ink"
                      >
                        {activeJournal.title}
                      </h4>
                      <span className="rounded-full bg-[#ecfdf5] border border-[#a7f3d0] px-2 py-0.5 text-[9.5px] font-bold text-[#047857]">
                        Latest on top
                      </span>
                    </div>
                    <p className="text-[11px] text-muted">
                      Showing {Math.min(expenseVisibleCount, filteredExpenses.length)} of{" "}
                      {filteredExpenses.length} transactions
                      {expenseMonthFilter !== "all" ? ` · Month ${expenseMonthFilter}` : ""}
                      {expenseCategoryFilter !== "all" ||
                      expenseMonthFilter !== "all" ||
                      expenseSearch
                        ? ` · ${expenseCategoryFilter !== "all" ? expenseCategoryFilter + " · " : ""}₹${filteredExpenses.reduce((sum, row) => sum + (row.amount || 0), 0).toLocaleString("en-IN")} recorded debits`
                        : ""}
                    </p>
                    {expenseMonthFilter !== "all" && activeJournal.sheetSummary && (
                      <p className="mt-1 text-[11px] text-muted">
                        Summary sheet for this month:{" "}
                        {activeJournal.sheetSummary.months.some(
                          (m) => m.month === Number(expenseMonthFilter),
                        )
                          ? `₹${activeJournal.sheetSummary.months.find((m) => m.month === Number(expenseMonthFilter))!.amount.toLocaleString("en-IN")}`
                          : "Not available"}
                        . Transactions show the full journal; Summary filters may exclude some
                        entries.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search
                        size={13}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
                      />
                      <input
                        type="text"
                        value={expenseSearch}
                        onChange={(e) => {
                          setFocusedExpense(null);
                          setExpenseSearch(e.target.value);
                        }}
                        aria-label="Search journal transactions"
                        placeholder="Search expenses..."
                        className="h-8 w-44 rounded-xl border border-line bg-white pl-8 pr-3 text-[11px] text-ink placeholder:text-muted focus:border-forest focus:outline-none"
                      />
                    </div>

                    <select
                      aria-label="Journal transaction month"
                      value={expenseMonthFilter}
                      onChange={(e) => {
                        setExpenseMonthFilter(e.target.value);
                        setExpenseVisibleCount(50);
                      }}
                      className="h-8 rounded-xl border border-line bg-white px-2.5 text-[11px] font-medium text-ink"
                    >
                      <option value="all">All months</option>
                      {Array.from({ length: 12 }, (_, i) => (
                        <option key={i + 1} value={String(i + 1)}>
                          {new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(
                            new Date(Date.UTC(2026, i, 1)),
                          )}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Journal transaction category"
                      value={expenseCategoryFilter}
                      onChange={(e) => setExpenseCategoryFilter(e.target.value)}
                      className="h-8 rounded-xl border border-line bg-white px-2.5 text-[11px] font-medium text-ink focus:border-forest focus:outline-none"
                    >
                      <option value="all">All Categories</option>
                      {expenseCategoryFilter !== "all" &&
                        !expenseCategories.includes(expenseCategoryFilter) && (
                          <option value={expenseCategoryFilter}>{expenseCategoryFilter}</option>
                        )}
                      {expenseCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={handleExportExpensesCSV}
                      title="Export currently filtered expenses to CSV file"
                      className="inline-flex items-center gap-1.5 h-8 rounded-xl border border-line bg-white px-3 text-[11px] font-semibold text-ink hover:bg-[#f1f3ed] transition shadow-xs cursor-pointer"
                    >
                      <Download size={12} className="text-muted" />
                      <span>Export CSV</span>
                    </button>
                  </div>
                </div>

                {focusedExpense && (
                  <div
                    ref={expenseSearchResultRef}
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-forest/5 p-3 text-xs text-forest"
                  >
                    <span>Transaction opened from global search · {activeJournal.title}</span>
                    <button
                      type="button"
                      onClick={() => setFocusedExpense(null)}
                      className="min-h-11 rounded-lg border border-line bg-white px-3"
                    >
                      Show all journal transactions
                    </button>
                  </div>
                )}
                <ul className="divide-y divide-line sm:hidden" aria-label="Expense transactions">
                  {filteredExpenses.slice(0, expenseVisibleCount).map((exp) => (
                    <li
                      key={exp.id}
                      className={`p-4 ${focusedExpense === exp.id ? "bg-forest/5 ring-1 ring-inset ring-forest/20" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold text-ink">{exp.item}</p>
                          {exp.id.startsWith("manual-") && (
                            <span className="text-xs text-forest">Manual record</span>
                          )}
                          <p className="mt-1 text-xs text-muted">
                            {exp.dateStr} · {exp.category}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 text-sm font-bold ${exp.income ? "text-[#059669]" : "text-ink"}`}
                        >
                          {exp.income ? "+" : ""}₹{(exp.income || exp.amount).toLocaleString()}
                        </span>
                      </div>
                      {exp.notes && (
                        <p className="mt-2 break-words text-xs leading-relaxed text-muted">
                          {exp.notes}
                        </p>
                      )}
                      <p className="mt-2 text-xs text-muted">
                        Balance: {exp.balance ? `₹${exp.balance.toLocaleString()}` : "—"}
                      </p>
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-left border-collapse text-[12px]">
                    <thead>
                      <tr className="border-b border-line bg-[#fafbf7] text-[10.5px] font-bold uppercase tracking-wider text-muted">
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-4">Item & Description</th>
                        <th className="py-2.5 px-4">Category</th>
                        <th className="py-2.5 px-4 text-right">Amount (₹)</th>
                        <th className="py-2.5 px-4 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eff1ec]">
                      {filteredExpenses.slice(0, expenseVisibleCount).map((exp) => (
                        <tr
                          key={exp.id}
                          className={
                            focusedExpense === exp.id
                              ? "bg-forest/5 ring-1 ring-inset ring-forest/20"
                              : "hover:bg-[#fbfcf9] transition"
                          }
                        >
                          <td className="py-2.5 px-4 text-muted whitespace-nowrap">
                            {exp.dateStr}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="font-semibold text-ink">{exp.item}</span>
                            {exp.id.startsWith("manual-") && (
                              <span className="ml-2 text-xs text-forest">Manual record</span>
                            )}
                            {exp.notes && (
                              <span className="block text-[10.5px] text-muted mt-0.5 line-clamp-1">
                                {exp.notes}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="rounded px-2 py-0.5 text-[10px] font-bold bg-[#f1f3ed] text-[#475248]">
                              {exp.category}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold whitespace-nowrap">
                            {exp.income ? (
                              <span className="text-[#059669]">
                                +₹{exp.income.toLocaleString()}
                              </span>
                            ) : (
                              <span className="text-ink">₹{exp.amount.toLocaleString()}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right text-muted whitespace-nowrap">
                            {exp.balance ? `₹${exp.balance.toLocaleString()}` : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {filteredExpenses.length > expenseVisibleCount && (
                  <div className="p-3 text-center border-t border-line bg-[#fbfcf8]">
                    <button
                      onClick={() => setExpenseVisibleCount((prev) => prev + 50)}
                      className="rounded-xl border border-line bg-white px-4 py-1.5 text-[11px] font-semibold text-ink hover:bg-[#f1f3ed] transition shadow-xs"
                    >
                      Show More (Showing {expenseVisibleCount} of {filteredExpenses.length})
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          TAB: INVESTMENT JOURNAL (EDUCATION & LIFETIME LEDGER)
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === "investments" && (
        <div className="space-y-6">
          {!!data.investments.issues?.length && (
            <section
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950"
            >
              <h3 className="font-semibold">Investment journal · source notes</h3>
              <ul className="mt-2 list-disc space-y-1 pl-4">
                {data.investments.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </section>
          )}
          {!!data.investments.calculations?.length && (
            <section
              aria-label="Calculations from the sheet"
              className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5"
            >
              <h3 className="text-sm font-semibold">Calculations from the sheet</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Source explanations as written in the journal. These are not added again to totals.
                University explanation figures can differ from the updated fee table; check the
                source notes above.
              </p>
              <div className="mt-4 grid items-start gap-3 md:grid-cols-2">
                {data.investments.calculations.map((section, index) => (
                  <details
                    key={`${index}:${section.title}`}
                    className="rounded-xl border border-line bg-stone-50/50 px-3"
                  >
                    <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold text-ink">
                      {section.title}
                    </summary>
                    <ul className="max-h-72 space-y-2 overflow-y-auto pb-3">
                      {section.lines.map((line, i) => (
                        <li
                          key={i}
                          className="break-words rounded-lg border border-line bg-white p-3 text-xs leading-relaxed text-ink"
                        >
                          {line}
                        </li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            </section>
          )}
          {/* Top KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                Grand Total Investment
              </span>
              <p className="mt-1 text-[22px] font-bold text-forest tracking-tight">
                {data.investments.grandTotalFormatted ||
                  `₹${(data.investments.grandTotal || 0).toLocaleString("en-IN")}`}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">Pre-School through University Degree</p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                University (B.Tech)
              </span>
              <p className="mt-1 text-[22px] font-bold text-ink tracking-tight">
                ₹{(data.investments.universityTotal ?? 0).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">4 Years Fees, Hostel & Exams</p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                Schooling (K-12)
              </span>
              <p className="mt-1 text-[22px] font-bold text-ink tracking-tight">
                ₹{(data.investments.schoolTotal ?? 0).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">Pre-K through 12th Grade</p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                Merit Scholarship
              </span>
              <p className="mt-1 text-[22px] font-bold text-[#059669] tracking-tight">
                ₹{(data.investments.scholarshipEarned ?? 0).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">Tuition Waiver & Benefits</p>
            </div>
          </div>

          {/* Visual Progression Breakdown: University vs Schooling */}
          <div className="rounded-2xl border border-line bg-white p-5 shadow-card space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-[13.5px] font-bold text-ink">Lifetime Investment Allocation</h3>
                <p className="text-[11px] text-muted">
                  University Degree ({investmentSplit.uniPct}%) vs K-12 Schooling (
                  {investmentSplit.schoolPct}%) of ₹{investmentSplit.grand.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11.5px] font-semibold">
                <span className="flex items-center gap-1.5 text-forest font-bold">
                  <span className="h-2.5 w-2.5 rounded-full bg-forest" />
                  University Degree {investmentSplit.uniPct}% (₹
                  {investmentSplit.uni.toLocaleString("en-IN")})
                </span>
                <span className="flex items-center gap-1.5 text-[#b45309] font-bold">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#f59e0b]" />
                  K-12 Schooling {investmentSplit.schoolPct}% (₹
                  {investmentSplit.school.toLocaleString("en-IN")})
                </span>
              </div>
            </div>

            {/* Split Progress Bar */}
            <div className="space-y-1.5">
              <div className="h-3.5 w-full bg-[#f0f2eb] rounded-full overflow-hidden flex p-0.5 gap-0.5">
                <div
                  className="h-full bg-forest rounded-l-full transition-all duration-500"
                  style={{ width: `${investmentSplit.uniPct}%` }}
                  title={`University: ${investmentSplit.uniPct}%`}
                />
                <div
                  className="h-full bg-[#f59e0b] rounded-r-full transition-all duration-500"
                  style={{ width: `${investmentSplit.schoolPct}%` }}
                  title={`Schooling: ${investmentSplit.schoolPct}%`}
                />
              </div>
              <div className="flex justify-between text-[10.5px] text-muted font-medium">
                <span>
                  Pre-School to 12th Grade: ₹{investmentSplit.school.toLocaleString("en-IN")} (
                  {investmentSplit.schoolPct}%)
                </span>
                <span>
                  University Degree & Hostel: ₹{investmentSplit.uni.toLocaleString("en-IN")} (
                  {investmentSplit.uniPct}%)
                </span>
              </div>
            </div>
          </div>

          {/* Education Level Breakdown Cards */}
          <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-[14px] font-bold text-ink">Lifetime Education Progression</h3>
                <p className="text-[11px] text-muted">
                  Complete breakdown from Pre-School to Engineering Graduation
                </p>
              </div>
              <span className="rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] px-3 py-1 text-[11px] font-bold text-[#047857]">
                Grand Total:{" "}
                {data.investments.grandTotalFormatted ||
                  `₹${(data.investments.grandTotal || 0).toLocaleString("en-IN")}`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {data.investments.levels.map((lvl, idx) => (
                <div
                  key={lvl.level}
                  className="rounded-xl border border-[#eff1ec] bg-[#fbfcf9] p-3.5 flex flex-col justify-between"
                >
                  <div>
                    <span className="text-[10px] font-bold text-muted uppercase block">
                      Phase {idx + 1} · {lvl.years}
                    </span>
                    <p className="text-[12px] font-bold text-ink mt-1 line-clamp-2">{lvl.level}</p>
                    {lvl.notes && (
                      <p className="text-[10.5px] text-muted mt-1 leading-snug">{lvl.notes}</p>
                    )}
                  </div>
                  <div className="mt-3 pt-2 border-t border-[#eff1ec] flex items-center justify-between">
                    <span className="text-[10.5px] text-muted font-medium">Expense</span>
                    <span className="text-[12.5px] font-bold text-forest">
                      ₹{lvl.totalExpense.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {!!data.investments.schoolYears?.length && (
            <details className="rounded-2xl border border-line bg-white p-4 text-xs">
              <summary className="min-h-11 cursor-pointer py-3 font-semibold">
                School year-by-year details · {data.investments.schoolYears.length} years
              </summary>
              <div className="max-h-80 overflow-auto">
                <table className="w-full text-left">
                  <caption className="sr-only">Recorded school fees</caption>
                  <thead>
                    <tr>
                      <th className="p-2">Year</th>
                      <th className="p-2">Grade</th>
                      <th className="p-2">Annual expense</th>
                      <th className="p-2">Phase cumulative</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.investments.schoolYears.map((row) => (
                      <tr key={row.year} className="border-t border-line">
                        <td className="p-2 whitespace-nowrap">{row.year}</td>
                        <td className="p-2">{row.grade}</td>
                        <td className="p-2">₹{row.annualExpense.toLocaleString("en-IN")}</td>
                        <td className="p-2">₹{row.cumulativeExpense.toLocaleString("en-IN")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
          {/* University Year-by-Year Table */}
          <div className="rounded-2xl border border-line bg-white shadow-card overflow-hidden">
            <div className="p-4 border-b border-line flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-[#fbfcf8]">
              <div>
                <h4 className="text-[13px] font-bold text-ink">
                  University Fee Breakdown (1st to 4th Year)
                </h4>
                <p className="text-[11px] text-muted">
                  Tuition, scholarships, housing, and examination charges
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-[#f0f2eb] px-2.5 py-1 text-[11px] font-semibold text-[#475248]">
                  Deposit: ₹{(data.investments.depositFee ?? 0).toLocaleString("en-IN")}
                </span>
                <span className="rounded-lg bg-[#f0f2eb] px-2.5 py-1 text-[11px] font-semibold text-[#475248]">
                  Alumni: ₹{(data.investments.alumniFee ?? 0).toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-line bg-[#fafbf7] text-[10.5px] font-bold uppercase tracking-wider text-muted">
                    <th className="py-2.5 px-4">Academic Year</th>
                    <th className="py-2.5 px-4">Grade</th>
                    <th className="py-2.5 px-4 text-right">Base Tuition</th>
                    <th className="py-2.5 px-4 text-right">Scholarship</th>
                    <th className="py-2.5 px-4 text-right">Net Tuition</th>
                    <th className="py-2.5 px-4 text-right">Hostel Fee</th>
                    <th className="py-2.5 px-4 text-right">Exam Fee</th>
                    <th className="py-2.5 px-4 text-right">Total Annual</th>
                    <th className="py-2.5 px-4 text-right">Cumulative</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eff1ec]">
                  {data.investments.universityYears.map((yr) => (
                    <tr key={yr.year} className="hover:bg-[#fbfcf9] transition">
                      <td className="py-3 px-4 font-semibold text-ink whitespace-nowrap">
                        {yr.year}
                      </td>
                      <td className="py-3 px-4">
                        <span className="rounded px-2 py-0.5 text-[10px] font-bold bg-[#f1f3ed] text-[#475248]">
                          {yr.grade}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right text-muted whitespace-nowrap">
                        ₹{yr.tuitionFee.toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {yr.scholarship > 0 ? (
                          <span className="text-[#059669] font-semibold">
                            -₹{yr.scholarship.toLocaleString("en-IN")} (
                            {yr.tuitionFee > 0
                              ? Math.round((yr.scholarship / yr.tuitionFee) * 100)
                              : 0}
                            %)
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-ink whitespace-nowrap">
                        ₹{yr.netTuition.toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 text-right text-muted whitespace-nowrap">
                        ₹{yr.hostelFee.toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 text-right text-muted whitespace-nowrap">
                        ₹{yr.examCharges.toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-forest whitespace-nowrap">
                        ₹{yr.totalAnnualFee.toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-ink whitespace-nowrap">
                        ₹{yr.cumulativeExpense.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-[#fbfcf8] font-bold border-t border-line">
                    <td colSpan={2} className="py-2.5 px-4 text-ink">
                      Other Mandatory Charges
                    </td>
                    <td colSpan={5} className="py-2.5 px-4 text-muted text-[11px]">
                      One-time deposit (₹
                      {(data.investments.depositFee ?? 0).toLocaleString("en-IN")}) + other fees (₹
                      {(data.investments.alumniFee ?? 0).toLocaleString("en-IN")})
                    </td>
                    <td className="py-2.5 px-4 text-right text-forest">
                      ₹
                      {(
                        (data.investments.depositFee ?? 0) + (data.investments.alumniFee ?? 0)
                      ).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 px-4 text-right text-forest">
                      ₹
                      {(
                        data.investments.detailedUniversityTotal ?? data.investments.universityTotal
                      ).toLocaleString("en-IN")}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          TAB: ANTIGRAVITY TOKEN EXPIRY & COOLDOWN TRACKER
      ═══════════════════════════════════════════════════════════ */}
      {(activeTab === "tokens" || activeTab === "codex") && (
        <div className="space-y-6">
          {activeTab === "codex" && data.isLive && data.codexTokenSync !== "fresh" && (
            <p
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
            >
              {data.codexTokenSync === "stale"
                ? "Codex Token Expiry could not refresh; showing the last loaded rows."
                : "Codex Token Expiry could not be loaded. Sync Now retries the spreadsheet read."}
            </p>
          )}
          {/* Top KPI Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">
                Total Accounts
              </span>
              <p className="mt-1 text-[22px] font-bold text-ink tracking-tight">
                {activeTokenSummary?.total ?? activeTokenSource.length}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">
                Across {tokenProfiles.length} Chrome profiles
              </p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">
                Ready to Use
              </span>
              <p className="mt-1 text-[22px] font-bold text-[#059669] tracking-tight flex items-center gap-1.5">
                <CheckCircle2 size={18} className="text-[#059669]" />
                {activeTokenSummary?.available ?? 0}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">Cooldown complete · Active</p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">
                In Cooldown
              </span>
              <p className="mt-1 text-[22px] font-bold text-[#b45309] tracking-tight flex items-center gap-1.5">
                <Clock size={18} className="text-[#b45309]" />
                {activeTokenSummary?.inCooldown ?? 0}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">
                {activeTab === "codex" ? "From sheet cooldown days" : "7-day cooldown cycle"}
              </p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">
                Next Unlock Batch
              </span>
              <p className="mt-1 text-[18px] sm:text-[20px] font-bold text-forest tracking-tight">
                {activeTokenSummary?.nextAvailableDate || "All Available"}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">
                {(activeTokenSummary?.inCooldown ?? 0) > 0
                  ? `${activeTokenSummary?.inCooldown} accounts unlocking`
                  : "All accounts ready to use"}
              </p>
            </div>
          </div>

          {/* Chrome Profiles Quick Filter Chips & Batch Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-muted mr-1">Profiles:</span>
              <button
                onClick={() => setTokenProfileFilter("all")}
                className={`rounded-xl px-3 py-1 text-[11px] font-semibold transition ${
                  tokenProfileFilter === "all"
                    ? "bg-forest text-white shadow-xs"
                    : "bg-white border border-line text-muted hover:bg-[#f1f3ed] hover:text-ink"
                }`}
              >
                All Profiles ({activeTokenSource.length})
              </button>
              {tokenProfiles.map((prof) => {
                const totalInProf = activeTokenSource.filter((t) => t.chromeProfile === prof);
                const readyInProf = totalInProf.filter((t) => t.isAvailable).length;
                return (
                  <button
                    key={prof}
                    onClick={() => setTokenProfileFilter(prof)}
                    className={`rounded-xl px-3 py-1 text-[11px] font-semibold transition flex items-center gap-1.5 ${
                      tokenProfileFilter === prof
                        ? "bg-forest text-white shadow-xs"
                        : "bg-white border border-line text-muted hover:bg-[#f1f3ed] hover:text-ink"
                    }`}
                  >
                    <span>{prof}</span>
                    <span
                      className={`text-[9.5px] px-1.5 py-0.2 rounded-full ${
                        tokenProfileFilter === prof
                          ? "bg-white/20 text-white"
                          : readyInProf > 0
                            ? "bg-[#ecfdf5] text-[#047857]"
                            : "bg-[#fffbeb] text-[#b45309]"
                      }`}
                    >
                      {readyInProf}/{totalInProf.length}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quick Batch Actions */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                onClick={() => handleCopyNextReady(activeTokenSource)}
                title="Instantly copy the next available token email"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-1.5 text-[11.5px] font-bold text-[#047857] hover:bg-[#d1fae5] transition shadow-xs cursor-pointer"
              >
                <Zap size={13} className="text-[#047857]" />
                <span>Copy Next Ready</span>
              </button>

              <button
                onClick={() => handleCopyAllReady(activeTokenSource)}
                title="Copy all available ready emails (newline-separated)"
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-[11.5px] font-semibold text-ink hover:bg-[#f8f9f5] transition shadow-xs cursor-pointer"
              >
                <Copy size={12} className="text-muted" />
                <span>Copy All Ready ({activeTokenSummary?.available ?? 0})</span>
              </button>
            </div>
          </div>

          {tokenBatchCopied && (
            <div className="rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] px-3.5 py-2 text-[12px] font-semibold text-[#047857] flex items-center gap-2 animate-in fade-in">
              <Check size={14} />
              <span>{tokenBatchCopied}</span>
            </div>
          )}

          {/* Search, Status & Sort Controls */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="relative min-w-0 flex-1 w-full sm:w-auto">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="text"
                placeholder="Search email or profile..."
                value={tokenSearch}
                onChange={(e) => setTokenSearch(e.target.value)}
                className="w-full h-9 rounded-xl border border-line bg-white pl-9 pr-3 text-[12px] text-ink placeholder:text-muted/60 focus:border-forest focus:outline-none shadow-xs"
              />
              {tokenSearch && (
                <button
                  onClick={() => setTokenSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {/* Status Filter */}
              <div className="flex items-center gap-1 bg-white border border-line rounded-xl p-1 text-[11px]">
                <button
                  onClick={() => setTokenStatusFilter("all")}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                    tokenStatusFilter === "all"
                      ? "bg-forest text-white"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  All ({activeTokenSource.length})
                </button>
                <button
                  onClick={() => setTokenStatusFilter("available")}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                    tokenStatusFilter === "available"
                      ? "bg-[#ecfdf5] text-[#047857]"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Ready ({activeTokenSummary?.available ?? 0})
                </button>
                <button
                  onClick={() => setTokenStatusFilter("cooldown")}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                    tokenStatusFilter === "cooldown"
                      ? "bg-[#fffbeb] text-[#b45309]"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Cooldown ({activeTokenSummary?.inCooldown ?? 0})
                </button>
              </div>

              {/* Sort Dropdown */}
              <select
                value={tokenSort}
                onChange={(e) => setTokenSort(e.target.value as any)}
                className="h-9 rounded-xl border border-line bg-white px-3 text-[11px] font-semibold text-ink focus:border-forest focus:outline-none"
              >
                <option value="cooldown-first">In Cooldown First</option>
                <option value="available-first">Ready / Available First</option>
                <option value="days-asc">Least Days Left</option>
                <option value="email">Email (A-Z)</option>
              </select>
            </div>
          </div>

          {/* Tokens Table */}
          <div className="rounded-2xl border border-line bg-white shadow-card overflow-hidden">
            <div className="p-4 border-b border-line flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-[#fbfcf8]">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-[13px] font-bold text-ink">
                    {activeTab === "codex" ? "Codex" : "Antigravity"} Token Expiry Ledger
                  </h4>
                  <span className="rounded-full bg-[#ecfdf5] border border-[#a7f3d0] px-2 py-0.5 text-[9.5px] font-bold text-[#047857]">
                    {activeTab === "codex" ? "Codex Cooldown Tracker" : "Google Cooldown Tracker"}
                  </span>
                </div>
                <p className="text-[11px] text-muted">
                  Showing {filteredTokens.length} of {activeTokenSource.length} accounts
                </p>
              </div>

              {copiedEmail && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#ecfdf5] border border-[#a7f3d0] px-2.5 py-1 text-[11px] font-semibold text-[#047857] animate-in fade-in">
                  <Check size={12} /> Copied {copiedEmail} to clipboard
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-line bg-[#fafbf7] text-[10.5px] font-bold uppercase tracking-wider text-muted">
                    <th className="py-2.5 px-4">Email Account</th>
                    <th className="py-2.5 px-4">Chrome Profile</th>
                    <th className="py-2.5 px-4 text-center">Status</th>
                    <th className="py-2.5 px-4 text-center">Days Left</th>
                    <th className="py-2.5 px-4 text-right">Last Used</th>
                    <th className="py-2.5 px-4 text-right">Cooldown</th>
                    <th className="py-2.5 px-4 text-right">Available Again</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f2eb]">
                  {filteredTokens.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-muted">
                        No accounts match the current filter or search criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredTokens.map((t) => (
                      <tr key={t.id} className="hover:bg-[#fafbf7] transition">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-ink">{t.email}</span>
                            <button
                              onClick={() => handleCopyEmail(t.email)}
                              title={
                                copiedEmail === t.email ? "Copied to clipboard!" : "Copy email"
                              }
                              className={`inline-flex items-center gap-1 transition px-1.5 py-0.5 rounded-md text-[11px] font-medium cursor-pointer ${
                                copiedEmail === t.email
                                  ? "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0] shadow-2xs"
                                  : "text-muted/60 hover:text-ink hover:bg-[#eff1eb]"
                              }`}
                            >
                              {copiedEmail === t.email ? (
                                <>
                                  <Check size={11} className="text-[#047857]" />
                                  <span className="text-[10px] font-bold text-[#047857]">
                                    Copied!
                                  </span>
                                </>
                              ) : (
                                <Copy size={12} />
                              )}
                            </button>
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <span className="inline-flex items-center rounded-lg bg-[#f0f2eb] px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                            {t.chromeProfile}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                              t.isAvailable
                                ? "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]"
                                : "bg-[#fffbeb] text-[#b45309] border border-[#fde68a]"
                            }`}
                          >
                            {t.isAvailable ? (
                              <>
                                <Check size={11} /> Ready
                              </>
                            ) : (
                              <>
                                <Clock size={11} /> {t.daysLeft}d cooldown
                              </>
                            )}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-center">
                          {t.isAvailable ? (
                            <span className="text-[11px] font-bold text-[#059669]">0 days</span>
                          ) : (
                            <div className="inline-flex flex-col items-center">
                              <span className="text-[12px] font-extrabold text-[#b45309]">
                                {t.daysLeft} day
                              </span>
                              <div className="w-12 h-1.5 bg-[#f0f2eb] rounded-full overflow-hidden mt-1">
                                <div
                                  className="h-full bg-[#f59e0b] rounded-full"
                                  style={{
                                    width: `${Math.min(100, Math.max(10, ((t.cooldownDays - t.daysLeft) / t.cooldownDays) * 100))}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right text-muted text-[11.5px] font-mono">
                          {t.lastUsed || "—"}
                        </td>

                        <td className="py-3 px-4 text-right text-muted text-[11.5px]">
                          {t.cooldownDays} days
                        </td>

                        <td className="py-3 px-4 text-right">
                          <span
                            className={`text-[12px] font-semibold ${
                              t.isAvailable ? "text-ink" : "text-[#b45309] font-bold"
                            }`}
                          >
                            {t.availableAgain || "Available"}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          TAB 3: PLACEMENT & CAREER TRACKER
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === "placements" && (
        <div className="space-y-6">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                Total Applied
              </span>
              <p className="mt-1 text-[22px] font-bold text-ink tracking-tight">
                {data.jobApplications.length}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">Via Superset & Portals</p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                Active / In Process
              </span>
              <p className="mt-1 text-[22px] font-bold text-forest tracking-tight">
                {
                  data.jobApplications.filter((j) => !j.status.toLowerCase().includes("reject"))
                    .length
                }
              </p>
              <p className="mt-1 text-[10.5px] text-muted">Awaiting OA / Interview</p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                Top Source
              </span>
              <p className="mt-1 text-[22px] font-bold text-ink tracking-tight truncate">
                {topPlacementSource}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">Most frequent application channel</p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                Latest Action
              </span>
              <p className="mt-1 text-[16px] font-bold text-forest tracking-tight truncate">
                {latestPlacementAction}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">Current candidate status</p>
            </div>
          </div>

          {/* Active Pipelines & Action Items Card */}
          {activeApplications.length > 0 && (
            <div className="rounded-2xl border border-line bg-linear-to-br from-[#fafbf7] to-white p-4 sm:p-5 shadow-card">
              <div className="flex items-center justify-between border-b border-line/60 pb-3 mb-3">
                <div className="flex items-center gap-2">
                  <div className="grid h-7 w-7 place-items-center rounded-lg bg-[#ecfdf5] text-[#047857]">
                    <Sparkles size={14} />
                  </div>
                  <div>
                    <h4 className="text-[13px] font-bold text-ink">
                      Active Career Pipelines & Next Actions
                    </h4>
                    <p className="text-[11px] text-muted">
                      {activeApplications.length} active applications progressing
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-[#ecfdf5] border border-[#a7f3d0] px-2.5 py-0.5 text-[10.5px] font-bold text-[#047857]">
                  Awaiting OA / Next Round
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeApplications.map((app) => {
                  const freshness = getPlacementTimelineFreshness(app.appliedDate, app.status);
                  const links = extractActionLinks(`${app.notes || ""} ${app.lastUpdate || ""}`);
                  return (
                    <div
                      key={app.id}
                      className="rounded-xl border border-line/80 bg-white p-3.5 shadow-2xs flex flex-col justify-between hover:border-forest/40 transition"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-[13px] text-ink truncate">
                            {app.company}
                          </span>
                          <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-[#eff6ff] text-[#1d4ed8]">
                            {app.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted truncate mt-0.5">{app.role}</p>

                        {/* Timeline Freshness Pill */}
                        <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 text-[9.5px] font-bold ${freshness.badgeClass}`}
                          >
                            {freshness.label}
                          </span>
                          {app.interviewStage && (
                            <span className="rounded-md bg-[#faf5ff] border border-[#e9d5ff] px-2 py-0.5 text-[9.5px] font-semibold text-[#7e22ce] truncate">
                              {app.interviewStage}
                            </span>
                          )}
                        </div>

                        {/* Smart Action Links */}
                        {links.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {links.map((link) => (
                              <a
                                key={link.url}
                                href={link.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] px-2.5 py-1 text-[10.5px] font-bold text-[#1e293b] hover:bg-forest hover:text-white hover:border-forest transition shadow-2xs group"
                              >
                                {renderLinkIcon(link.type)}
                                <span>{link.label}</span>
                                <ExternalLink
                                  size={10}
                                  className="opacity-70 group-hover:opacity-100"
                                />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-[#f0f2eb] flex items-center justify-between text-[10.5px]">
                        <span className="font-medium text-forest truncate max-w-[130px]">
                          {app.source}
                        </span>
                        <button
                          onClick={() => handleCopyJobDetails(app)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold text-muted hover:text-ink hover:bg-[#f1f3ed] transition cursor-pointer"
                          title="Copy candidate summary"
                        >
                          {copiedJobId === app.id ? (
                            <>
                              <Check size={11} className="text-[#059669]" />
                              <span className="text-[#059669] font-bold">Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy size={11} />
                              <span>Copy Details</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Search, Status & Source Filter Header */}
          <div className="grid grid-cols-1 gap-3 2xl:grid-cols-[18rem_minmax(0,1fr)] 2xl:items-start">
            <div className="relative min-w-0 w-full">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={placementSearch}
                onChange={(e) => setPlacementSearch(e.target.value)}
                placeholder="Search company, role or location..."
                className="h-9 w-full min-w-0 rounded-xl border border-line bg-white pl-9 pr-3 text-[12px] text-ink placeholder:text-muted focus:border-forest focus:outline-none shadow-xs"
              />
              {placementSearch && (
                <button
                  onClick={() => setPlacementSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="flex min-w-0 w-full flex-wrap items-center gap-2">
              {/* Status Chips */}
              <div className="flex flex-wrap items-center gap-1 bg-white border border-line rounded-xl p-1 text-[11px] min-w-0 max-w-full">
                <button
                  onClick={() => setPlacementStatusFilter("all")}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition whitespace-nowrap ${
                    placementStatusFilter === "all"
                      ? "bg-forest text-white"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  All ({data.jobApplications.length})
                </button>
                <button
                  onClick={() => setPlacementStatusFilter("active")}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition whitespace-nowrap ${
                    placementStatusFilter === "active"
                      ? "bg-[#ecfdf5] text-[#047857]"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Active ({activeApplications.length})
                </button>
                {placementStatuses.map((st) => {
                  const count = data.jobApplications.filter((j) => j.status === st).length;
                  return (
                    <button
                      key={st}
                      onClick={() => setPlacementStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-lg font-semibold transition whitespace-nowrap ${
                        placementStatusFilter === st
                          ? "bg-forest text-white"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      {st} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Source Dropdown */}
              {placementSources.length > 1 && (
                <select
                  value={placementSourceFilter}
                  onChange={(e) => setPlacementSourceFilter(e.target.value)}
                  className="h-9 rounded-xl border border-line bg-white px-2.5 text-[11px] font-semibold text-ink focus:border-forest focus:outline-none shadow-xs"
                >
                  <option value="all">All Sources</option>
                  {placementSources.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Job Applications List / Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPlacements.map((job) => {
              const freshness = getPlacementTimelineFreshness(job.appliedDate, job.status);
              const links = extractActionLinks(`${job.notes || ""} ${job.lastUpdate || ""}`);
              return (
                <div
                  key={job.id}
                  className="rounded-2xl border border-line bg-white p-5 shadow-card flex flex-col justify-between hover:border-forest/40 transition"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#f0f2eb] text-[#3e483f] font-bold text-[13px]">
                            {job.company.charAt(0)}
                          </span>
                          <div>
                            <h4 className="text-[14px] font-bold text-ink leading-tight truncate">
                              {job.company}
                            </h4>
                            <span className="text-[11px] text-muted flex items-center gap-1 mt-0.5">
                              <MapPin size={10} /> {job.location || "Remote / Co-located"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        {/* Timeline Freshness Pill */}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[9.5px] font-bold shrink-0 ${freshness.badgeClass}`}
                        >
                          {freshness.label}
                        </span>

                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                            job.status.toLowerCase().includes("reject")
                              ? "bg-[#fee2e2] text-[#991b1b]"
                              : job.status.toLowerCase().includes("offer")
                                ? "bg-[#ecfdf5] text-[#047857]"
                                : "bg-[#eff6ff] text-[#1d4ed8]"
                          }`}
                        >
                          {job.status}
                        </span>
                      </div>
                    </div>

                    <p className="mt-3 text-[12.5px] font-semibold text-ink">{job.role}</p>

                    {/* Recruiter / Stage / Next Action pills */}
                    {(job.recruiter || job.interviewStage || job.nextAction) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                        {job.interviewStage && (
                          <span className="rounded-md bg-[#eff6ff] border border-[#dbeafe] px-2 py-0.5 font-bold text-[#1d4ed8]">
                            Stage: {job.interviewStage}
                          </span>
                        )}
                        {job.recruiter && (
                          <span className="rounded-md bg-[#f4f5f0] border border-[#e5e7eb] px-2 py-0.5 font-medium text-[#4b5563]">
                            Recruiter: <strong>{job.recruiter}</strong>
                          </span>
                        )}
                        {job.nextAction && (
                          <span className="rounded-md bg-[#ecfdf5] border border-[#a7f3d0] px-2 py-0.5 font-bold text-[#047857]">
                            Action: {job.nextAction}
                          </span>
                        )}
                      </div>
                    )}

                    {job.notes && (
                      <p className="mt-2.5 text-[11px] text-[#4d564e] bg-[#fbfcf9] p-3 rounded-xl border border-[#eff1ec] leading-relaxed">
                        {job.notes}
                      </p>
                    )}

                    {/* Smart Action Links Extractor */}
                    {links.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {links.map((link) => (
                          <a
                            key={link.url}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] px-2.5 py-1 text-[11px] font-bold text-[#1e293b] hover:bg-forest hover:text-white hover:border-forest transition shadow-2xs group"
                          >
                            {renderLinkIcon(link.type)}
                            <span>{link.label}</span>
                            <ExternalLink
                              size={10}
                              className="opacity-70 group-hover:opacity-100"
                            />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#f0f2eb] flex items-center justify-between text-[11px] text-muted">
                    <span className="flex items-center gap-1">
                      <Building2 size={12} /> {job.source}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <span className="font-semibold text-ink">
                        Applied: {formatPlacementDate(job.appliedDate)}
                      </span>
                      <button
                        onClick={() => handleCopyJobDetails(job)}
                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-[10.5px] font-semibold text-ink hover:bg-[#f1f3ed] transition shadow-2xs cursor-pointer"
                        title="Copy formatted candidate brief"
                      >
                        {copiedJobId === job.id ? (
                          <>
                            <Check size={11} className="text-[#059669]" />
                            <span className="text-[#059669] font-bold">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy size={11} className="text-muted" />
                            <span>Copy Details</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          TAB 4: LIFE & PERSPECTIVE ("TIME SPENT ON EARTH")
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === "life" && (
        <div className="space-y-6">
          {/* Main Hero Card */}
          <div className="rounded-3xl border border-line bg-gradient-to-br from-[#1a2e26] via-[#1c2e26] to-[#14241d] p-6 sm:p-8 text-white shadow-lg relative overflow-hidden">
            <div className="relative z-10 max-w-xl">
              <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#a7f3d0]">
                Life Perspective Odometer
              </span>
              <h3 className="mt-3 text-[28px] sm:text-[32px] font-bold tracking-tight">
                {data.lifeStats.ageYears} Years on Earth
              </h3>
              <p className="mt-1 text-[13px] text-white/70">
                {data.lifeStats.birthdate
                  ? `Born on ${data.lifeStats.birthdate}. Every moment recorded is time well lived.`
                  : "Add a birthdate to the connected tracker to see this odometer."}
              </p>

              <div className="mt-6 flex flex-wrap gap-4 pt-4 border-t border-white/10">
                <div>
                  <span className="text-[10.5px] uppercase tracking-wider text-white/50 block">
                    Next Birthday
                  </span>
                  <span className="text-[18px] font-bold text-[#fde047]">
                    {data.lifeStats.daysUntilNextBirthday} days
                  </span>
                </div>
                <div>
                  <span className="text-[10.5px] uppercase tracking-wider text-white/50 block">
                    Weeks Lived
                  </span>
                  <span className="text-[18px] font-bold text-white">
                    {data.lifeStats.totalWeeks.toLocaleString()} weeks
                  </span>
                </div>
                <div>
                  <span className="text-[10.5px] uppercase tracking-wider text-white/50 block">
                    Total Days
                  </span>
                  <span className="text-[18px] font-bold text-white">
                    {data.lifeStats.totalDays.toLocaleString()} days
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Odometer Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Total Days", val: data.lifeStats.totalDays.toLocaleString() },
              { label: "Total Months", val: data.lifeStats.totalMonths.toLocaleString() },
              { label: "Total Weeks", val: data.lifeStats.totalWeeks.toLocaleString() },
              { label: "Hours Lived", val: data.lifeStats.totalHours.toLocaleString() },
              { label: "Minutes Lived", val: data.lifeStats.totalMinutes.toLocaleString() },
              { label: "Seconds Lived", val: data.lifeStats.totalSeconds.toLocaleString() },
              { label: "Current Age", val: `${data.lifeStats.ageYears} Years` },
              { label: "Next Milestone", val: `${(data.lifeStats.ageYears || 21) + 1} Years` },
            ].map(({ label, val }) => (
              <div key={label} className="rounded-2xl border border-line bg-white p-4 shadow-card">
                <span className="text-[10.5px] font-semibold text-muted uppercase tracking-wider">
                  {label}
                </span>
                <p className="mt-1 text-[20px] font-bold text-ink tracking-tight">{val}</p>
              </div>
            ))}
          </div>

          {/* Interplanetary Ages Card */}
          <div className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles size={16} className="text-forest" />
              <h3 className="text-[14px] font-bold text-ink">Age on Other Planets</h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-line bg-[#fbfcf9] p-4 text-center">
                <span className="text-[11px] font-bold text-muted uppercase">Mercury</span>
                <p className="mt-1 text-[20px] font-extrabold text-ink">
                  {data.lifeStats.planetAges.mercury}{" "}
                  <span className="text-[11px] font-normal text-muted">yrs</span>
                </p>
                <span className="text-[10px] text-muted">88-day orbit</span>
              </div>
              <div className="rounded-xl border border-line bg-[#fbfcf9] p-4 text-center">
                <span className="text-[11px] font-bold text-muted uppercase">Venus</span>
                <p className="mt-1 text-[20px] font-extrabold text-ink">
                  {data.lifeStats.planetAges.venus}{" "}
                  <span className="text-[11px] font-normal text-muted">yrs</span>
                </p>
                <span className="text-[10px] text-muted">225-day orbit</span>
              </div>
              <div className="rounded-xl border border-line bg-[#fbfcf9] p-4 text-center">
                <span className="text-[11px] font-bold text-muted uppercase">Mars</span>
                <p className="mt-1 text-[20px] font-extrabold text-ink">
                  {data.lifeStats.planetAges.mars}{" "}
                  <span className="text-[11px] font-normal text-muted">yrs</span>
                </p>
                <span className="text-[10px] text-muted">687-day orbit</span>
              </div>
              <div className="rounded-xl border border-line bg-[#fbfcf9] p-4 text-center">
                <span className="text-[11px] font-bold text-muted uppercase">Jupiter</span>
                <p className="mt-1 text-[20px] font-extrabold text-ink">
                  {data.lifeStats.planetAges.jupiter}{" "}
                  <span className="text-[11px] font-normal text-muted">yrs</span>
                </p>
                <span className="text-[10px] text-muted">11.86-year orbit</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          TAB 5: GADGETS & PURCHASES TRACKER
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === "purchases" && selectedAsset && (
        <AssetDetail
          focus={assetFocus}
          asset={selectedAsset}
          referenceId={assetDocumentKey(selectedAsset)}
          record={assetRecords[assetDocumentKey(selectedAsset)] || {}}
          documents={assetDocuments[assetDocumentKey(selectedAsset)] || []}
          disabled={!!subscriptionsDisabled || !onAssetRecordsChange || !onAssetDocumentsChange}
          onChange={(record) =>
            onAssetRecordsChange?.({ ...assetRecords, [assetDocumentKey(selectedAsset)]: record })
          }
          onDocumentsChange={(documents) =>
            onAssetDocumentsChange?.({
              ...assetDocuments,
              [assetDocumentKey(selectedAsset)]: documents,
            })
          }
          onReminder={
            onAssetWarrantyReminder
              ? (date) =>
                  onAssetWarrantyReminder(
                    assetDocumentKey(selectedAsset),
                    selectedAsset.product,
                    date,
                  )
              : undefined
          }
          onBack={closeAssetDetail}
        />
      )}
      {activeTab === "purchases" && !selectedAsset && (
        <div className="space-y-6">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                Total Tech Value
              </span>
              <p className="mt-1 text-[22px] font-bold text-forest tracking-tight">
                ₹{totalPurchaseValue.toLocaleString()}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">Hardware & gadgets inventory</p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                Devices Logged
              </span>
              <p className="mt-1 text-[22px] font-bold text-ink tracking-tight">
                {data.purchases.length}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">Tracked with order records</p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                Primary Ecosystem
              </span>
              <p className="mt-1 text-[22px] font-bold text-ink tracking-tight">{primaryBrand}</p>
              <p className="mt-1 text-[10.5px] text-muted">Most logged hardware brand</p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                Confirmed Warranties
              </span>
              <p className="mt-1 text-[22px] font-bold text-[#059669] tracking-tight flex items-center gap-1.5">
                <ShieldCheck size={18} className="text-[#059669]" />
                {activeWarrantyCount}
              </p>
              <p className="mt-1 text-[10.5px] text-muted">Based on saved expiry dates</p>
            </div>
          </div>

          {assetLinkError && (
            <p
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
            >
              {assetLinkError}
            </p>
          )}
          <DocumentLibrary
            documents={documentLibrary(data.purchases, assetDocuments, assetRecords, subscriptions)}
          />

          {/* Search, Brand Filter Chips & Sort Controls */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="relative min-w-0 flex-1 w-full sm:w-auto">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={purchaseSearch}
                onChange={(e) => setPurchaseSearch(e.target.value)}
                placeholder="Search product, model, seller or brand..."
                className="h-9 w-full sm:w-72 rounded-xl border border-line bg-white pl-9 pr-3 text-[12px] text-ink placeholder:text-muted focus:border-forest focus:outline-none shadow-xs"
              />
              {purchaseSearch && (
                <button
                  onClick={() => setPurchaseSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {/* Brand Filter Chips */}
              <div className="flex flex-wrap items-center gap-1 bg-white border border-line rounded-xl p-1 text-[11px] min-w-0 max-w-full">
                <button
                  onClick={() => setPurchaseBrandFilter("all")}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition whitespace-nowrap ${
                    purchaseBrandFilter === "all"
                      ? "bg-forest text-white"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  All Brands ({data.purchases.length})
                </button>
                {purchaseBrands.map((b) => {
                  const count = data.purchases.filter((p) => p.brand === b).length;
                  return (
                    <button
                      key={b}
                      onClick={() => setPurchaseBrandFilter(b)}
                      className={`px-2.5 py-1 rounded-lg font-semibold transition whitespace-nowrap ${
                        purchaseBrandFilter === b
                          ? "bg-forest text-white"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      {b} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Sort Dropdown */}
              <select
                value={purchaseSort}
                onChange={(e) => setPurchaseSort(e.target.value as any)}
                className="h-9 rounded-xl border border-line bg-white px-2.5 text-[11px] font-semibold text-ink focus:border-forest focus:outline-none shadow-xs"
              >
                <option value="price-desc">Price: High to Low</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="date-desc">Newest First</option>
                <option value="date-asc">Oldest First</option>
              </select>
            </div>
          </div>

          {/* Purchases Grid */}
          {filteredPurchases.length === 0 ? (
            <div className="rounded-2xl border border-line bg-white p-12 text-center text-muted shadow-card">
              <Laptop size={32} className="mx-auto text-muted/40 mb-2" />
              <p className="font-semibold text-ink">No devices found</p>
              <p className="text-[12px] mt-1">
                Try clearing your search query or selecting &quot;All Brands&quot;.
              </p>
              <button
                onClick={() => {
                  setPurchaseSearch("");
                  setPurchaseBrandFilter("all");
                }}
                className="mt-4 rounded-xl border border-line bg-[#fbfcf9] px-4 py-1.5 text-[11px] font-semibold text-ink hover:bg-[#f1f3ed]"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredPurchases.map((p) => {
                const expiry = assetRecords[assetDocumentKey(p)]?.warrantyEnd;
                const current = new Date();
                const expired =
                  expiry &&
                  expiry <
                    `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
                const lifecycle = expiry
                  ? {
                      label: expired ? `Warranty expired · ${expiry}` : `Warranty until ${expiry}`,
                      badgeClass: expired
                        ? "bg-amber-50 text-amber-800 border border-amber-200"
                        : "bg-emerald-50 text-emerald-800 border border-emerald-200",
                    }
                  : getDeviceLifecycleBadge(p.daysSinceDelivery, p.product, p.model);
                return (
                  <div
                    key={p.sNo}
                    className="rounded-2xl border border-line bg-white p-5 shadow-card flex flex-col justify-between hover:border-forest/40 transition"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                            {p.brand}
                          </span>
                          <h4 className="text-[15px] font-bold text-ink leading-tight">
                            {p.product}
                          </h4>
                          <p className="text-[11.5px] text-muted mt-0.5 line-clamp-1">{p.model}</p>
                        </div>

                        <span className="rounded-xl bg-[#f0f2eb] px-3 py-1 text-[13px] font-extrabold text-forest shrink-0">
                          {p.priceFormatted}
                        </span>
                      </div>

                      <AssetManagement
                        onOpenDetail={() => void openAssetDetail(p)}
                        referenceId={assetDocumentKey(p)}
                        name={p.product}
                        model={p.model}
                        documents={assetDocuments[assetDocumentKey(p)] || []}
                        record={assetRecords[assetDocumentKey(p)] || {}}
                        disabled={!!subscriptionsDisabled}
                        onDocumentsChange={
                          onAssetDocumentsChange
                            ? (documents) =>
                                onAssetDocumentsChange({
                                  ...assetDocuments,
                                  [assetDocumentKey(p)]: documents,
                                })
                            : undefined
                        }
                        onRecordChange={
                          onAssetRecordsChange
                            ? (record) =>
                                onAssetRecordsChange({
                                  ...assetRecords,
                                  [assetDocumentKey(p)]: record,
                                })
                            : undefined
                        }
                        onReminder={
                          onAssetWarrantyReminder
                            ? (date) =>
                                onAssetWarrantyReminder(assetDocumentKey(p), p.product, date)
                            : undefined
                        }
                      />

                      {/* Warranty & Lifecycle Badge */}
                      <div className="mt-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${lifecycle.badgeClass}`}
                        >
                          <ShieldCheck size={11} />
                          {lifecycle.label}
                        </span>
                      </div>

                      <div className="mt-3.5 grid grid-cols-2 gap-2 text-[11px] bg-[#fbfcf9] p-3 rounded-xl border border-[#eff1ec]">
                        <div>
                          <span className="text-muted block text-[10px]">Purchased</span>
                          <span className="font-semibold text-ink">{p.orderDate || "—"}</span>
                        </div>
                        <div>
                          <span className="text-muted block text-[10px]">Seller</span>
                          <span className="font-semibold text-ink truncate block">
                            {p.seller || "—"}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted block text-[10px]">Payment Mode</span>
                          <span className="font-semibold text-ink">{p.paymentMode || "—"}</span>
                        </div>
                        <div>
                          <span className="text-muted block text-[10px]">Age Since Delivery</span>
                          <span className="font-semibold text-forest truncate block">
                            {p.timeSinceDelivery || "—"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ─── Modal: Log EB Reading ─── */}
      {showAddReadingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-line animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="text-[14px] font-bold text-ink">Log Meter Reading</h3>
              <button
                onClick={() => setShowAddReadingModal(false)}
                className="text-muted hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAddReading} className="mt-4 space-y-3.5">
              <p className="text-xs text-muted">
                Saved with your account tracker records, separately from the spreadsheet. Check sync
                status after saving.
              </p>
              {manualSaveError && (
                <p role="alert" className="text-sm text-red-700">
                  {manualSaveError}
                </p>
              )}
              <div>
                <label className="text-[11px] font-semibold text-muted block mb-1">
                  Meter Reading (Units)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 320.5"
                  value={newReadingVal}
                  onChange={(e) => setNewReadingVal(e.target.value)}
                  className="w-full h-9 rounded-xl border border-line px-3 text-[13px] text-ink focus:border-forest focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-muted block mb-1">
                  Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={newReadingDateTime}
                  onChange={(e) => setNewReadingDateTime(e.target.value)}
                  className="w-full h-9 rounded-xl border border-line px-3 text-[12px] text-ink focus:border-forest focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-muted block mb-1">
                  Billing Cycle
                </label>
                <select
                  value={newReadingCycle}
                  onChange={(e) => setNewReadingCycle(e.target.value)}
                  className="w-full h-9 rounded-xl border border-line px-3 text-[12px] text-ink focus:border-forest focus:outline-none"
                >
                  <option value="Nov">November</option>
                  <option value="Dec">December</option>
                  <option value="Oct">October</option>
                  <option value="Sep">September</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddReadingModal(false)}
                  className="rounded-xl border border-line px-3 py-1.5 text-[11px] font-semibold text-muted hover:bg-[#f1f3ed]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-forest px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-[#8b1116]"
                >
                  Save Reading
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── Modal: Log Expense ─── */}
      {showAddExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-line animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="text-[14px] font-bold text-ink">Log New Expense</h3>
              <button
                onClick={() => setShowAddExpenseModal(false)}
                className="text-muted hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAddExpense} className="mt-4 space-y-3.5">
              <p className="text-xs text-muted">
                Saved with your account tracker records, separately from the spreadsheet. Check sync
                status after saving.
              </p>
              {manualSaveError && (
                <p role="alert" className="text-sm text-red-700">
                  {manualSaveError}
                </p>
              )}
              <div>
                <label className="text-[11px] font-semibold text-muted block mb-1">
                  Item / Merchant
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Swiggy, Metro, Snacks"
                  value={newExpenseItem}
                  onChange={(e) => setNewExpenseItem(e.target.value)}
                  className="w-full h-9 rounded-xl border border-line px-3 text-[13px] text-ink focus:border-forest focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-muted block mb-1">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 150"
                  value={newExpenseAmount}
                  onChange={(e) => setNewExpenseAmount(e.target.value)}
                  className="w-full h-9 rounded-xl border border-line px-3 text-[13px] text-ink focus:border-forest focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-muted block mb-1">Category</label>
                <select
                  value={newExpenseCategory}
                  onChange={(e) => setNewExpenseCategory(e.target.value)}
                  className="w-full h-9 rounded-xl border border-line px-3 text-[12px] text-ink focus:border-forest focus:outline-none"
                >
                  <option value="Food and Grocery">Food & Grocery</option>
                  <option value="Commute">Commute</option>
                  <option value="Dinner">Dinner</option>
                  <option value="Snacks">Snacks</option>
                  <option value="Investments">Investments</option>
                  <option value="Entertainment">Entertainment</option>
                  <option value="Mobile & Internet">Mobile & Internet</option>
                  <option value="Others">Others</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-muted block mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Additional context"
                  value={newExpenseNotes}
                  onChange={(e) => setNewExpenseNotes(e.target.value)}
                  className="w-full h-9 rounded-xl border border-line px-3 text-[12px] text-ink focus:border-forest focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddExpenseModal(false)}
                  className="rounded-xl border border-line px-3 py-1.5 text-[11px] font-semibold text-muted hover:bg-[#f1f3ed]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-forest px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-[#8b1116]"
                >
                  Add Transaction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
