"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Mail,
  FileText,
  ArrowRight,
  ShieldCheck,
  Calendar,
  Lock,
  Headphones,
  Gauge,
  Key,
  Zap,
  Wallet,
  Briefcase,
  Laptop,
  CheckCircle2,
  ExternalLink,
  Github,
  ChevronDown,
  Sparkles,
  Target,
  Play,
  Pause,
  Volume2,
  Globe,
  Keyboard,
  Layers,
  Menu,
  X,
  Award,
  Film,
  ArrowUp,
} from "lucide-react";
import { ambientSound, AmbientSoundType } from "@/lib/ambientSound";
import { WhatsNew } from "@/components/WhatsNew";
import { currentRelease } from "@/lib/releaseNotes";
import { electricityDemo } from "@/lib/electricityDemo";

const wholeDayFeatures = [
  {
    title: "Morning check-in & opportunities",
    text: "Open Morning Brief for recent loaded Gmail and possible job, internship or placement messages. Review a role before saving it as a task, or enter an Outlook role manually. External Outlook, WhatsApp and Instagram links do not claim unread counts.",
  },
  {
    title: "Follow an application through",
    text: "Opportunity-tagged tasks track To apply, Applied, Interview, Offer and Closed, with an optional follow-up date. Your application deadline and task completion stay independent; follow-up dates do not send notifications.",
  },
  {
    title: "Daily & weekly reviews",
    text: "Overview brings together recorded task completions, focus minutes, habit progress, upcoming events and renewal decisions. Links take you back to the existing screens; reviews use loaded records and never change them.",
  },
  {
    title: "Tasks that fit your routine",
    text: "Capture dates and tags with local quick-add, organise projects and checklists, and preview the next repeat dates before saving. Snooze, skip or pause repeating tasks while retaining completed history and guarded Undo.",
  },
  {
    title: "Quick Capture, your order",
    text: "Reorder or hide Task, Note, Scratchpad and Focus. Capture a draft, or open the timer without starting it. Optional voice input requires browser support and may use the browser’s online speech service.",
  },
  {
    title: "Find the record you need",
    text: "Search loaded tasks, calendars, notes, subscriptions and recharges with filters. Section searches highlight matching context. Locked notes remain excluded until unlocked; re-locking removes them from results.",
  },
  {
    title: "Decide before a renewal",
    text: "Compare recorded payments and current plan rates, set per-currency budgets and review Keep, Cancel or Decide later choices. Link reviewed Gmail receipts or journal evidence without changing provider billing.",
  },
  {
    title: "Documents & asset care",
    text: "Keep private receipts and reference links with tasks, subscriptions or assets. Review warranty, service, claims and maintenance records. Configured private storage supports attachment coverage checks and portable document exports.",
  },
  {
    title: "Sync, backup & recovery",
    text: "See pending edits, conflicts and device activity. Check handoff readiness, review local sync estimates, validate a backup file and preview restore changes. Database snapshots and optional encrypted external copies require configured storage.",
  },
  {
    title: "Install & return to your place",
    text: "Use a supported browser to install Routino. A cached production shell can open locally saved records offline; integrations need a connection. Account-scoped navigation remembers your section on this device, with explicit links taking priority.",
  },
  {
    title: "Your layout, your categories",
    text: "Reorder Overview widgets, choose accessible display settings and sync Time Audit keyword rules. Preview event matches and changes before saving. A screen-sharing privacy shield hides the current workspace until you reveal it.",
  },
  {
    title: "Saved for Later",
    text: "Save reels, posts, videos and articles from the sidebar or Quick Capture. Add notes and tags, then mark links Reviewed or reopen them. Existing Read Later records use the same account sync; viewing opens the original website.",
  },
];
const dayStages = [
  {
    title: "Start with clarity",
    description: "Review your morning, opportunities and the day ahead.",
    features: [0, 1, 2],
  },
  {
    title: "Make room for progress",
    description: "Capture the next step and find what you need.",
    features: [3, 4, 5],
  },
  {
    title: "Keep life organised",
    description: "Review renewals, documents and saved reading.",
    features: [6, 7, 11],
  },
  {
    title: "Return with confidence",
    description: "Keep your layout, sync and recovery tools close.",
    features: [8, 9, 10],
  },
];

const landingNavItems = [
  { id: "features", label: "Features", mobileLabel: "Features" },
  { id: "demo-audio", label: "Live Demos", mobileLabel: "Live Demos" },
  { id: "how-it-works", label: "How It Works", mobileLabel: "How It Works" },
  { id: "trackers", label: "Trackers Hub", mobileLabel: "Trackers Hub" },
  { id: "security", label: "Security", mobileLabel: "Security & Privacy" },
  { id: "faq", label: "FAQ", mobileLabel: "FAQ" },
];

