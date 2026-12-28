"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Habit } from "@/types/dashboard";
import { isTypingHabit } from "@/lib/habitCounter";
import { readEdclubPacket, edclubPreview, type EdclubPacket } from "@/lib/edclubSync";
import { formatTypingTime } from "@/lib/typingStats";
import { localDay } from "@/lib/taskDates";
type Workspace = { email: string; revision: number; habits: Habit[] };
const action =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-white px-4 text-xs font-semibold text-forest disabled:opacity-40";
export default function EdclubSyncPage() {
  const [packet, setPacket] = useState<EdclubPacket | null>(null),
    [workspace, setWorkspace] = useState<Workspace | null>(null),
    [habitId, setHabitId] = useState(""),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [saving, setSaving] = useState(false),
    [saved, setSaved] = useState(false);
  const initialized = useRef(false),
    request = useRef(0),
    savingRef = useRef(false);
  const load = async () => {
    const id = ++request.current;
    setLoading(true);
    setError("");
    setWorkspace(null);
    try {
      const response = await fetch("/api/user-data?scope=habits", { cache: "no-store" }),
        body = await response.json();
      if (!response.ok || !body.authenticated)
        throw Error(
          response.status === 401
            ? "Sign in to Routino in this browser, then return and refresh the preview."
            : body.error || "Could not load your workspace.",
        );
      if (!body.email || !Array.isArray(body.data?.habits))
        throw Error("Create a Typing habit in your workspace first.");
      if (id !== request.current) return;
      const habits = body.data.habits as Habit[];
      setWorkspace({ email: body.email, revision: body.data.coreRevision || 0, habits });
      setHabitId((previous) =>
        habits.some((h) => h.id === previous && isTypingHabit(h) && !h.archived)
          ? previous
          : habits.find((h) => isTypingHabit(h) && !h.archived)?.id || "",
      );
    } catch (e) {
      if (id === request.current)
        setError(e instanceof Error ? e.message : "Could not load workspace.");
    } finally {
      if (id === request.current) setLoading(false);
    }
  };
  useEffect(() => {
    const receive = () => {
      const hash = window.location.hash;
      if (!hash) return;
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      if (savingRef.current) {
        setError("A save is in progress. Finish it, then send the new preview again.");
        return;
      }
      setSaved(false);
      setWorkspace(null);
      setPacket(null);
      try {
        const text = new URLSearchParams(hash.slice(1)).get("edclub");
        if (!text) throw Error("No Edclub data found. Read the page again.");
        setPacket(readEdclubPacket(text));
        void load();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Invalid preview.");
      }
    };
    if (!initialized.current) {
      initialized.current = true;
      receive();
    }
    window.addEventListener("hashchange", receive);
    return () => window.removeEventListener("hashchange", receive);
  }, []);

  const habit = workspace?.habits.find((h) => h.id === habitId),
    today = localDay(new Date());
  let preview: ReturnType<typeof edclubPreview> | null = null,
    previewError = "";
  if (habit && packet)
    try {
      preview = edclubPreview(habit, packet, today);
    } catch (e) {
      previewError = e instanceof Error ? e.message : "Cannot import preview.";
    }
  const save = async () => {
    if (!preview || !workspace || !packet || savingRef.current || saved) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/user-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedAccount: workspace.email,
          expectedCoreRevision: workspace.revision,
          habits: [preview.habit],
          replaceHabitIds: [preview.habit.id],
        }),
      });
      const body = await response.json();
      if (!response.ok || !body.success)
        throw Error(
          body.error ||
            "Save failed. Nothing has been confirmed. Refresh the preview before trying again.",
        );
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed. Refresh and review before retrying.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  return (
    <main className="min-h-screen bg-[#f8f8f5] px-3 py-8 text-ink sm:px-6">
      <div className="mx-auto max-w-3xl space-y-5">
        <Link href="/dashboard" className={action}>
          ← Back to Routino
        </Link>
        <header className="rounded-2xl bg-[#24272c] p-6 text-[#ece8df]">
          <p className="font-mono text-[10px] tracking-[.16em] text-[#f1c85a]">
            ROUTINO / EDCLUB SYNC
          </p>
          <h1 className="mt-3 text-2xl font-semibold">Your practice. Reviewed before saving.</h1>
          <p className="mt-2 text-sm text-[#c4c6cc]">
            One-click reading from your browser, followed by an explicit save here. No background
            connection.
          </p>
        </header>
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            {error}
          </p>
        )}
        {saved ? (
          <section className="space-y-3 rounded-2xl border border-green-200 bg-green-50 p-5">
            <h2 className="font-semibold">Edclub update saved</h2>
            <p role="status" className="text-sm">
              {packet?.scope} snapshot updated · {preview?.addedDates.length || 0} new practice
              dates. Your other habits and imported sessions are preserved.
            </p>
            <Link href="/dashboard" className={action}>
              Open Routino → Typing → Progress → Edclub
            </Link>
          </section>
        ) : (
          packet && (
            <section
              aria-label="Edclub confirmation preview"
              className="space-y-4 rounded-2xl border border-line bg-white p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Review {packet.scope}</h2>
                  <p className="mt-1 text-xs text-muted">
                    Observed{" "}
                    {new Intl.DateTimeFormat("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(packet.observedAt))}
                  </p>
                </div>
                <button
                  type="button"
                  className={action}
                  disabled={loading || saving}
                  onClick={() => void load()}
                >
                  {loading ? "Loading account…" : "Refresh preview"}
                </button>
              </div>
              {workspace && (
                <>
                  <p className="break-all text-xs">
                    Saving to <strong>{workspace.email}</strong>
                  </p>
                  <label className="block text-xs">
                    Target Typing habit
                    <select
                      aria-label="Target Typing habit"
                      value={habitId}
                      disabled={saving}
                      onChange={(e) => setHabitId(e.target.value)}
                      className="mt-2 block min-h-11 w-full rounded-lg border border-line bg-white p-2"
                    >
                      {workspace.habits
                        .filter((h) => isTypingHabit(h) && !h.archived)
                        .map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name} · {h.id}
                          </option>
                        ))}
                    </select>
                  </label>
                  {!habit && (
                    <p className="text-sm">
                      No active Typing habit found. Create one in Routino, then refresh this
                      preview.
                    </p>
                  )}
                </>
              )}
              {previewError && (
                <p role="alert" className="text-sm text-red-800">
                  {previewError}
                </p>
              )}
              <dl className="grid gap-3 sm:grid-cols-3">
                {[
                  [
                    "Reported speed",
                    packet.summary.wpm === undefined ? "Not provided" : `${packet.summary.wpm} WPM`,
                  ],
                  [
                    "Reported accuracy",
                    packet.summary.accuracy === undefined
                      ? "Not provided"
                      : `${packet.summary.accuracy}%`,
                  ],
                  [
                    "Reported total time",
                    packet.summary.durationSeconds === undefined
                      ? "Not provided"
                      : formatTypingTime(packet.summary.durationSeconds),
                  ],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-stone-50 p-3">
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="mt-2 font-mono text-xl">{value}</dd>
                  </div>
                ))}
              </dl>
              {preview?.existing && (
                <p className="text-xs text-muted">
                  Previous snapshot: {preview.existing.wpm ?? "—"} WPM ·{" "}
                  {preview.existing.accuracy === undefined ? "—" : `${preview.existing.accuracy}%`}{" "}
                  ·{" "}
                  {preview.existing.durationSeconds === undefined
                    ? "—"
                    : formatTypingTime(preview.existing.durationSeconds)}
                  .{" "}
                  {preview.unchanged
                    ? "Figures and practice days are unchanged; confirming refreshes the observation date."
                    : "The selected layout’s snapshot will be replaced."}
                </p>
              )}
              <div className="rounded-xl border border-line p-3 text-xs">
                <p>
                  <strong>
                    {preview?.addedDates.length || 0} new practice{" "}
                    {(preview?.addedDates.length || 0) === 1 ? "date" : "dates"}
                  </strong>{" "}
                  · {packet.practiceDates.length} visible dated WPM practice days.
                </p>
                <p className="mt-2 break-words text-muted">
                  {preview?.addedDates.length
                    ? preview.addedDates.join(", ")
                    : "No new dates to add. Existing check-ins will stay unchanged."}
                </p>
              </div>
              <p className="text-xs leading-relaxed text-muted">
                Only the selected layout’s visible summary and confirmed practice dates are updated.
                Summary figures stay separate from imported session averages. Recent attempts may be
                partial; this does not import your entire Edclub history. Reading, spelling and
                Overview views are excluded. Page reading can change when Edclub changes its layout.
              </p>
              <button
                type="button"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-forest bg-forest px-4 text-xs font-semibold text-white disabled:opacity-40"
                disabled={!preview || loading || saving || !workspace}
                onClick={() => void save()}
              >
                {saving ? "Saving…" : "Confirm Edclub update"}
              </button>
            </section>
          )
        )}
        <section
          aria-label="Edclub sync setup"
          className="rounded-2xl border border-line bg-white p-5"
        >
          <h2 className="font-semibold">Set up once, then sync after practice</h2>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm">
            <li>
              <a
                className="font-semibold text-forest underline"
                href="/downloads/routino-edclub-sync.zip"
                download
              >
                Download the Edclub extension
              </a>{" "}
              and unzip it.
            </li>
            <li>
              Open <code>chrome://extensions</code>, enable Developer mode, choose{" "}
              <strong>Load unpacked</strong>, and select the extracted folder containing{" "}
              <code>manifest.json</code>.
            </li>
            <li>
              Open Edclub Stats, select <strong>Typing</strong>, <strong>Typing - Dvorak</strong> or{" "}
              <strong>Typing Right Hand</strong>, then click the Routino extension.
            </li>
            <li>
              Choose <strong>Local Routino preview</strong> for this development version. Choose
              Published Routino only after the receiver page is deployed. Click{" "}
              <strong>Read this Edclub page</strong>, inspect the figures, then{" "}
              <strong>Open Routino preview</strong>.
            </li>
            <li>
              Confirm the account, habit and figures on this page. Click{" "}
              <strong>Confirm Edclub update</strong>. Repeat for another layout when needed.
            </li>
          </ol>
          <p className="mt-4 text-xs leading-relaxed text-muted">
            The extension requests active-tab reading only when clicked. It does not read cookies,
            save passwords, query private Edclub APIs, or sync while closed. Source data travels in
            a preview URL fragment, removed from the address bar on arrival; the page saves to your
            signed-in account only after confirmation. A refresh after the fragment is cleared
            requires sending the preview again.
          </p>
        </section>
      </div>
    </main>
  );
}
