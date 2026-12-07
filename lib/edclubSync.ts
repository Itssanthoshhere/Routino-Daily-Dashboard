import type { Habit } from "@/types/dashboard";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
import { isTypingHabit } from "@/lib/habitCounter";
import { practiceDatesUpdate } from "@/lib/typingPractice";
import {
  validTypingSummaries,
  type TypingSourceSummary,
} from "@/lib/typingStats";
export type EdclubPacket = {
  version: 1;
  source: "edclub";
  scope: "Typing" | "Typing - Dvorak" | "Typing Right Hand";
  observedAt: string;
  sourceUrl: string;
  summary: { wpm?: number; accuracy?: number; durationSeconds?: number };
  practiceDates: string[];
};
export function readEdclubPacket(text: string, now = new Date()): EdclubPacket {
  if (text.length > 40000) throw Error("Edclub preview is too large.");
  let p: EdclubPacket;
  try {
    p = JSON.parse(text);
  } catch {
    throw Error("Invalid Edclub preview. Read the page again.");
  }
  if (
    !p ||
    p.version !== 1 ||
    p.source !== "edclub" ||
    !["Typing", "Typing - Dvorak", "Typing Right Hand"].includes(p.scope) ||
    ![
      "https://www.edclub.com/student/stats",
      "https://edclub.com/student/stats",
    ].includes(p.sourceUrl) ||
    !p.summary ||
    typeof p.summary !== "object" ||
    Array.isArray(p.summary) ||
    !Object.keys(p.summary).some((k) =>
      ["wpm", "accuracy", "durationSeconds"].includes(k),
    ) ||
    Object.keys(p.summary).some(
      (k) => !["wpm", "accuracy", "durationSeconds"].includes(k),
    ) ||
    !Array.isArray(p.practiceDates) ||
    p.practiceDates.length > 100 ||
    new Set(p.practiceDates).size !== p.practiceDates.length ||
    !p.practiceDates.every(isSubscriptionDate)
  )
    throw Error("Unsupported Edclub preview.");
  const row = {
    ...p.summary,
    id: "validation",
    source: "edclub",
    scope: p.scope,
    observedAt: p.observedAt,
    periodLabel: "Website view",
  };
  if (
    !validTypingSummaries([row]) ||
    Date.parse(p.observedAt) > now.getTime() + 300000
  )
    throw Error("Invalid Edclub metrics or observation time.");
  return p;
}
export function edclubPreview(
  habit: Habit,
  packet: EdclubPacket,
  today: string,
) {
  if (!isTypingHabit(habit) || habit.archived)
    throw Error("Choose an active Typing habit.");
  if (packet.practiceDates.some((d) => d > today))
    throw Error(
      "Preview contains future practice dates. Check the device date and retry.",
    );
  const id =
    packet.scope === "Typing"
      ? "edclub-typing"
      : packet.scope === "Typing - Dvorak"
        ? "edclub-dvorak"
        : "edclub-right-hand";
  const existing = habit.typingSourceSummaries?.find((s) => s.id === id);
  if (
    existing &&
    Date.parse(existing.observedAt) > Date.parse(packet.observedAt)
  )
    throw Error(
      "A newer Edclub snapshot is already saved. Read Edclub Stats again.",
    );
  const summary: TypingSourceSummary = {
    id,
    source: "edclub",
    scope: packet.scope,
    observedAt: packet.observedAt,
    periodLabel:
      "Browser sync · visible website view; total time reported separately",
    ...packet.summary,
  };
  const typingSourceSummaries = [
    ...(habit.typingSourceSummaries || []).filter((s) => s.id !== id),
    summary,
  ];
  if (!validTypingSummaries(typingSourceSummaries))
    throw Error("Website snapshot storage is full.");
  const addedDates = packet.practiceDates.filter(
    (d) => !habit.completedDates.includes(d),
  );
  const unchanged =
    !!existing &&
    ["wpm", "accuracy", "durationSeconds"].every(
      (k) =>
        existing[k as keyof typeof existing] ===
        summary[k as keyof typeof summary],
    ) &&
    addedDates.length === 0;
  return {
    existing,
    summary,
    addedDates,
    unchanged,
    habit: {
      ...habit,
      ...practiceDatesUpdate(
        habit,
        [...habit.completedDates, ...addedDates],
        today,
      ),
      typingSourceSummaries,
    },
  };
}
