"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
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
} from "lucide-react";
import { ambientSound, AmbientSoundType } from "@/lib/ambientSound";
import { WhatsNew } from "@/components/WhatsNew";
import { currentRelease } from "@/lib/releaseNotes";
import { electricityDemo } from "@/lib/electricityDemo";

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSound, setActiveSound] = useState<AmbientSoundType>("off");
  const [soundVolume, setSoundVolume] = useState<number>(35);
  const [ebInputReading, setEbInputReading] = useState("108");
  const [ebPreviousReading, setEbPreviousReading] = useState("100");
  const [ebElapsedDays, setEbElapsedDays] = useState("4");
  const [ebUnitRate, setEbUnitRate] = useState("1");
  const [ebRoommateSplit, setEbRoommateSplit] = useState<number>(2);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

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
  const ebEstimate = electricityDemo(ebInputReading, ebRoommateSplit, ebPreviousReading, ebElapsedDays, ebUnitRate);
  const formatDemoCost = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

  return (
    <div className="min-h-screen bg-[#fcfcf9] text-[#1a2e26] selection:bg-forest/15 selection:text-forest">
      {/* ─── Sticky Header (Glassmorphic) ─── */}
      <header className="sticky top-0 z-50 border-b border-[#e5e7df]/80 bg-white/85 backdrop-blur-md transition-all">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5 group">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/favicon.svg"
                alt="Routino"
                className="h-8 w-8 rounded-xl shadow-xs transition-transform group-hover:scale-105"
              />
              <div className="flex items-baseline gap-1.5">
                <span className="text-[17px] font-extrabold tracking-tight text-ink">routino</span>
                <span className="text-[11px] font-bold text-forest">2.0</span>
              </div>
            </Link>
            <span className="hidden sm:inline-flex rounded-full border border-forest/20 bg-[#ecfdf5] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#047857]">
              Open Source
            </span>
          </div>

          {/* Desktop Nav Links */}
          <nav className="hidden lg:flex items-center gap-7 text-[13px] font-semibold text-muted">
            <a href="#features" className="hover:text-forest transition">Features</a>
            <a href="#how-it-works" className="hover:text-forest transition">How It Works</a>
            <a href="#demo-audio" className="hover:text-forest transition">Live Demos</a>
            <a href="#trackers" className="hover:text-forest transition">Trackers Hub</a>
            <a href="#security" className="hover:text-forest transition">Security</a>
            <a href="#faq" className="hover:text-forest transition">FAQ</a>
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
            className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-white text-ink lg:hidden cursor-pointer"
            aria-label="Toggle Navigation"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="border-b border-line bg-[#fbfcf8] p-5 lg:hidden animate-in fade-in duration-150">
            <div className="flex flex-col gap-3 text-[14px] font-semibold text-ink">
              <a onClick={() => setMobileMenuOpen(false)} href="#features" className="py-1">Features</a>
              <a onClick={() => setMobileMenuOpen(false)} href="#how-it-works" className="py-1">How It Works</a>
              <a onClick={() => setMobileMenuOpen(false)} href="#demo-audio" className="py-1">Live Demos</a>
              <a onClick={() => setMobileMenuOpen(false)} href="#trackers" className="py-1">Trackers Hub</a>
              <a onClick={() => setMobileMenuOpen(false)} href="#security" className="py-1">Security & Privacy</a>
              <a onClick={() => setMobileMenuOpen(false)} href="#faq" className="py-1">FAQ</a>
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
            </div>
          </div>
        )}
      </header>

      {/* ─── Hero Section ─── */}
      <section className="relative overflow-hidden pt-12 sm:pt-16 lg:pt-20 pb-16 sm:pb-24 border-b border-line/60">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(45rem_25rem_at_top,#ecfdf5,transparent)] opacity-60" />

        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
          {/* Top Announcement Pill */}
          <div className="inline-flex items-center gap-2 rounded-full border border-forest/20 bg-white px-3.5 py-1 text-[11.5px] font-semibold text-forest shadow-2xs mb-6 sm:mb-8 animate-in fade-in slide-in-from-top-3 duration-500">
            <Sparkles size={13} className="text-forest" />
            <span>Plan your day. Follow through. Keep your records together.</span>
          </div>

          {/* Hero Headline */}
          <h1 className="text-[34px] sm:text-[48px] md:text-[58px] font-extrabold tracking-tight text-ink leading-[1.12]">
            The daily command center <br className="hidden sm:inline" />
            built for <span className="text-forest underline decoration-forest/30 decoration-wavy underline-offset-8">personal operations.</span>
          </h1>

          {/* Subtitle */}
          <p className="mx-auto mt-6 max-w-2xl text-[15px] sm:text-[17px] leading-relaxed text-muted">
            Bring your calendar, tasks, focus sessions, notes and personal trackers into one workspace. Review your morning, follow up on opportunities and keep payments and documents organised.
          </p>

          {/* Dual CTAs */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              href="/dashboard"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-6 py-3.5 text-[14px] font-bold text-white hover:bg-[#1a3424] transition shadow-md group"
            >
              <span>Launch Workspace (Free)</span>
              <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
            </Link>
            <a
              href="#trackers"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-5 py-3.5 text-[14px] font-semibold text-ink hover:bg-[#f1f3ed] transition shadow-2xs"
            >
              <Gauge size={15} className="text-[#059669]" />
              <span>Explore Trackers Hub</span>
            </a>
          </div>

          {/* Trust Badges */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-[11.5px] font-medium text-muted">
            <div className="flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-[#047857]" />
              <span>Zero-Knowledge AES-256 Vault</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Headphones size={14} className="text-[#047857]" />
              <span>Synthesized Pure Web Audio API</span>
            </div>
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
        <div className="mx-auto mt-12 sm:mt-16 max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="relative rounded-3xl border border-[#d6dbcf] bg-linear-to-b from-[#fbfcf8] to-white p-4 sm:p-7 shadow-2xl overflow-hidden">
            {/* Top Window Bar */}
            <div className="flex items-center justify-between border-b border-line pb-4 mb-5">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-[#f87171]" />
                <span className="h-3 w-3 rounded-full bg-[#fbbf24]" />
                <span className="h-3 w-3 rounded-full bg-[#34d399]" />
                <span className="ml-3 text-[11px] font-mono font-medium text-muted">routino.app/dashboard</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#ecfdf5] border border-[#a7f3d0] px-2.5 py-0.5 text-[10px] font-bold text-[#047857]">
                  ● LIVE WORKSPACE
                </span>
              </div>
            </div>

            {/* Dashboard Mockup Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
              {/* Card 1: Today's Focus Pulse */}
              <div className="rounded-2xl border border-line bg-white p-4 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-muted uppercase tracking-wider">Deep Work Block</span>
                    <span className="grid h-6 w-6 place-items-center rounded-lg bg-forest/10 text-forest">
                      <Target size={13} />
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span className="text-[28px] font-extrabold text-ink tracking-tight">25:00</span>
                    <span className="text-[11px] font-bold text-forest">Pomodoro</span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted">Full-stack feature build · Audio synthesizer active</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#f0f2eb] flex items-center justify-between text-[11px]">
                  <span className="text-muted">Soundscape: Gentle Rain</span>
                  <span className="font-bold text-forest bg-[#ecfdf5] px-2 py-0.5 rounded-md">Synthesized</span>
                </div>
              </div>

              {/* Card 2: Trackers Quick Snapshot */}
              <div className="rounded-2xl border border-line bg-white p-4 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-muted uppercase tracking-wider">Trackers Pulse</span>
                    <span className="grid h-6 w-6 place-items-center rounded-lg bg-[#ecfdf5] text-[#047857]">
                      <Gauge size={13} />
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11.5px]">
                    <div className="rounded-lg bg-[#f9faf6] p-2 border border-[#eff1ea]">
                      <span className="text-muted block text-[10px]">Tokens Ready</span>
                      <strong className="text-forest text-[14px]">2 / 2</strong>
                    </div>
                    <div className="rounded-lg bg-[#f9faf6] p-2 border border-[#eff1ea]">
                      <span className="text-muted block text-[10px]">EB Burn</span>
                      <strong className="text-ink text-[14px]">~0.8 u/d</strong>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-muted">Demo estimate: <strong>₹96</strong> · illustrative split</p>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#f0f2eb] flex items-center justify-between text-[11px]">
                  <span className="text-muted">Demo budget: ₹120 / ₹500</span>
                  <span className="font-semibold text-forest">24% used</span>
                </div>
              </div>

              {/* Card 3: Priority Pipeline & Urgent Round */}
              <div className="rounded-2xl border border-line bg-white p-4 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-muted uppercase tracking-wider">Career Hub Alert</span>
                    <span className="grid h-6 w-6 place-items-center rounded-lg bg-[#eff6ff] text-[#1d4ed8]">
                      <Briefcase size={13} />
                    </span>
                  </div>
                  <div className="mt-2.5 rounded-xl border border-[#bfdbfe]/70 bg-[#eff6ff]/60 p-2.5">
                    <div className="flex items-center justify-between">
                      <strong className="text-[12px] text-[#1e40af]">Example Company</strong>
                      <span className="text-[9.5px] font-bold bg-white text-[#1d4ed8] px-1.5 py-0.2 rounded">Sample task</span>
                    </div>
                    <p className="text-[10.5px] text-[#3b82f6] mt-0.5 truncate">Review a sample project brief</p>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#f0f2eb] flex items-center justify-between text-[11px]">
                  <span className="text-forest font-semibold">1-Click Action Links</span>
                <span className="font-semibold text-ink">Example preview</span>
                </div>
              </div>
            </div>

            {/* Bottom Floating Bar */}
            <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl bg-[#f0f2ea] px-4 py-2.5 text-[11.5px] text-muted">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-ink">Navigation:</span>
                <span>Press <strong>1</strong> Overview, <strong>2</strong> Calendar, <strong>3</strong> Inbox, <strong>4</strong> Tasks, <strong>5</strong> Notes, <strong>6</strong> Trackers Hub</span>
              </div>
              <Link href="/dashboard" className="font-bold text-forest hover:underline shrink-0">
                Explore Dashboard Live →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Section 2: Core Pillars Bento Grid ─── */}
      <section id="features" className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto">
          <span className="text-[11px] font-bold uppercase tracking-widest text-forest">Core Foundations</span>
          <h2 className="mt-2 text-[28px] sm:text-[36px] font-extrabold text-ink tracking-tight">
            From a morning plan to a clearer end of day
          </h2>
          <p className="mt-3 text-[15px] text-muted">
            See what needs attention, choose your next action and keep a record of the work you finish. Connected services are optional; previews use fictional data.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Feature 1: Focus Engine & Audio Synthesizer */}
          <div className="rounded-3xl border border-line bg-white p-7 shadow-card flex flex-col justify-between hover:shadow-lg transition">
            <div>
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-forest/10 text-forest mb-4">
                <Headphones size={20} />
              </div>
              <h3 className="text-[19px] font-bold text-ink">Deep Work Focus Suite & Ambient Audio</h3>
              <p className="mt-2 text-[13.5px] text-muted leading-relaxed">
              Link a task to a preset or custom timer with browser-generated ambient audio. Preview a gap in your loaded calendars, then approve a Google focus session after connected calendars are rechecked.
              </p>
              <ul className="mt-4 space-y-2 text-[12.5px] text-[#3f4a41]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-forest" />
                  <span>Synthesized Brownian & White noise generators</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-forest" />
                  <span>Completed focus history and recorded minutes linked to your tasks</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-forest" />
                  <span>Press <strong>F</strong> outside text fields to open the timer</span>
                </li>
              </ul>
            </div>
            <div className="mt-6 pt-4 border-t border-line/70">
              <a href="#demo-audio" className="text-[12px] font-bold text-forest hover:underline">
                Try ambient sound demo below ↓
              </a>
            </div>
          </div>

          {/* Feature 2: Unified Calendar & Time Audit */}
          <div className="rounded-3xl border border-line bg-white p-7 shadow-card flex flex-col justify-between hover:shadow-lg transition">
            <div>
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#eff6ff] text-[#1d4ed8] mb-4">
                <Calendar size={20} />
              </div>
              <h3 className="text-[19px] font-bold text-ink">Unified Day Planner & Smart Time Audit</h3>
              <p className="mt-2 text-[13.5px] text-muted leading-relaxed">
                Bring Google Calendar and Microsoft Outlook schedules into one view, find focus time, and review overlaps. Reschedule or delete Google focus sessions with guarded Undo, or create a meeting note with action items you can turn into tasks.
              </p>
              <ul className="mt-4 space-y-2 text-[12.5px] text-[#3f4a41]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-forest" />
                  <span>Google focus-event creation and updates; read-only Outlook calendars</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-forest" />
                  <span>Up-Next meeting countdown banner with 1-click video join</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-forest" />
                  <span>Daily Desk Sheet view (Cmd + P) for distraction-free physical printing</span>
                </li>
              </ul>
            </div>
            <div className="mt-6 pt-4 border-t border-line/70">
              <Link href="/dashboard" className="text-[12px] font-bold text-forest hover:underline">
                View Calendar Engine in Workspace →
              </Link>
            </div>
          </div>

          {/* Feature 3: Zero-Knowledge Encrypted Notes */}
          <div className="rounded-3xl border border-line bg-white p-7 shadow-card flex flex-col justify-between hover:shadow-lg transition">
            <div>
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#fffbeb] text-[#b45309] mb-4">
                <Lock size={20} />
              </div>
              <h3 className="text-[19px] font-bold text-ink">Notes with an optional private vault</h3>
              <p className="mt-2 text-[13.5px] text-muted leading-relaxed">
                Write editable notes and checklists, or enable browser-side encryption for private entries. Encrypted notes use PBKDF2 key derivation and AES-256-GCM before they are saved.
              </p>
              <ul className="mt-4 space-y-2 text-[12.5px] text-[#3f4a41]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-forest" />
                  <span>Encryption is optional per note; locked note content stays out of search</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-forest" />
                  <span>Rich Markdown preview, image attachments, and drag-and-drop reordering</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-forest" />
                  <span>Universal Quick Capture modal (press <strong>Q</strong>) for immediate thoughts</span>
                </li>
              </ul>
            </div>
            <div className="mt-6 pt-4 border-t border-line/70">
              <a href="#security" className="text-[12px] font-bold text-forest hover:underline">
                Read cryptographic architecture ↓
              </a>
            </div>
          </div>

          {/* Feature 4: Multi-Stream Trackers Hub */}
          <div className="rounded-3xl border border-line bg-white p-7 shadow-card flex flex-col justify-between hover:shadow-lg transition">
            <div>
              <div className="grid h-10 w-10 place-items-center rounded-lg bg-[#ecfdf5] text-[#047857] mb-4">
                <Gauge size={20} />
              </div>
              <h3 className="text-[19px] font-bold text-ink">Multi-Stream Trackers Hub</h3>
              <p className="mt-2 text-[13.5px] text-muted leading-relaxed">
                Track subscriptions, Airtel recharges, utilities, budgets, and career applications. Separate actual payments from monthly projections, keep currencies separate, and avoid counting bundled benefits twice.
              </p>
              <ul className="mt-4 space-y-2 text-[12.5px] text-[#3f4a41]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-forest" />
                  <span>Subscription categories, price changes, and an upcoming-payment timeline</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-forest" />
                  <span>Renewal decisions, cancellation records and configurable review reminders</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-forest" />
                  <span>Recorded usage and status history alongside preserved payment records</span>
                </li>
              </ul>
            </div>
            <div className="mt-6 pt-4 border-t border-line/70">
              <a href="#trackers" className="text-[12px] font-bold text-forest hover:underline">
                Explore the Trackers Hub ↓
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 pb-16 sm:px-6 lg:px-8" aria-labelledby="workspace-updates-title">
        <h2 id="workspace-updates-title" className="mb-6 text-2xl font-bold text-ink">A workspace for the whole day</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[
            { title: "Morning check-in & opportunities", text: "Open Morning Brief for recent loaded Gmail and possible job, internship or placement messages. Review a role before saving it as a task, or enter an Outlook role manually. External Outlook, WhatsApp and Instagram links do not claim unread counts." },
            { title: "Follow an application through", text: "Opportunity-tagged tasks track To apply, Applied, Interview, Offer and Closed, with an optional follow-up date. Your application deadline and task completion stay independent; follow-up dates do not send notifications." },
            { title: "Daily & weekly reviews", text: "Overview brings together recorded task completions, focus minutes, habit progress, upcoming events and renewal decisions. Links take you back to the existing screens; reviews use loaded records and never change them." },
            { title: "Tasks that fit your routine", text: "Capture dates and tags with local quick-add, organise projects and checklists, and preview the next repeat dates before saving. Snooze, skip or pause repeating tasks while retaining completed history and guarded Undo." },
            { title: "Quick Capture, your order", text: "Reorder or hide Task, Note, Scratchpad and Focus. Capture a draft, or open the timer without starting it. Optional voice input requires browser support and may use the browser’s online speech service." },
            { title: "Find the record you need", text: "Search loaded tasks, calendars, notes, subscriptions and recharges with filters. Section searches highlight matching context. Locked notes remain excluded until unlocked; re-locking removes them from results." },
            { title: "Decide before a renewal", text: "Compare recorded payments and current plan rates, set per-currency budgets and review Keep, Cancel or Decide later choices. Link reviewed Gmail receipts or journal evidence without changing provider billing." },
            { title: "Documents & asset care", text: "Keep private receipts and reference links with tasks, subscriptions or assets. Review warranty, service, claims and maintenance records. Configured private storage supports attachment coverage checks and portable document exports." },
            { title: "Sync, backup & recovery", text: "See pending edits, conflicts and device sync activity. Preview restore changes, inspect preserved recovery copies and check export freshness. Neon snapshots and optional encrypted external copies require configured storage." },
            { title: "Install & return to your place", text: "Use a supported browser to install Routino. A cached production shell can open locally saved records offline; integrations need a connection. Account-scoped navigation remembers your section on this device, with explicit links taking priority." },
            { title: "Your layout, your categories", text: "Reorder Overview widgets, choose accessible display settings and sync Time Audit keyword rules. Preview event matches and changes before saving. A screen-sharing privacy shield hides the current workspace until you reveal it." },
            { title: "Tech radar & Read Later", text: "Save articles and repositories, organise tags and favourites, and track unread, reading and read states. Pasted article text provides a reading-time estimate; saved changes use your normal workspace sync." },
          ].map(feature => <article key={feature.title} className="rounded-2xl border border-line bg-white p-5 shadow-card"><h3 className="text-[15px] font-bold text-ink">{feature.title}</h3><p className="mt-2 text-[12.5px] leading-relaxed text-muted">{feature.text}</p></article>)}
        </div>
      </section>

      {/* ─── Section 3: Interactive Live Demos (Sound & EB Calculator) ─── */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8" aria-labelledby="landing-release-title">
        <div className="flex flex-col gap-6 rounded-3xl border border-line bg-[#f8eded] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="max-w-xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-forest">Release {currentRelease.version} · {currentRelease.date}</p>
            <h2 id="landing-release-title" className="mt-2 text-2xl font-bold tracking-tight text-ink">A little better, every day.</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">Explore the latest improvements and follow Routino’s journey from the first dashboard to today. Search the product timeline for the features you care about.</p>
          </div>
          <div className="shrink-0"><WhatsNew /></div>
        </div>
      </section>

      <section id="demo-audio" className="py-16 sm:py-20 bg-[#f4f6f0] border-y border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="text-[11px] font-bold uppercase tracking-widest text-forest">Try It Live</span>
            <h2 className="mt-2 text-[26px] sm:text-[34px] font-extrabold text-ink tracking-tight">
              Interactive Tools Built Right Into Your Browser
            </h2>
            <p className="mt-2 text-[14px] text-muted">
              Experience the Web Audio sound generator and PG Electricity calculator live without signing in.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Interactive Demo 1: Ambient Sound Generator */}
            <div className="rounded-3xl border border-line bg-white p-6 sm:p-8 shadow-card flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Headphones size={18} className="text-forest" />
                    <h3 className="text-[17px] font-bold text-ink">Live Ambient Sound Synthesizer</h3>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${activeSound !== "off" ? "bg-[#ecfdf5] text-[#047857] animate-pulse" : "bg-[#f1f3ed] text-muted"}`}>
                    {activeSound !== "off" ? `Playing: ${activeSound.toUpperCase()}` : "Synthesizer Idle"}
                  </span>
                </div>
                <p className="mt-2 text-[12.5px] text-muted">
                  Click any soundscape below to synthesize real-time ambient noise using your browser&apos;s Web Audio API. Zero streaming bandwidth required.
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
                      {activeSound === s.id && s.id !== "off" ? <Pause size={12} /> : <Play size={12} />}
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
                    min="5"
                    max="100"
                    value={soundVolume}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    className="w-full h-1.5 bg-[#e2e6dc] rounded-lg appearance-none cursor-pointer accent-forest"
                  />
                </div>
              </div>

              <p className="mt-4 text-[10.5px] text-muted">
                Tip: In Routino workspace, pressing <strong>F</strong> launches the focus timer with your last chosen audio preset.
              </p>
            </div>

            {/* Interactive Demo 2: EB Meter & Roommate Bill Estimator */}
            <div className="rounded-3xl border border-line bg-white p-6 sm:p-8 shadow-card flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Zap size={18} className="text-[#b45309]" />
                    <h3 className="text-[17px] font-bold text-ink">Interactive PG Electricity Estimator</h3>
                  </div>
                  <span className="rounded-full bg-[#fffbeb] border border-[#fde68a] px-2.5 py-0.5 text-[10px] font-bold text-[#b45309]">
                    Flat-rate estimate
                  </span>
                </div>
                <p className="mt-2 text-[12.5px] text-muted">
                  Try your readings, elapsed days, rate and sharing count. The 30-day forecast uses average daily consumption and an equal split; fixed charges, taxes and slab tariffs are not included. Example values are prefilled and aren’t saved.
                </p>

                {/* Meter Reading Input */}
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="demo-meter-reading" className="text-[11px] font-bold text-muted uppercase tracking-wider block mb-1">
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
                    <label htmlFor="demo-roommates" className="text-[11px] font-bold text-muted uppercase tracking-wider block mb-1">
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
                    {id:"demo-previous-reading",label:"Previous reading",value:ebPreviousReading,setValue:setEbPreviousReading,min:"0",step:"0.01"},
                    {id:"demo-elapsed-days",label:"Elapsed days",value:ebElapsedDays,setValue:setEbElapsedDays,min:"0.01",step:"any"},
                    {id:"demo-unit-rate",label:"Rate (₹ per unit)",value:ebUnitRate,setValue:setEbUnitRate,min:"0",step:"0.01"},
                  ].map(field => <div key={field.id}>
                    <label htmlFor={field.id} className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">{field.label}</label>
                    <input id={field.id} type="number" min={field.min} step={field.step} value={field.value} onChange={event=>field.setValue(event.target.value)} aria-describedby={!ebEstimate ? "demo-meter-error" : undefined} className="h-10 w-full rounded-xl border border-line px-3 text-[14px] font-bold text-ink focus:border-forest focus:outline-none" />
                  </div>)}
                </div>

                {/* Real-time Calculation Result Card */}
                {!ebEstimate && <p id="demo-meter-error" role="alert" className="mt-3 text-xs text-red-700">Enter all values: current reading must be at least the previous reading, elapsed days must be greater than zero, and readings and rate cannot be negative.</p>}
                <div aria-live="polite" aria-atomic="true" className="mt-4 rounded-2xl bg-[#fafbf7] border border-line p-4">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <span className="text-[10px] font-bold text-muted uppercase">Burn Rate</span>
                      <p className="text-[16px] font-extrabold text-ink mt-0.5">{ebEstimate ? `~${ebEstimate.dailyUnits.toLocaleString("en-IN", {maximumFractionDigits: 3})} u/d` : "—"}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-muted uppercase">30-Day Forecast</span>
                      <p className="text-[16px] font-extrabold text-ink mt-0.5">{ebEstimate ? formatDemoCost(ebEstimate.forecastCost) : "—"}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-forest uppercase">Your Share</span>
                      <p className="text-[16px] font-extrabold text-forest mt-0.5">{ebEstimate ? formatDemoCost(ebEstimate.share) : "—"}</p>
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
      <section id="how-it-works" className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto">
          <span className="text-[11px] font-bold uppercase tracking-widest text-forest">Workflow</span>
          <h2 className="mt-2 text-[28px] sm:text-[36px] font-extrabold text-ink tracking-tight">
            From morning chaotic tabs to complete operational clarity
          </h2>
          <p className="mt-3 text-[15px] text-muted">
            Three simple steps to establish your distraction-free daily workspace.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Step 1 */}
          <div className="rounded-3xl border border-line bg-white p-7 shadow-card relative">
            <span className="text-[36px] font-black text-forest/20 absolute top-5 right-6">01</span>
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-forest/10 text-forest mb-4">
              <Globe size={18} />
            </div>
            <h3 className="text-[17px] font-bold text-ink">Connect or Run Offline</h3>
            <p className="mt-2 text-[13px] text-muted leading-relaxed">
              Explore fictional preview records without connecting an account. Sign in for cloud sync and calendar integrations. Offline launch requires an earlier online visit and a successfully cached production app shell.
            </p>
          </div>

          {/* Step 2 */}
          <div className="rounded-3xl border border-line bg-white p-7 shadow-card relative">
            <span className="text-[36px] font-black text-forest/20 absolute top-5 right-6">02</span>
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-forest/10 text-forest mb-4">
              <Target size={18} />
            </div>
            <h3 className="text-[17px] font-bold text-ink">Establish Daily Rhythm</h3>
            <p className="mt-2 text-[13px] text-muted leading-relaxed">
              Set today&apos;s priority tasks, review up-next meetings, activate your micro-habits streak (H), and trigger synthesized focus timer blocks (F).
            </p>
          </div>

          {/* Step 3 */}
          <div className="rounded-3xl border border-line bg-white p-7 shadow-card relative">
            <span className="text-[36px] font-black text-forest/20 absolute top-5 right-6">03</span>
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-forest/10 text-forest mb-4">
              <Layers size={18} />
            </div>
            <h3 className="text-[17px] font-bold text-ink">Track Lifetime Operations</h3>
            <p className="mt-2 text-[13px] text-muted leading-relaxed">
              Review configured token cooldowns, electricity consumption, recorded expenses, subscription renewals, and career pipelines.
            </p>
          </div>
        </div>
      </section>

      {/* ─── Section 5: Trackers Hub Deep Dive ─── */}
      <section id="trackers" className="py-16 sm:py-24 bg-[#fafbf7] border-y border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="text-[11px] font-bold uppercase tracking-widest text-forest">Command Center</span>
            <h2 className="mt-2 text-[28px] sm:text-[36px] font-extrabold text-ink tracking-tight">
              Your Specialized Trackers Hub
            </h2>
            <p className="mt-3 text-[15px] text-muted">
            Account-saved subscriptions and recharges alongside optional Google Sheets trackers and clearly labelled preview records.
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
                Review configured account-token profiles with readiness countdowns, filters, and a &ldquo;Copy Next Ready&rdquo; button with clipboard feedback.
              </p>
              <div className="mt-3 text-[11px] font-bold text-forest">Shortcut: 6 → Tokens Tab</div>
            </div>

            {/* Tracker 2 */}
            <div className="rounded-2xl border border-line bg-white p-5 shadow-2xs hover:border-forest/40 transition">
              <div className="flex items-center gap-2.5 mb-2.5">
                <Zap size={16} className="text-[#b45309]" />
                <h4 className="text-[15px] font-bold text-ink">PG Electricity (EB) Meter</h4>
              </div>
              <p className="text-[12.5px] text-muted leading-relaxed">
                Log sub-meter readings, calculate daily consumption from recorded data, and review shared-cost estimates and month-end settlement forecasts.
              </p>
              <div className="mt-3 text-[11px] font-bold text-forest">Shortcut: 6 → EB Tab</div>
            </div>

            {/* Tracker 3 */}
            <div className="rounded-2xl border border-line bg-white p-5 shadow-2xs hover:border-forest/40 transition">
              <div className="flex items-center gap-2.5 mb-2.5">
                <Wallet size={16} className="text-[#059669]" />
                <h4 className="text-[15px] font-bold text-ink">Expense & Budget Journals</h4>
              </div>
              <p className="text-[12.5px] text-muted leading-relaxed">
                Discover new year-labelled spreadsheet journals, compare Summary-based monthly totals, review separate manual expenses and export filtered rows safely to CSV. Source spreadsheet history is preserved.
              </p>
              <div className="mt-3 text-[11px] font-bold text-forest">Shortcut: 6 → Expenses Tab</div>
            </div>

            {/* Tracker 4 */}
            <div className="rounded-2xl border border-line bg-white p-5 shadow-2xs hover:border-forest/40 transition">
              <div className="flex items-center gap-2.5 mb-2.5">
                <Briefcase size={16} className="text-[#1d4ed8]" />
                <h4 className="text-[15px] font-bold text-ink">Placement & Career Hub</h4>
              </div>
              <p className="text-[12.5px] text-muted leading-relaxed">
                Review spreadsheet-backed application records in Trackers. Separately, Morning Brief saves reviewed Gmail or manually entered Outlook roles as tasks with application stages, source links and follow-up dates.
              </p>
              <div className="mt-3 text-[11px] font-bold text-forest">Shortcut: 6 → Placements Tab</div>
            </div>

            {/* Tracker 5 */}
            <div className="rounded-2xl border border-line bg-white p-5 shadow-2xs hover:border-forest/40 transition">
              <div className="flex items-center gap-2.5 mb-2.5">
                <Award size={16} className="text-[#7c3aed]" />
                <h4 className="text-[15px] font-bold text-ink">Education & Investment Ledger</h4>
              </div>
              <p className="text-[12.5px] text-muted leading-relaxed">
                Organizes education costs, yearly fee details, scholarships, and funding contributions.
              </p>
              <div className="mt-3 text-[11px] font-bold text-forest">Shortcut: 6 → Investments Tab</div>
            </div>

            {/* Tracker 6 */}
            <div className="rounded-2xl border border-line bg-white p-5 shadow-2xs hover:border-forest/40 transition">
              <div className="flex items-center gap-2.5 mb-2.5">
                <Laptop size={16} className="text-ink" />
                <h4 className="text-[15px] font-bold text-ink">Gadgets & Assets Registry</h4>
              </div>
              <p className="text-[12.5px] text-muted leading-relaxed">
                Search purchase records and review saved warranty dates, private receipts, service history, claims and maintenance schedules. Planning estimates stay separate from recorded purchase prices.
              </p>
              <div className="mt-3 text-[11px] font-bold text-forest">Shortcut: 6 → Purchases Tab</div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Section 6: Security & Open Source Guarantee ─── */}
      <section id="security" className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-line bg-gradient-to-br from-[#182a20] to-[#122119] p-8 sm:p-12 text-white shadow-xl relative overflow-hidden">
          <div className="max-w-2xl relative z-10">
            <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#a7f3d0]">
              Privacy, with clear boundaries
            </span>
            <h2 className="mt-4 text-[28px] sm:text-[36px] font-extrabold tracking-tight">
              Choose browser-side encryption for private notes.
            </h2>
            <p className="mt-3 text-[14.5px] text-[#cbd5e1] leading-relaxed">
              Encrypted note keys are derived within your browser using Web Crypto. Unencrypted notes and other workspace records use ordinary authenticated database storage. Voice capture is handled by your browser and may use its speech service.
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-[12.5px]">
              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                <strong className="text-white block">PBKDF2 Key Derivation</strong>
                <span className="text-[#94a3b8] text-[11.5px]">100,000 rounds of SHA-256 with cryptographic salt</span>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                <strong className="text-white block">AES-256-GCM Encryption</strong>
                <span className="text-[#94a3b8] text-[11.5px]">Authenticated ciphertext with unique 96-bit IVs</span>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                <strong className="text-white block">No External Sound Tracking</strong>
                <span className="text-[#94a3b8] text-[11.5px]">Pure Web Audio API math, zero audio requests</span>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                <strong className="text-white block">100% Open Source (MIT)</strong>
                <span className="text-[#94a3b8] text-[11.5px]">Inspect every single line of code on GitHub</span>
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
      <section id="faq" className="py-16 sm:py-24 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <span className="text-[11px] font-bold uppercase tracking-widest text-forest">Common Questions</span>
          <h2 className="mt-2 text-[28px] sm:text-[34px] font-extrabold text-ink tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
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
            <div key={idx} className="rounded-2xl border border-line bg-white p-5 shadow-2xs transition">
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full flex items-center justify-between text-left text-[14.5px] font-bold text-ink cursor-pointer"
              >
                <span>{item.q}</span>
                <ChevronDown
                  size={16}
                  className={`text-muted transition-transform duration-200 ${openFaq === idx ? "rotate-180 text-forest" : ""}`}
                />
              </button>
              {openFaq === idx && (
                <p className="mt-3 text-[13px] text-muted leading-relaxed border-t border-line/60 pt-3 animate-in fade-in duration-150">
                  {item.a}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ─── Section 8: Final Call to Action ─── */}
      <section className="py-16 sm:py-20 bg-linear-to-b from-[#fcfcf9] to-[#f4f6f0] border-t border-line">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-[30px] sm:text-[40px] font-extrabold text-ink tracking-tight">
            Ready to streamline your daily operations?
          </h2>
          <p className="mt-3 max-w-xl mx-auto text-[15px] text-muted">
            Start with fictional previews, then connect the services you need for calendar planning, task focus, notes and personal tracking.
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
      <footer className="border-t border-line bg-white py-12 text-[12.5px] text-muted">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/favicon.svg" alt="Routino" className="h-6 w-6 rounded-lg" />
            <span className="font-bold text-ink">Routino Daily Dashboard</span>
            <span className="text-[#a2aaa2]">·</span>
            <span>MIT License</span>
          </div>

          <nav aria-label="Footer navigation" className="flex max-w-full flex-wrap items-center justify-center gap-x-6 gap-y-3 font-semibold">
            <Link href="/dashboard" className="hover:text-forest transition">Dashboard</Link>
            <a href="#features" className="hover:text-forest transition">Features</a>
            <a href="#trackers" className="hover:text-forest transition">Trackers</a>
            <a href="#security" className="hover:text-forest transition">Security</a>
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
    </div>
  );
}