export default function LandingPage() {
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [dayStage, setDayStage] = useState(0);
  const [previewHabits, setPreviewHabits] = useState<string[]>([]);
  const [previewTab, setPreviewTab] = useState("Overview");
  const [previewTabReady, setPreviewTabReady] = useState(false);
  const [previewReset, setPreviewReset] = useState(0);
  const [previewResetMessage, setPreviewResetMessage] = useState("");
  useEffect(() => {
    try {
      const tab = sessionStorage.getItem("routino_public_demo_tab");
      if (tab && ["Overview", "Calendar", "Inbox", "Tasks", "Notes", "Trackers"].includes(tab))
        setPreviewTab(tab);
    } catch {
      /* Demo navigation works when browser storage is unavailable. */
    }
    setPreviewTabReady(true);
  }, []);
  useEffect(() => {
    if (!previewTabReady) return;
    try {
      if (previewTab === "Overview") sessionStorage.removeItem("routino_public_demo_tab");
      else sessionStorage.setItem("routino_public_demo_tab", previewTab);
    } catch {
      /* This nonessential tab preference never blocks the demo. */
    }
  }, [previewTab, previewTabReady]);
  const [previewChecked, setPreviewChecked] = useState<string[]>([]);
  const [previewNote, setPreviewNote] = useState("Write your next small step here.");
  const [previewRead, setPreviewRead] = useState<string[]>([]);
  const [previewBrief, setPreviewBrief] = useState(false);
  const [previewRunning, setPreviewRunning] = useState(false);
  const [previewSeconds, setPreviewSeconds] = useState(25 * 60);
  useEffect(() => {
    if (!previewRunning) return;
    const timer = setInterval(() => setPreviewSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearInterval(timer);
  }, [previewRunning]);
  const resetPreview = () => {
    setPreviewTab("Overview");
    setPreviewHabits([]);
    setPreviewChecked([]);
    setPreviewNote("Write your next small step here.");
    setPreviewRead([]);
    setPreviewBrief(false);
    setPreviewRunning(false);
    setPreviewSeconds(1500);
    setPreviewReset((value) => value + 1);
    setPreviewResetMessage("Demo reset. All fictional records restored.");
    try {
      sessionStorage.removeItem("routino_public_demo_tab");
    } catch {
      /* Optional preference. */
    }
  };
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSound, setActiveSound] = useState<AmbientSoundType>("off");
  const [soundVolume, setSoundVolume] = useState<number>(35);
  const [ebInputReading, setEbInputReading] = useState("108");
  const [ebPreviousReading, setEbPreviousReading] = useState("100");
  const [ebElapsedDays, setEbElapsedDays] = useState("4");
  const [ebUnitRate, setEbUnitRate] = useState("1");
  const [ebRoommateSplit, setEbRoommateSplit] = useState<number>(2);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    let frame = 0;
    const updateScrollState = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = 0;
        setShowBackToTop(window.scrollY > 480);
        const marker =
          (document.querySelector("header")?.getBoundingClientRect().height ?? 72) + 32;
        let visibleSection: string | null = null;

        for (const { id } of landingNavItems) {
          const section = document.getElementById(id);
          if (!section) continue;
          const bounds = section.getBoundingClientRect();
          if (bounds.top <= marker && bounds.bottom > marker) visibleSection = id;
        }

        setActiveSection(visibleSection);
      });
    };

    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, []);

  const scrollToTop = () => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
  };

  // Stop ambient sound when leaving the page
  useEffect(() => {
    return () => {
      ambientSound.stop();
    };
  }, []);

  const handleToggleSound = (type: AmbientSoundType) => {
    if (activeSound === type) {
      ambientSound.stop();
      setActiveSound("off");
    } else {
      ambientSound.start(type);
      setActiveSound(type);
    }
  };

  const handleVolumeChange = (newVol: number) => {
    setSoundVolume(newVol);
    ambientSound.setVolume(newVol / 100);
  };

  // EB Calculator logic
  const ebEstimate = electricityDemo(
    ebInputReading,
    ebRoommateSplit,
    ebPreviousReading,
    ebElapsedDays,
    ebUnitRate,
  );
  const formatDemoCost = (value: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);

  return (
    <div
      id="landing-top"
      className="landing-page min-h-screen bg-[#fcfcf9] text-[#1a2e26] selection:bg-forest/15 selection:text-forest"
    >
      <a href="#landing-main" className="landing-skip-link">
        Skip to content
      </a>
      {/* ─── Sticky Header (Glassmorphic) ─── */}
      <header className="sticky top-0 z-50 border-b border-[#e5e7df]/80 bg-white/85 backdrop-blur-md transition-all">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <a
              href="#landing-top"
              aria-label="routino — back to top"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center gap-2.5 group"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/favicon.svg"
                alt=""
                className="h-8 w-8 rounded-xl shadow-xs transition-transform group-hover:scale-105"
              />
              <div className="flex items-baseline gap-1.5">
                <span className="text-[17px] font-extrabold tracking-tight text-ink">routino</span>
              </div>
            </a>
            <span className="hidden sm:inline-flex rounded-full border border-forest/20 bg-[#ecfdf5] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#047857]">
              Open Source
            </span>
          </div>

          {/* Desktop Nav Links */}
          <nav
            aria-label="Landing page sections"
            className="hidden xl:flex items-center gap-2 text-[13px] font-semibold"
          >
            {landingNavItems.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                aria-current={activeSection === item.id ? "location" : undefined}
                className={`rounded-full px-2.5 py-1.5 transition ${
                  activeSection === item.id
                    ? "bg-forest/10 text-forest"
                    : "text-muted hover:text-forest"
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Desktop Action Buttons */}
          <div className="hidden sm:flex items-center gap-3">
            <a
              href="https://github.com/Itssanthoshhere/Routino-Daily-Dashboard"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-[12px] font-semibold text-ink hover:bg-[#f1f3ed] transition shadow-2xs"
            >
              <Github size={14} />
              <span>GitHub</span>
            </a>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-[12px] font-bold text-white hover:bg-[#1a3424] transition shadow-sm"
            >
              <span>Launch Workspace</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          {/* Mobile Hamburger Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-white text-ink xl:hidden cursor-pointer"
            aria-label="Toggle Navigation"
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-navigation"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div
            id="landing-mobile-navigation"
            className="border-b border-line bg-[#fbfcf8] p-5 xl:hidden animate-in fade-in duration-150"
          >
            <nav
              aria-label="Landing page sections"
              className="flex flex-col gap-3 text-[14px] font-semibold"
            >
              {landingNavItems.map((item) => (
                <a
                  key={item.id}
                  onClick={() => setMobileMenuOpen(false)}
                  href={`#${item.id}`}
                  aria-current={activeSection === item.id ? "location" : undefined}
                  className={`rounded-lg px-2 py-1 transition ${
                    activeSection === item.id
                      ? "bg-forest/5 text-forest"
                      : "text-ink hover:text-forest"
                  }`}
                >
                  {item.mobileLabel}
                </a>
              ))}
              <div className="mt-3 flex flex-col gap-2 pt-3 border-t border-line">
                <Link
                  href="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-forest py-2.5 text-[13px] font-bold text-white"
                >
                  <span>Launch Workspace</span>
                  <ArrowRight size={14} />
                </Link>
                <a
                  href="https://github.com/Itssanthoshhere/Routino-Daily-Dashboard"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-line bg-white py-2 text-[13px] font-semibold text-ink"
                >
                  <Github size={15} />
                  <span>GitHub Repository</span>
                </a>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main id="landing-main" tabIndex={-1}>
        {/* ─── Hero Section ─── */}
        <section className="relative overflow-hidden pt-8 sm:pt-12 pb-12 sm:pb-16 border-b border-line/60">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(45rem_25rem_at_top,#ecfdf5,transparent)] opacity-60" />

          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-4xl min-w-0 text-center">
              {/* Top Announcement Pill */}
              <div className="inline-flex items-center gap-2 rounded-full border border-forest/15 bg-[#fdf2f2] px-3.5 py-1 text-[11.5px] font-semibold text-forest shadow-2xs mb-5 animate-in fade-in slide-in-from-top-3 duration-500">
                <Sparkles size={13} className="text-forest" />
                <span>Plan your day. Follow through. Keep your records together.</span>
              </div>

              {/* Hero Headline */}
              <h1 className="text-[34px] sm:text-[48px] lg:text-[46px] xl:text-[54px] font-extrabold tracking-tight text-ink leading-[1.08]">
                Start your day with your calendar, inbox, and tasks{" "}
                <span className="font-serif text-forest font-normal italic">in one place.</span>
              </h1>

              {/* Subtitle */}
              <p className="mx-auto mt-5 max-w-xl text-[14px] sm:text-[15px] leading-relaxed text-muted">
                See what’s next, follow up on what matters, and make time to focus.
              </p>

              {/* Dual CTAs */}
              <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <Link
                  href="/dashboard"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#18181b] px-6 py-3.5 text-[14px] font-bold text-white hover:bg-black transition shadow-md group"
                >
                  <span>Launch Workspace</span>
                  <ArrowRight
                    size={15}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>
                <a
                  href="#live-preview"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-line bg-[#f3f4f6] px-5 py-3.5 text-[14px] font-semibold text-ink hover:bg-[#f1f3ed] transition shadow-2xs"
                >
                  <Gauge size={15} className="text-[#059669]" />
                  <span>Try the live preview</span>
                </a>
              </div>

              <p className="mt-3 text-xs text-muted">Live preview · No sign-in needed</p>

              {/* Trust Badges */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[10.5px] font-medium text-muted">
                <div className="flex items-center gap-1.5">
                  <Zap size={14} className="text-[#047857]" />
                  <span>Optional Google Sheets trackers</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Keyboard size={14} className="text-[#047857]" />
                  <span>Keyboard shortcuts · 1–6, Q, F, ⌘K</span>
                </div>
              </div>
            </div>

            {/* ─── Hero Interactive Product Mockup ─── */}
            <section
              id="live-preview"
              aria-labelledby="live-preview-title"
              className="min-w-0 scroll-mt-24"
            >
              <div className="mb-4 text-center">
                <h2 id="live-preview-title" className="text-lg font-bold text-ink">
                  Try your next small step
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Check a task, switch tabs or start the timer. Fictional data.
                </p>
              </div>
              <div className="relative rounded-3xl border border-[#d6dbcf] bg-linear-to-b from-[#fbfcf8] to-white p-2.5 sm:p-3 shadow-xl overflow-hidden">
                {/* Top Window Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-[#f87171]" />
                    <span className="h-3 w-3 rounded-full bg-[#fbbf24]" />
                    <span className="h-3 w-3 rounded-full bg-[#34d399]" />
                    <span className="ml-3 text-[11px] font-mono font-medium text-muted">
                      getroutino.vercel.app/dashboard
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#ecfdf5] border border-[#a7f3d0] px-2.5 py-0.5 text-[10px] font-bold text-[#047857]">
                      FICTIONAL PREVIEW
                    </span>
                  </div>
                </div>

                {/* Fictional overview follows the dashboard's navigation, heading and summary cards. */}
                <div
                  key={previewReset}
                  className="flex overflow-hidden rounded-2xl border border-line bg-[#fafbf7] text-left"
                >
                  <aside className="hidden w-[200px] shrink-0 border-r border-line bg-[#fbfcf8] p-4 xl:block">
                    <div className="mb-5 flex items-center gap-2 font-bold text-ink">
                      <img src="/favicon.svg" alt="" className="h-8 w-8 rounded-[13px]" />
                      routino.
                    </div>
                    <p className="mb-3 text-[9px] font-semibold uppercase tracking-widest text-muted">
                      Workspace
                    </p>
                    {["Overview", "Calendar", "Inbox", "Tasks", "Notes", "Trackers"].map(
                      (label, index) => (
                        <button
                          type="button"
                          onClick={() => setPreviewTab(label)}
                          aria-pressed={previewTab === label}
                          key={label}
                          className={`mb-1 w-full rounded-xl px-3 py-2.5 text-left text-[11px] hover:bg-forest/5 focus-visible:outline-forest ${previewTab === label ? "bg-forest/10 font-semibold text-forest" : "text-muted"}`}
                        >
                          <span className="flex items-center gap-3">
                            {(() => {
                              const Icon = [Target, Calendar, Mail, CheckCircle2, FileText, Gauge][
                                index
                              ];
                              return <Icon size={15} />;
                            })()}
                            {label}
                          </span>
                        </button>
                      ),
                    )}
                  </aside>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-4 py-3 text-[10px]">
                      <span className="text-muted">
                        Workspace <span className="mx-2">/</span>
                        <strong className="text-ink">{previewTab}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-muted">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                        Fictional preview
                      </span>
                    </div>
                    <div className="p-3 sm:p-4">
                      <div
                        className="mb-3 flex flex-wrap gap-1 xl:hidden"
                        aria-label="Demo navigation"
                      >
                        {["Overview", "Calendar", "Inbox", "Tasks", "Notes", "Trackers"].map(
                          (tab) => (
                            <button
                              type="button"
                              key={tab}
                              aria-pressed={previewTab === tab}
                              onClick={() => setPreviewTab(tab)}
                              className={`rounded-lg px-2 py-2 text-[11px] ${previewTab === tab ? "bg-forest/10 text-forest" : "text-muted hover:bg-forest/5"}`}
                            >
                              {tab}
                            </button>
                          ),
                        )}
                      </div>
                      {previewTab !== "Overview" && (
                        <div className="mb-4 rounded-xl border border-line bg-white p-4">
                          <h4 className="mb-3 text-sm font-semibold">{previewTab} · Demo</h4>
                          {previewTab === "Calendar" &&
                            ["10:00 · Project planning", "14:00 · Focus session"].map((event) => (
                              <details
                                key={event}
                                className="mb-2 rounded-lg bg-forest/5 p-3 text-xs"
                              >
                                <summary className="cursor-pointer">{event}</summary>
                                <p className="mt-2 text-muted">
                                  30 minutes · Fictional event. No booking is created.
                                </p>
                              </details>
                            ))}
                          {previewTab === "Inbox" &&
                            ["Project update", "Application received", "Weekly planning"].map(
                              (mail) => (
                                <details
                                  key={mail}
                                  onToggle={(event) => {
                                    if (event.currentTarget.open)
                                      setPreviewRead((read) =>
                                        read.includes(mail) ? read : [...read, mail],
                                      );
                                  }}
                                  className="border-t border-line py-3 text-xs"
                                >
                                  <summary className="cursor-pointer">
                                    {mail}
                                    {!previewRead.includes(mail) && " · Unread"}
                                  </summary>
                                  <p className="mt-2 text-muted">
                                    Example message from the demo team. This is fictional mail.
                                  </p>
                                </details>
                              ),
                            )}
                          {previewTab === "Tasks" && (
                            <p className="text-xs text-muted">
                              Try the task checkboxes below. Changes last until you leave or reload
                              this page.
                            </p>
                          )}
                          {previewTab === "Notes" && (
                            <textarea
                              aria-label="Demo note"
                              value={previewNote}
                              onChange={(event) => setPreviewNote(event.target.value)}
                              className="w-full rounded-lg border border-line p-3 text-sm"
                            />
                          )}
                          {previewTab === "Trackers" && (
                            <div className="grid gap-3 sm:grid-cols-2">
                              {[
                                {
                                  title: "Expense & Budget",
                                  value: "₹120 spent",
                                  detail: "Example monthly limit ₹500 · ₹380 remaining",
                                },
                                {
                                  title: "Subscriptions",
                                  value: "₹99 / month",
                                  detail: "Example music subscription · Monthly renewal",
                                },
                                {
                                  title: "Electricity",
                                  value: "0.8 units / day",
                                  detail: "Fictional meter estimate",
                                },
                                {
                                  title: "Career",
                                  value: "1 application",
                                  detail: "Example Company · To apply",
                                },
                              ].map((tracker) => (
                                <details
                                  key={tracker.title}
                                  className="rounded-xl border border-line p-4"
                                >
                                  <summary className="cursor-pointer text-xs font-semibold">
                                    {tracker.title}
                                  </summary>
                                  <strong className="mt-3 block text-lg">{tracker.value}</strong>
                                  <p className="mt-2 text-xs text-muted">{tracker.detail}</p>
                                </details>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {previewTab === "Overview" && (
                        <>
                          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                            <div>
                              <p className="text-[9px] font-medium uppercase tracking-widest text-[#647067]">
                                Your day
                              </p>
                              <h3 className="mt-1 text-[21px] font-semibold tracking-[-.045em] text-ink">
                                Make today count<span className="text-[#9aab82]">.</span>
                              </h3>
                              <p className="mt-1 text-[10px] text-muted">
                                A little clarity goes a long way.
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-expanded={previewBrief}
                              onClick={() => setPreviewBrief(!previewBrief)}
                              className="rounded-xl border border-forest/30 bg-[#fdf2f2] px-3 py-2 text-[10px] font-bold text-forest hover:bg-forest/10"
                            >
                              Morning Brief
                            </button>
                          </div>
                          {previewBrief && (
                            <p role="status" className="mb-4 rounded-xl bg-forest/5 p-3 text-xs">
                              Demo briefing: 2 events, 3 example messages and{" "}
                              {2 - previewChecked.length} tasks left. Choose one small step for
                              today.
                            </p>
                          )}
                          <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
                            <div className="flex flex-col justify-between rounded-2xl bg-forest p-3 text-white shadow-card">
                              <span className="text-[10px] text-white/85">A note for today</span>
                              <p className="my-2.5 text-[14px] font-medium leading-snug">
                                Choose one meaningful step, then begin.
                              </p>
                              <span className="border-t border-white/10 pt-2 text-[9px] text-white/85">
                                Example daily intention
                              </span>
                            </div>
                            {[
                              {
                                title: "On your calendar",
                                value: "2",
                                unit: "events today",
                                detail: "Example planning session",
                              },
                              {
                                title: "Needs a response",
                                value: "3",
                                unit: "unread est.",
                                detail: "Illustrative inbox count",
                              },
                              {
                                title: "A good pace",
                                value: "25",
                                unit: "min focus planned",
                                detail: "Example focus session",
                              },
                            ].map((card) => (
                              <div
                                key={card.title}
                                className="flex flex-col justify-between rounded-2xl border border-line bg-white p-3 shadow-card"
                              >
                                <span className="text-[10px] text-muted">{card.title}</span>
                                <div className="my-2.5 flex flex-wrap items-baseline gap-2">
                                  <strong className="text-[24px] font-semibold tracking-[-.05em]">
                                    {card.value}
                                  </strong>
                                  <span className="text-[10px] text-muted">{card.unit}</span>
                                </div>
                                <span className="border-t border-line pt-2 text-[9px] text-muted">
                                  {card.detail}
                                </span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                      {previewTab === "Overview" && (
                        <>
                          <section className="mt-3 rounded-2xl border border-line bg-white p-3 shadow-card">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 pb-3">
                              <div className="flex items-center gap-3">
                                <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest/10 text-forest">
                                  <Gauge size={18} />
                                </span>
                                <div>
                                  <h4 className="text-[15px] font-bold">Trackers Quick Snapshot</h4>
                                  <p className="text-[11px] text-muted">
                                    Tokens, utility meters, monthly burn and career applications
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setPreviewTab("Trackers")}
                                className="rounded-xl border border-line bg-[#fafbf7] px-3 py-1.5 text-[11px] font-semibold text-forest hover:bg-forest hover:text-white"
                              >
                                Open Trackers Hub →
                              </button>
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-2 xl:grid-cols-4">
                              {[
                                {
                                  title: "Antigravity Tokens",
                                  value: "2 / 0",
                                  detail: "Ready / Cooldown · Example profiles",
                                },
                                {
                                  title: "Electricity Meter",
                                  value: "0.8 u/day",
                                  detail: "Fictional usage estimate",
                                },
                                {
                                  title: "Monthly Burn",
                                  value: "₹120",
                                  detail: "₹380 left of example ₹500 limit",
                                },
                                {
                                  title: "Career Pipelines",
                                  value: "1 application",
                                  detail: "Example Company · To apply",
                                },
                              ].map((card) => (
                                <button
                                  type="button"
                                  key={card.title}
                                  onClick={() => setPreviewTab("Trackers")}
                                  className="rounded-xl border border-line/80 bg-linear-to-b from-[#fbfcf9] to-white p-3 text-left hover:border-forest/30"
                                >
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                    {card.title}
                                  </span>
                                  <strong className="my-2 block text-lg font-bold tracking-tight">
                                    {card.value}
                                  </strong>
                                  <span className="text-[10px] text-muted">{card.detail}</span>
                                </button>
                              ))}
                            </div>
                          </section>
                          <section className="mt-3 rounded-2xl border border-line bg-white p-3 shadow-card">
                            <h4 className="text-[15px] font-semibold">Daily habits</h4>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {["Read for 10 minutes", "Take a walk", "Write a reflection"].map(
                                (habit) => (
                                  <button
                                    type="button"
                                    key={habit}
                                    aria-pressed={previewHabits.includes(habit)}
                                    onClick={() =>
                                      setPreviewHabits((habits) =>
                                        habits.includes(habit)
                                          ? habits.filter((item) => item !== habit)
                                          : [...habits, habit],
                                      )
                                    }
                                    className={`rounded-xl border px-3 py-2 text-[11px] ${previewHabits.includes(habit) ? "border-forest bg-forest/10 text-forest" : "border-line text-muted"}`}
                                  >
                                    {previewHabits.includes(habit) ? "✓ " : ""}
                                    {habit}
                                  </button>
                                ),
                              )}
                            </div>
                          </section>
                        </>
                      )}
                      {previewTab === "Overview" && (
                        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white p-3 text-xs">
                          <span className="font-semibold">
                            Demo focus · {String(Math.floor(previewSeconds / 60)).padStart(2, "0")}:
                            {String(previewSeconds % 60).padStart(2, "0")}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPreviewRunning(!previewRunning)}
                            disabled={previewSeconds === 0}
                            className="rounded-lg bg-forest px-3 py-2 text-white"
                          >
                            {previewRunning ? "Pause" : "Start"} demo timer
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewRunning(false);
                              setPreviewSeconds(1500);
                            }}
                            className="rounded-lg border border-line px-3 py-2"
                          >
                            Reset timer
                          </button>
                        </div>
                      )}
                      {(previewTab === "Overview" || previewTab === "Tasks") && (
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          <div className="rounded-2xl border border-line bg-white p-3 shadow-card">
                            <h4 className="text-[12px] font-semibold text-ink">Your tasks</h4>
                            {["Prepare a project outline", "Review an application"].map((title) => (
                              <label
                                key={title}
                                className="demo-task-label mt-3 flex cursor-pointer items-center gap-2 border-t border-line pt-3 text-[11px] text-muted"
                              >
                                <input
                                  type="checkbox"
                                  aria-label={`Demo task: ${title}`}
                                  checked={previewChecked.includes(title)}
                                  onChange={() =>
                                    setPreviewChecked((checked) =>
                                      checked.includes(title)
                                        ? checked.filter((item) => item !== title)
                                        : [...checked, title],
                                    )
                                  }
                                  className="h-4 w-4 accent-forest"
                                />
                                <span
                                  className={previewChecked.includes(title) ? "line-through" : ""}
                                >
                                  {title}
                                </span>
                              </label>
                            ))}
                          </div>
                          {previewTab === "Overview" && (
                            <div className="rounded-2xl border border-line bg-white p-3 shadow-card">
                              <h4 className="text-[12px] font-semibold text-ink">
                                Today’s schedule
                              </h4>
                              <div className="mt-3 rounded-xl border-l-2 border-forest bg-forest/5 p-3">
                                <p className="text-[11px] font-medium text-ink">Project planning</p>
                                <p className="mt-1 text-[10px] text-muted">
                                  10:00 – 10:30 · Example event
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom Floating Bar */}
                <div className="mt-3 flex flex-col items-center justify-between gap-2 rounded-xl bg-[#f0f2ea] px-4 py-2.5 text-[11.5px] text-muted">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink">Your workspace:</span>
                    <span>
                      Try the navigation, tasks, inbox and timer. Only your selected tab is
                      remembered for this browser session.
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={resetPreview}
                      className="rounded-xl border border-line bg-white px-3 py-2 text-[11px] font-semibold text-ink hover:border-forest/30 hover:text-forest"
                    >
                      Reset demo
                    </button>
                    <Link
                      href="/dashboard"
                      className="font-bold text-forest hover:underline shrink-0"
                    >
                      Explore Dashboard Live →
                    </Link>
                  </div>
                  <span role="status" className="sr-only">
                    {previewResetMessage}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </section>

        {/* ─── Section 2: Core Pillars Bento Grid ─── */}
        <section id="features" className="py-14 sm:py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest">
              Core Foundations
            </span>
            <h2 className="mt-2 text-[28px] sm:text-[36px] font-sans font-extrabold text-ink tracking-tight leading-tight">
              From a morning plan to a{" "}
              <span className="font-serif font-normal italic text-forest">clearer end of day</span>
            </h2>
            <p className="mt-3 text-[15px] text-muted">
              See what needs attention, choose your next action and keep a record of the work you
              finish. Connected services are optional; previews use fictional data.
            </p>
          </div>

          <div className="mt-9 grid grid-cols-1 gap-4 md:grid-cols-12">
            {/* Feature 1: Focus Engine & Audio Synthesizer */}
            <div className="md:col-span-7 rounded-3xl border border-[#27272a] bg-gradient-to-br from-[#18181b] via-[#27272a] to-[#09090b] p-7 shadow-card flex flex-col justify-between hover:shadow-xl transition-shadow">
              <div>
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-white/10 text-[#fecaca] mb-4">
                  <Headphones size={20} />
                </div>
                <h3 className="text-[19px] font-bold text-white">
                  Deep Work Focus Suite & Ambient Audio
                </h3>
                <p className="mt-2 text-[13.5px] text-[#cbd5e1] leading-relaxed">
                  Link a task to a preset or custom timer with browser-generated ambient audio.
                  Preview a gap in your loaded calendars, then approve a Google focus session after
                  connected calendars are rechecked.
                </p>
                <ul className="mt-4 space-y-2 text-[12.5px] text-[#e2e8f0]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="shrink-0 text-[#fecaca]" />
                    <span>Synthesized Brownian & White noise generators</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="shrink-0 text-[#fecaca]" />
                    <span>Completed focus history and recorded minutes linked to your tasks</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="shrink-0 text-[#fecaca]" />
                    <span>
                      Press <strong>F</strong> outside text fields to open the timer
                    </span>
                  </li>
                </ul>
              </div>
              <div className="mt-6 pt-4 border-t border-line/70">
                <a
                  href="#demo-audio"
                  className="text-[12px] font-bold text-[#fecaca] hover:text-white hover:underline"
                >
                  Try ambient sound demo below ↓
                </a>
              </div>
            </div>

            {/* Feature 2: Unified Calendar & Time Audit */}
            <div className="md:col-span-5 group rounded-3xl border border-line bg-white p-6 sm:p-7 shadow-card flex flex-col justify-between hover:border-forest/25 hover:shadow-lg transition-shadow">
              <div>
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#eff6ff] text-[#1d4ed8] mb-4">
                  <Calendar size={20} />
                </div>
                <h3 className="text-[19px] font-bold text-ink">
                  Unified Day Planner & Smart Time Audit
                </h3>
                <p className="mt-2 text-[13.5px] text-muted leading-relaxed">
                  Bring Google Calendar and Microsoft Outlook schedules into one view, find focus
                  time, and review overlaps. Reschedule or delete Google focus sessions with guarded
                  Undo, or create a meeting note with action items you can turn into tasks.
                </p>
                <ul className="mt-4 space-y-2 text-[12.5px] text-[#3f4a41]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-forest" />
                    <span>
                      Google focus-event creation and updates; read-only Outlook calendars
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-forest" />
                    <span>Up-Next meeting countdown banner with 1-click video join</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-forest" />
                    <span>
                      Daily Desk Sheet view (Cmd + P) for distraction-free physical printing
                    </span>
                  </li>
                </ul>
              </div>
              <div className="mt-6 pt-4 border-t border-line/70">
                <Link
                  href="/dashboard"
                  className="text-[12px] font-bold text-forest hover:underline"
                >
                  View Calendar Engine in Workspace →
                </Link>
              </div>
            </div>

            {/* Feature 3: Zero-Knowledge Encrypted Notes */}
            <div className="md:col-span-7 group rounded-3xl border border-[#991b1b] bg-[#991b1b] bg-gradient-to-br from-[#b91c1c] to-[#690e13] p-6 sm:p-7 shadow-card flex flex-col justify-between hover:shadow-lg transition-shadow">
              <div>
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-white/10 text-white mb-4">
                  <Lock size={20} />
                </div>
                <h3 className="text-[19px] font-bold text-white">
                  Notes with an optional private vault
                </h3>
                <p className="mt-2 text-[13.5px] text-white/80 leading-relaxed">
                  Write editable notes and checklists, or enable browser-side encryption for private
                  entries. Encrypted notes use PBKDF2 key derivation and AES-256-GCM before they are
                  saved.
                </p>
                <ul className="mt-4 space-y-2 text-[12.5px] text-white/85">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-white/80" />
                    <span>
                      Encryption is optional per note; locked note content stays out of search
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-white/80" />
                    <span>
                      Rich Markdown preview, image attachments, and drag-and-drop reordering
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-white/80" />
                    <span>
                      Universal Quick Capture modal (press <strong>Q</strong>) for immediate
                      thoughts
                    </span>
                  </li>
                </ul>
              </div>
              <div className="mt-6 pt-4 border-t border-white/20">
                <a href="#security" className="text-[12px] font-bold text-white hover:underline">
                  Read cryptographic architecture ↓
                </a>
              </div>
            </div>

            {/* Feature 4: Multi-Stream Trackers Hub */}
            <div className="md:col-span-5 group rounded-3xl border border-line bg-white p-6 sm:p-7 shadow-card flex flex-col justify-between hover:border-forest/25 hover:shadow-lg transition-shadow">
              <div>
                <div className="grid h-10 w-10 place-items-center rounded-lg bg-[#ecfdf5] text-[#047857] mb-4">
                  <Gauge size={20} />
                </div>
                <h3 className="text-[19px] font-bold text-ink">Multi-Stream Trackers Hub</h3>
                <p className="mt-2 text-[13.5px] text-muted leading-relaxed">
                  Track subscriptions, Airtel recharges, utilities, cinema visits, budgets, token
                  cooldowns and career applications. Separate actual payments from projections, keep
                  currencies and token sources separate, and avoid counting bundled benefits twice.
                </p>
                <ul className="mt-4 space-y-2 text-[12.5px] text-[#3f4a41]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-forest" />
                    <span>
                      Subscription categories, price changes, and an upcoming-payment timeline
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-forest" />
                    <span>
                      Renewal decisions, cancellation records and configurable review reminders
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-forest" />
                    <span>
                      Recorded usage and status history alongside preserved payment records
                    </span>
                  </li>
                </ul>
              </div>
              <div className="mt-6 pt-4 border-t border-line/70">
                <a href="#trackers" className="text-[12px] font-bold text-forest hover:underline">
                  Explore the Trackers Hub ↓
                </a>
              </div>
            </div>
            {[
              {
                icon: Sparkles,
                title: "A clearer morning",
                text: "Review loaded Gmail, spot possible opportunities and save a role only after confirmation.",
                href: "/dashboard",
                action: "Explore morning tools",
              },
              {
                icon: CheckCircle2,
                title: "Tasks that follow your rhythm",
                text: "Plan dates, organise checklists and review repeating tasks while preserving completed history.",
                href: "/dashboard?tab=tasks",
                action: "Explore tasks",
              },
              {
                icon: ShieldCheck,
                title: "Your workspace, safely kept",
                text: "Review sync activity, export backups and preview restore changes before applying them.",
                href: "#security",
                action: "Explore privacy & recovery",
              },
            ].map(({ icon: Icon, title, text, href, action }) => (
              <article
                key={title}
                className="group flex flex-col rounded-3xl border border-line bg-white p-6 shadow-card transition-colors hover:border-forest/25 md:col-span-4"
              >
                <span className="mb-4 grid h-9 w-9 place-items-center rounded-full border border-forest/10 bg-forest/5 text-forest">
                  <Icon size={17} />
                </span>
                <h3 className="text-[15px] font-bold text-ink transition-colors group-hover:text-forest">
                  {title}
                </h3>
                <p className="mt-2 flex-1 text-[12px] leading-relaxed text-muted">{text}</p>
                <Link
                  href={href}
                  className="mt-5 border-t border-line pt-3 text-[11px] font-bold text-ink hover:text-forest"
                >
                  {action} <span className="text-forest">→</span>
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section
          className="max-w-7xl mx-auto px-4 pb-16 sm:px-6 lg:px-8"
          aria-labelledby="workspace-updates-title"
        >
          <div className="mx-auto mb-8 max-w-2xl text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest">
              A daily rhythm
            </p>
            <h2
              id="workspace-updates-title"
              className="mt-2 text-[28px] font-extrabold tracking-tight text-ink sm:text-[36px]"
            >
              A workspace for{" "}
              <span className="font-serif font-normal italic text-forest">the whole day</span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Choose a part of your day to explore how the tools work together.
            </p>
          </div>
          <div className="grid items-stretch gap-5 lg:grid-cols-[0.85fr_1.15fr]">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label="Explore your day">
              {dayStages.map((stage, index) => {
                const Icon = [Sparkles, Target, Wallet, ShieldCheck][index];
                return (
                  <button
                    type="button"
                    key={stage.title}
                    aria-pressed={dayStage === index}
                    aria-controls="day-flow-panel"
                    onClick={() => setDayStage(index)}
                    className={`group rounded-3xl border p-5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest sm:p-6 ${dayStage === index ? "border-forest/40 bg-[#fdf2f2] shadow-card" : "border-line bg-white hover:border-forest/25 hover:bg-[#fffafa]"}`}
                  >
                    <span className="mb-4 grid h-10 w-10 place-items-center rounded-xl border border-forest/10 bg-white text-forest">
                      <Icon size={19} />
                    </span>
                    <span
                      className={`block text-[15px] font-bold ${dayStage === index ? "text-forest" : "text-ink group-hover:text-forest"}`}
                    >
                      {stage.title}
                    </span>
                    <span className="mt-2 block text-[12px] leading-relaxed text-muted">
                      {stage.description}
                    </span>
                    <span className="mt-5 block text-[11px] font-semibold text-forest">
                      {dayStage === index ? "Exploring this stage" : "Explore stage →"}
                    </span>
                  </button>
                );
              })}
            </div>
            <section
              id="day-flow-panel"
              aria-labelledby="day-flow-title"
              className="rounded-3xl border border-line bg-[#f4f5f7] p-4 sm:p-6"
            >
              <div className="mb-5 flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-white">
                  <Layers size={17} />
                </span>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-forest">
                    Connected workflow
                  </p>
                  <h3 id="day-flow-title" className="mt-1 text-[16px] font-bold text-ink">
                    {dayStages[dayStage].title}
                  </h3>
                </div>
              </div>
              <div className="space-y-3">
                {dayStages[dayStage].features.map((featureIndex, index) => {
                  const feature = wholeDayFeatures[featureIndex];
                  return (
                    <article
                      key={feature.title}
                      className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5"
                    >
                      <div className="flex items-start gap-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-forest/10 bg-forest/5 text-[11px] font-bold text-forest">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div>
                          <h4 className="text-[13px] font-bold text-ink">{feature.title}</h4>
                          <p className="mt-2 text-[12px] leading-relaxed text-muted">
                            {feature.text}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <span className="text-[10px] text-muted">
                  Explore features · No account data loaded
                </span>
                <Link
                  href="/dashboard"
                  className="text-[11px] font-bold text-forest hover:underline"
                >
                  Open workspace →
                </Link>
              </div>
            </section>
          </div>
        </section>

        {/* ─── Section 3: Interactive Live Demos (Sound & EB Calculator) ─── */}
        <section
          className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8"
          aria-labelledby="landing-release-title"
        >
          <div className="flex flex-col gap-6 rounded-3xl border border-line bg-[#f8eded] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="max-w-xl">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-forest">
                Release {currentRelease.version} · {currentRelease.date}
              </p>
              <h2
                id="landing-release-title"
                className="mt-2 text-2xl font-bold tracking-tight text-ink"
              >
                A little better,{" "}
                <span className="font-serif font-normal italic text-forest">every day.</span>
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Explore the latest improvements and follow Routino’s journey from the first
                dashboard to today. Search the product timeline for the features you care about.
              </p>
            </div>
            <div className="shrink-0">
              <WhatsNew />
            </div>
          </div>
        </section>

        <section id="demo-audio" className="py-16 sm:py-20 bg-[#f4f6f0] border-y border-line">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto mb-12">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest">
                Try It Live
              </span>
              <h2 className="mt-2 text-[26px] sm:text-[34px] font-sans font-extrabold text-ink tracking-tight leading-tight">
                Interactive tools —{" "}
                <span className="font-serif font-normal italic text-forest">
                  right in your browser
                </span>
              </h2>
              <p className="mt-2 text-[14px] text-muted">
                Try focus sounds generated with the Web Audio API and estimate shared electricity
                costs without signing in.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Interactive Demo 1: Ambient Sound Generator */}
              <div className="rounded-3xl border border-line bg-white p-6 sm:p-8 shadow-card flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Headphones size={18} className="text-forest" />
                      <h3 className="text-[17px] font-bold text-ink">
                        Live Ambient Sound Synthesizer
                      </h3>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${activeSound !== "off" ? "bg-[#ecfdf5] text-[#047857] animate-pulse" : "bg-[#f1f3ed] text-muted"}`}
                    >
                      {activeSound !== "off"
                        ? `Playing: ${activeSound.toUpperCase()}`
                        : "Synthesizer Idle"}
                    </span>
                  </div>
                  <p className="mt-2 text-[12.5px] text-muted">
                    Click any soundscape below to synthesize real-time ambient noise using your
                    browser&apos;s Web Audio API. Zero streaming bandwidth required.
                  </p>

                  {/* Sound Selector Buttons */}
                  <div className="mt-5 grid grid-cols-3 gap-2.5">
                    {[
                      { id: "rain", label: "Gentle Rain" },
                      { id: "waves", label: "Ocean Waves" },
                      { id: "brown", label: "Brown Noise" },
                      { id: "forest", label: "Wind & Leaves" },
                      { id: "cafe", label: "Café Hum" },
                      { id: "off", label: "Stop All" },
                    ].map((s) => (
                      <button
                        key={s.id}
                        onClick={() => handleToggleSound(s.id as AmbientSoundType)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 px-3 text-[12px] font-bold transition cursor-pointer ${
                          activeSound === s.id
                            ? "bg-forest text-white border-forest shadow-xs"
                            : "border-line bg-white text-ink hover:bg-[#f1f3ed]"
                        }`}
                      >
                        {activeSound === s.id && s.id !== "off" ? (
                          <Pause size={12} />
                        ) : (
                          <Play size={12} />
                        )}
                        <span>{s.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* Volume Slider */}
                  <div className="mt-6 rounded-2xl bg-[#fafbf7] border border-line p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-muted mb-2">
                      <span className="flex items-center gap-1.5">
                        <Volume2 size={13} className="text-forest" /> Volume Level
                      </span>
                      <span>{soundVolume}%</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Ambient sound volume"
                      min="5"
                      max="100"
                      value={soundVolume}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      className="w-full h-1.5 bg-[#e2e6dc] rounded-lg appearance-none cursor-pointer accent-forest"
                    />
                  </div>
                </div>

                <p className="mt-4 text-[10.5px] text-muted">
                  Tip: In Routino workspace, pressing <strong>F</strong> launches the focus timer
                  with your last chosen audio preset.
                </p>
              </div>

              {/* Interactive Demo 2: EB Meter & Roommate Bill Estimator */}
              <div className="rounded-3xl border border-line bg-white p-6 sm:p-8 shadow-card flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Zap size={18} className="text-[#b45309]" />
                      <h3 className="text-[17px] font-bold text-ink">
                        Interactive PG Electricity Estimator
                      </h3>
                    </div>
                    <span className="rounded-full bg-[#fffbeb] border border-[#fde68a] px-2.5 py-0.5 text-[10px] font-bold text-[#b45309]">
                      Flat-rate estimate
                    </span>
                  </div>
                  <p className="mt-2 text-[12.5px] text-muted">
                    Try your readings, elapsed days, rate and sharing count. The 30-day forecast
                    uses average daily consumption and an equal split; fixed charges, taxes and slab
                    tariffs are not included. Example values are prefilled and aren’t saved.
                  </p>

                  {/* Meter Reading Input */}
                  <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="demo-meter-reading"
                        className="text-[11px] font-bold text-muted uppercase tracking-wider block mb-1"
                      >
                        Current Meter Reading
                      </label>
                      <input
                        type="number"
                        id="demo-meter-reading"
                        min="0"
                        step="0.01"
                        aria-invalid={!ebEstimate}
                        aria-describedby={!ebEstimate ? "demo-meter-error" : undefined}
                        value={ebInputReading}
                        onChange={(e) => setEbInputReading(e.target.value)}
                        className="w-full h-10 rounded-xl border border-line px-3 text-[14px] font-bold text-ink focus:border-forest focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="demo-roommates"
                        className="text-[11px] font-bold text-muted uppercase tracking-wider block mb-1"
                      >
                        Roommates Sharing
                      </label>
                      <select
                        id="demo-roommates"
                        value={ebRoommateSplit}
                        onChange={(e) => setEbRoommateSplit(Number(e.target.value))}
                        className="w-full h-10 rounded-xl border border-line px-3 text-[13px] font-semibold text-ink focus:border-forest focus:outline-none"
                      >
                        <option value={1}>1 Person (Solo)</option>
                        <option value={2}>2 People (50/50 Split)</option>
                        <option value={3}>3 People (3-Way Split)</option>
                        <option value={4}>4 People</option>
                      </select>
                    </div>
                    {[
                      {
                        id: "demo-previous-reading",
                        label: "Previous reading",
                        value: ebPreviousReading,
                        setValue: setEbPreviousReading,
                        min: "0",
                        step: "0.01",
                      },
                      {
                        id: "demo-elapsed-days",
                        label: "Elapsed days",
                        value: ebElapsedDays,
                        setValue: setEbElapsedDays,
                        min: "0.01",
                        step: "any",
                      },
                      {
                        id: "demo-unit-rate",
                        label: "Rate (₹ per unit)",
                        value: ebUnitRate,
                        setValue: setEbUnitRate,
                        min: "0",
                        step: "0.01",
                      },
                    ].map((field) => (
                      <div key={field.id}>
                        <label
                          htmlFor={field.id}
                          className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted"
                        >
                          {field.label}
                        </label>
                        <input
                          id={field.id}
                          type="number"
                          min={field.min}
                          step={field.step}
                          value={field.value}
                          onChange={(event) => field.setValue(event.target.value)}
                          aria-describedby={!ebEstimate ? "demo-meter-error" : undefined}
                          className="h-10 w-full rounded-xl border border-line px-3 text-[14px] font-bold text-ink focus:border-forest focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Real-time Calculation Result Card */}
                  {!ebEstimate && (
                    <p id="demo-meter-error" role="alert" className="mt-3 text-xs text-red-700">
                      Enter all values: current reading must be at least the previous reading,
                      elapsed days must be greater than zero, and readings and rate cannot be
                      negative.
                    </p>
                  )}
                  <div
                    aria-live="polite"
                    aria-atomic="true"
                    className="mt-4 rounded-2xl bg-[#fafbf7] border border-line p-4"
                  >
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div>
                        <span className="text-[10px] font-bold text-muted uppercase">
                          Burn Rate
                        </span>
                        <p className="text-[16px] font-extrabold text-ink mt-0.5">
                          {ebEstimate
                            ? `~${ebEstimate.dailyUnits.toLocaleString("en-IN", { maximumFractionDigits: 3 })} u/d`
                            : "—"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-muted uppercase">
                          30-Day Forecast
                        </span>
                        <p className="text-[16px] font-extrabold text-ink mt-0.5">
                          {ebEstimate ? formatDemoCost(ebEstimate.forecastCost) : "—"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-forest uppercase">
                          Your Share
                        </span>
                        <p className="text-[16px] font-extrabold text-forest mt-0.5">
                          {ebEstimate ? formatDemoCost(ebEstimate.share) : "—"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#f0f2eb] flex items-center justify-between text-[11px] text-muted">
                  <span>Available in Trackers → PG Electricity (EB)</span>
                  <Link href="/dashboard" className="font-bold text-forest hover:underline">
                    Open in Workspace →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── Section 4: "How It Works" in 3 Steps ─── */}
        <section
          id="how-it-works"
          className="py-14 sm:py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
        >
          <div className="text-center max-w-3xl mx-auto">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest">
              Workflow
            </span>
            <h2 className="mt-2 text-[28px] sm:text-[36px] font-sans font-extrabold text-ink tracking-tight leading-tight">
              From scattered tabs to a clearer day —{" "}
              <span className="font-serif font-normal italic text-forest">in 3 steps</span>
            </h2>
            <p className="mt-3 text-[15px] text-muted">
              Three simple steps to establish your distraction-free daily workspace.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Step 1 */}
            <div className="group rounded-3xl border border-line bg-white p-6 sm:p-7 shadow-card relative transition-colors hover:border-forest/30">
              <span
                aria-hidden="true"
                className="text-[36px] font-black text-forest/70 absolute top-5 right-6"
              >
                01
              </span>
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-forest/10 text-forest mb-4">
                <Globe size={18} />
              </div>
              <h3 className="text-[17px] font-bold text-ink transition-colors group-hover:text-forest">
                Connect or Run Offline
              </h3>
              <p className="mt-2 text-[13px] text-muted leading-relaxed">
                Explore fictional preview records without connecting an account. Sign in for cloud
                sync and calendar integrations. Offline launch requires an earlier online visit and
                a successfully cached production app shell.
              </p>
            </div>

            {/* Step 2 */}
            <div className="group rounded-3xl border border-line bg-white p-6 sm:p-7 shadow-card relative transition-colors hover:border-forest/30">
              <span
                aria-hidden="true"
                className="text-[36px] font-black text-forest/70 absolute top-5 right-6"
              >
                02
              </span>
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-forest/10 text-forest mb-4">
                <Target size={18} />
              </div>
              <h3 className="text-[17px] font-bold text-ink transition-colors group-hover:text-forest">
                Establish Daily Rhythm
              </h3>
              <p className="mt-2 text-[13px] text-muted leading-relaxed">
                Set today&apos;s priority tasks, review up-next meetings, activate your micro-habits
                streak (H), and trigger synthesized focus timer blocks (F).
              </p>
            </div>

            {/* Step 3 */}
            <div className="group rounded-3xl border border-line bg-white p-6 sm:p-7 shadow-card relative transition-colors hover:border-forest/30">
              <span
                aria-hidden="true"
                className="text-[36px] font-black text-forest/70 absolute top-5 right-6"
              >
                03
              </span>
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-forest/10 text-forest mb-4">
                <Layers size={18} />
              </div>
              <h3 className="text-[17px] font-bold text-ink transition-colors group-hover:text-forest">
                Track Lifetime Operations
              </h3>
              <p className="mt-2 text-[13px] text-muted leading-relaxed">
                Review separate Antigravity and Codex token sources, electricity consumption, cinema
                and journal spending, subscription renewals, and career pipelines.
              </p>
            </div>
          </div>
        </section>

        {/* ─── Section 5: Trackers Hub Deep Dive ─── */}
        <section id="trackers" className="py-16 sm:py-24 bg-[#fafbf7] border-y border-line">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto mb-12">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest">
                Command Center
              </span>
              <h2 className="mt-2 text-[28px] sm:text-[36px] font-sans font-extrabold text-ink tracking-tight leading-tight">
                Your personal records —{" "}
                <span className="font-serif font-normal italic text-forest">together</span>
              </h2>
              <p className="mt-3 text-[15px] text-muted">
                Account-saved subscriptions and recharges alongside optional Google Sheets trackers
                and clearly labelled preview records.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Tracker 1 */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-2xs hover:border-forest/40 transition">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <Key size={16} className="text-[#059669]" />
                  <h4 className="text-[15px] font-bold text-ink">Antigravity Token Management</h4>
                </div>
                <p className="text-[12.5px] text-muted leading-relaxed">
                  Review configured account-token profiles with readiness countdowns, filters, and a
                  &ldquo;Copy Next Ready&rdquo; button with clipboard feedback.
                </p>
                <div className="mt-3 text-[11px] font-bold text-forest">
                  Shortcut: 6 → Tokens Tab
                </div>
              </div>

              {/* Tracker 2 */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-2xs hover:border-forest/40 transition">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <Key size={16} className="text-[#2563eb]" />
                  <h4 className="text-[15px] font-bold text-ink">Codex Token Expiry</h4>
                </div>
                <p className="text-[12.5px] text-muted leading-relaxed">
                  Read the separate Codex Token Expiry sheet with its own availability, cooldown,
                  profile filters and copy-ready actions. Routino does not edit the sheet.
                </p>
                <div className="mt-3 text-[11px] font-bold text-forest">
                  Shortcut: 6 → Codex Tokens Tab
                </div>
              </div>

              {/* Tracker 3 */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-2xs hover:border-forest/40 transition">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <Zap size={16} className="text-[#b45309]" />
                  <h4 className="text-[15px] font-bold text-ink">PG Electricity (EB) Meter</h4>
                </div>
                <p className="text-[12.5px] text-muted leading-relaxed">
                  Log sub-meter readings, calculate daily consumption from recorded data, and review
                  shared-cost estimates and month-end settlement forecasts.
                </p>
                <div className="mt-3 text-[11px] font-bold text-forest">Shortcut: 6 → EB Tab</div>
              </div>

              {/* Tracker 4 */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-2xs hover:border-forest/40 transition">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <Wallet size={16} className="text-[#059669]" />
                  <h4 className="text-[15px] font-bold text-ink">Expense & Budget Journals</h4>
                </div>
                <p className="text-[12.5px] text-muted leading-relaxed">
                  Discover new year-labelled spreadsheet journals, compare Summary-based monthly
                  totals, review separate manual expenses and export filtered rows safely to CSV.
                  Source spreadsheet history is preserved.
                </p>
                <div className="mt-3 text-[11px] font-bold text-forest">
                  Shortcut: 6 → Expenses Tab
                </div>
              </div>

              {/* Tracker 5 */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-2xs hover:border-forest/40 transition">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <Briefcase size={16} className="text-[#1d4ed8]" />
                  <h4 className="text-[15px] font-bold text-ink">Placement & Career Hub</h4>
                </div>
                <p className="text-[12.5px] text-muted leading-relaxed">
                  Review spreadsheet-backed application records in Trackers. Separately, Morning
                  Brief saves reviewed Gmail or manually entered Outlook roles as tasks with
                  application stages, source links and follow-up dates.
                </p>
                <div className="mt-3 text-[11px] font-bold text-forest">
                  Shortcut: 6 → Placements Tab
                </div>
              </div>

              {/* Tracker 6 */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-2xs hover:border-forest/40 transition">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <Award size={16} className="text-[#7c3aed]" />
                  <h4 className="text-[15px] font-bold text-ink">Education & Investment Ledger</h4>
                </div>
                <p className="text-[12.5px] text-muted leading-relaxed">
                  Organizes education costs, yearly fee details, scholarships, and funding
                  contributions.
                </p>
                <div className="mt-3 text-[11px] font-bold text-forest">
                  Shortcut: 6 → Investments Tab
                </div>
              </div>

              {/* Tracker 7 */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-2xs hover:border-forest/40 transition">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <Laptop size={16} className="text-ink" />
                  <h4 className="text-[15px] font-bold text-ink">Gadgets & Assets Registry</h4>
                </div>
                <p className="text-[12.5px] text-muted leading-relaxed">
                  Search purchase records and review saved warranty dates, private receipts, service
                  history, claims and maintenance schedules. Planning estimates stay separate from
                  recorded purchase prices.
                </p>
                <div className="mt-3 text-[11px] font-bold text-forest">
                  Shortcut: 6 → Purchases Tab
                </div>
              </div>

              {/* Tracker 8 */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-2xs hover:border-forest/40 transition">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <Film size={16} className="text-[#b91c1c]" />
                  <h4 className="text-[15px] font-bold text-ink">Cinema Visits & Spending</h4>
                </div>
                <p className="text-[12.5px] text-muted leading-relaxed">
                  Review cinema expenses against same-day calendar events titled cinema, theatre or
                  theater. Movie-only and OTT events are excluded; repeated titles and multiple
                  visits on one date stay separate. Routino does not edit the source journal or
                  calendar.
                </p>
                <div className="mt-3 text-[11px] font-bold text-forest">
                  Shortcut: 6 → Cinema Tab
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── Section 6: Security & Open Source Guarantee ─── */}
        <section id="security" className="py-14 sm:py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-line bg-gradient-to-br from-[#182a20] to-[#122119] p-8 sm:p-12 text-white shadow-xl relative overflow-hidden">
            <div className="max-w-2xl relative z-10">
              <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#a7f3d0]">
                Privacy, with clear boundaries
              </span>
              <h2 className="mt-4 text-[28px] sm:text-[36px] font-extrabold tracking-tight">
                Choose browser-side encryption for private notes.
              </h2>
              <p className="mt-3 text-[14.5px] text-[#cbd5e1] leading-relaxed">
                Encrypted note keys are derived within your browser using Web Crypto. Unencrypted
                notes and other workspace records use ordinary authenticated database storage. Voice
                capture is handled by your browser and may use its speech service.
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-[12.5px]">
                <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                  <strong className="text-white block">PBKDF2 Key Derivation</strong>
                  <span className="text-[#94a3b8] text-[11.5px]">
                    100,000 rounds of SHA-256 with cryptographic salt
                  </span>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                  <strong className="text-white block">AES-256-GCM Encryption</strong>
                  <span className="text-[#94a3b8] text-[11.5px]">
                    Authenticated ciphertext with unique 96-bit IVs
                  </span>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                  <strong className="text-white block">No External Sound Tracking</strong>
                  <span className="text-[#94a3b8] text-[11.5px]">
                    Pure Web Audio API math, zero audio requests
                  </span>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                  <strong className="text-white block">100% Open Source (MIT)</strong>
                  <span className="text-[#94a3b8] text-[11.5px]">
                    Inspect every single line of code on GitHub
                  </span>
                </div>
              </div>

              <div className="mt-8 flex items-center gap-3">
                <a
                  href="https://github.com/Itssanthoshhere/Routino-Daily-Dashboard"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-[12.5px] font-bold text-ink hover:bg-[#f1f3ed] transition"
                >
                  <Github size={14} />
                  <span>Audit on GitHub</span>
                </a>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-[12.5px] font-bold text-white hover:bg-white/20 transition"
                >
                  <span>Launch Workspace</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ─── Section 7: FAQ Accordion ─── */}
        <section id="faq" className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest">
              Common Questions
            </span>
            <h2 className="mt-2 text-[28px] sm:text-[34px] font-sans font-extrabold text-ink tracking-tight leading-tight">
              Frequently asked{" "}
              <span className="font-serif font-normal italic text-forest">questions</span>
            </h2>
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[1fr_0.38fr]">
            <div className="overflow-hidden rounded-3xl border border-line bg-white p-2 shadow-card sm:p-3">
              <h3 className="px-4 pb-3 pt-3 text-sm font-bold">Common questions</h3>
              {[
                {
                  q: "Can I use Routino without signing into Google or Microsoft?",
                  a: "Yes. Preview mode provides fictional examples and local focus, note, and habit tools. Cross-device sync requires a signed-in account and configured storage. Offline launch requires the production shell to have been cached during an earlier online visit.",
                },
                {
                  q: "How does the Live Google Sheets synchronization work?",
                  a: "The optional tracker adapter reads an environment-configured, link-readable Google Sheet through GViz. It is not a private OAuth Sheets connection: anyone with the sheet URL may be able to read it. Use the account database for private subscription and recharge records.",
                },
                {
                  q: "Can anyone read my encrypted notes?",
                  a: "Notes you explicitly encrypt are protected in your browser using a key derived from your passphrase; the passphrase is not sent to the server. Ordinary notes are saved without this extra encryption. Choose a strong passphrase and keep it safe: encrypted content needs it to unlock.",
                },
                {
                  q: "Will Routino apply for jobs or cancel subscriptions for me?",
                  a: "No. Opportunity stages, renewal decisions and cancellation records help you plan and follow up. You confirm task saves yourself and complete applications or billing changes with the original service. College Outlook, WhatsApp and Instagram shortcuts do not connect those accounts.",
                },
                {
                  q: "What do sync and backups actually protect?",
                  a: "Sync saves supported workspace records across signed-in devices. Backups retain recoverable copies when storage is configured. Preview changes before restoring; document files need their own verified copies. Neither task sync nor a workspace restore rolls back external calendar events or provider billing.",
                },
                {
                  q: "Are the ambient sounds streaming from an external music server?",
                  a: "Not at all. Routino uses the browser's built-in Web Audio API to procedurally generate white and brown noise filters that simulate rain, waves, and ambient frequency bands in real-time with zero bandwidth overhead.",
                },
                {
                  q: "Is Routino completely free and open-source?",
                  a: "The code is free under the MIT License and available on GitHub. Run it locally or self-host it with your own service configuration. Hosting, databases, file storage and connected providers have their own limits and may charge for usage.",
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="border-t border-line/70 px-4 py-4 transition first:border-t-0"
                >
                  <button
                    aria-expanded={openFaq === idx}
                    aria-controls={`faq-answer-${idx}`}
                    id={`faq-question-${idx}`}
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="w-full flex items-center justify-between text-left gap-4 rounded-lg text-[13px] font-semibold text-ink hover:text-forest focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <span aria-hidden="true" className="shrink-0 text-lg font-normal text-forest">
                      {openFaq === idx ? "−" : "+"}
                    </span>
                  </button>
                  {openFaq === idx && (
                    <p
                      id={`faq-answer-${idx}`}
                      role="region"
                      aria-labelledby={`faq-question-${idx}`}
                      className="mt-3 text-[12px] text-muted leading-relaxed border-t border-line/60 pt-3 animate-in fade-in duration-150"
                    >
                      {item.a}
                    </p>
                  )}
                </div>
              ))}
            </div>
            <aside className="space-y-4">
              <div className="rounded-3xl border border-line bg-white p-5 shadow-card">
                <h3 className="text-[13px] font-bold text-ink">Find an answer</h3>
                <p className="mt-2 text-[11px] leading-relaxed text-muted">
                  Choose a topic to open its answer.
                </p>
                <div className="mt-4 space-y-2">
                  {[
                    { label: "Using the preview", index: 0 },
                    { label: "Google Sheets & privacy", index: 1 },
                    { label: "Encrypted notes", index: 2 },
                    { label: "Applications & renewals", index: 3 },
                    { label: "Sync & recovery", index: 4 },
                    { label: "Browser-generated audio", index: 5 },
                    { label: "Open source & hosting", index: 6 },
                  ].map((topic) => (
                    <button
                      type="button"
                      key={topic.index}
                      aria-pressed={openFaq === topic.index}
                      onClick={() => {
                        setOpenFaq(topic.index);
                        document
                          .getElementById(`faq-question-${topic.index}`)
                          ?.focus({ preventScroll: true });
                        document
                          .getElementById(`faq-question-${topic.index}`)
                          ?.scrollIntoView({ behavior: "instant", block: "nearest" });
                      }}
                      className={`block w-full rounded-xl border px-3 py-2.5 text-left text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest ${openFaq === topic.index ? "border-forest/40 bg-forest/10 font-semibold text-forest" : "border-forest/10 bg-[#fff8f8] text-forest hover:border-forest/30 hover:bg-forest/5"}`}
                    >
                      {topic.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded-3xl border border-line bg-white p-5 shadow-card">
                <h3 className="mb-4 text-[13px] font-bold text-ink">Explore more</h3>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: "Core features", href: "#features" },
                    { label: "Trackers Hub", href: "#trackers" },
                    { label: "Sound demo", href: "#demo-audio" },
                    { label: "Privacy & security", href: "#security" },
                    { label: "Open workspace", href: "/dashboard" },
                  ].map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="rounded-full border border-line px-3 py-2 text-[11px] font-medium text-ink transition-colors hover:border-forest/30 hover:bg-forest/5 hover:text-forest"
                    >
                      {link.label} ↗
                    </Link>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* ─── Section 8: Final Call to Action ─── */}
        <section className="py-16 sm:py-20 bg-linear-to-b from-[#fcfcf9] to-[#f4f6f0] border-t border-line">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-[30px] sm:text-[40px] font-sans font-extrabold text-ink tracking-tight leading-tight">
              Ready for a{" "}
              <span className="font-serif font-normal italic text-forest">clearer day?</span>
            </h2>
            <p className="mt-3 max-w-xl mx-auto text-[15px] text-muted">
              Start with fictional previews, then connect the services you need for calendar
              planning, task focus, notes and personal tracking.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/dashboard"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-7 py-3.5 text-[14px] font-bold text-white hover:bg-[#1a3424] transition shadow-md group"
              >
                <span>Launch Routino Dashboard</span>
                <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
              </Link>
              <a
                href="https://github.com/Itssanthoshhere/Routino-Daily-Dashboard"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-6 py-3.5 text-[14px] font-semibold text-ink hover:bg-[#f1f3ed] transition shadow-2xs"
              >
                <Github size={15} />
                <span>Star on GitHub</span>
              </a>
            </div>
          </div>
        </section>

        {/* ─── Footer ─── */}
      </main>
      <footer className="border-t border-line bg-white py-12 text-[12.5px] text-muted">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/favicon.svg" alt="Routino" className="h-6 w-6 rounded-lg" />
            <span className="font-bold text-ink">Routino Daily Dashboard</span>
            <span className="text-[#a2aaa2]">·</span>
            <span>MIT License</span>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex max-w-full flex-wrap items-center justify-center gap-x-6 gap-y-3 font-semibold"
          >
            <Link href="/dashboard" className="hover:text-forest transition">
              Dashboard
            </Link>
            <a href="#features" className="hover:text-forest transition">
              Features
            </a>
            <a href="#trackers" className="hover:text-forest transition">
              Trackers
            </a>
            <a href="#security" className="hover:text-forest transition">
              Security
            </a>
            <a
              href="https://github.com/Itssanthoshhere/Routino-Daily-Dashboard"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-forest transition"
            >
              GitHub
            </a>
          </nav>

          <div className="flex items-center gap-2 text-[11px] text-[#047857]">
            <span className="h-2 w-2 rounded-full bg-[#10b981] animate-pulse" />
            <span>Built for your daily flow</span>
          </div>
        </div>
      </footer>
      {showBackToTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Back to top"
          title="Back to top"
          className="fixed bottom-20 right-5 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full border border-forest/15 bg-white text-forest shadow-lg transition hover:-translate-y-0.5 hover:bg-[#f1f7f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest sm:bottom-20 sm:right-7"
        >
          <ArrowUp size={20} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
