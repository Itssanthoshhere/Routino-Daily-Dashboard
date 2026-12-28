import type { DashboardEvent, TimeAuditCategory } from "@/types/dashboard";
import { previewCategoryMatch, processEventForAudit } from "@/lib/timeAudit";
export type AuditCorrection = { eventKey: string; categoryId: string };
export type AuditCorrectionHistory = {
  id: string;
  eventKey: string;
  title: string;
  before: string | null;
  after: string | null;
  at: string;
  undoOf?: string;
};
export type AuditGoal = {
  categoryId: string;
  minutes: number;
  kind: "minimum" | "maximum";
};
export type AuditSavedView = {
  id: string;
  name: string;
  preset: string;
  category: string;
  search: string;
  order: string;
  from: string;
  to: string;
  month: string;
};
export type TimeAuditToolsPreference = {
  id: "time-audit-tools";
  corrections: AuditCorrection[];
  history?: AuditCorrectionHistory[];
  goals: AuditGoal[];
  views?: AuditSavedView[];
};
export const emptyAuditTools: TimeAuditToolsPreference = {
  id: "time-audit-tools",
  corrections: [],
  goals: [],
};
export function auditEventKey(event: DashboardEvent) {
  return JSON.stringify([event.source || "custom", event.calendarId || "", event.id]);
}
export function validTimeAuditTools(value: Record<string, unknown>): boolean {
  const id = (v: unknown) => typeof v === "string" && v.trim().length > 0 && v.length <= 100;
  if (
    value.id !== "time-audit-tools" ||
    !Array.isArray(value.corrections) ||
    value.corrections.length > 2000 ||
    !Array.isArray(value.goals) ||
    value.goals.length > 100
  )
    return false;
  if (value.views !== undefined) {
    if (!Array.isArray(value.views) || value.views.length > 20) return false;
    const ids = new Set<string>();
    for (const v of value.views) {
      if (
        !v ||
        !id(v.id) ||
        ids.has(v.id) ||
        !id(v.name) ||
        !id(v.category) ||
        typeof v.search !== "string" ||
        v.search.length > 200 ||
        !["newest", "oldest"].includes(v.order) ||
        ![
          "custom",
          "insightMonth",
          "today",
          "yesterday",
          "7days",
          "14days",
          "30days",
          "thisMonth",
          "all",
        ].includes(v.preset)
      )
        return false;
      const date = (x: unknown) =>
        typeof x === "string" &&
        (x === "" ||
          (/^\d{4}-\d{2}-\d{2}$/.test(x) &&
            Number.isFinite(Date.parse(x)) &&
            new Date(x).toISOString().slice(0, 10) === x));
      if (
        !date(v.from) ||
        !date(v.to) ||
        typeof v.month !== "string" ||
        (v.month !== "" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(v.month)) ||
        (v.preset === "custom" && (!v.from || !v.to || v.from > v.to)) ||
        (v.preset === "insightMonth" && !v.month)
      )
        return false;
      ids.add(v.id);
    }
  }
  if (value.history !== undefined) {
    if (!Array.isArray(value.history) || value.history.length > 100) return false;
    const ids = new Set<string>();
    for (const row of value.history) {
      if (
        !row ||
        !id(row.id) ||
        ids.has(row.id) ||
        typeof row.title !== "string" ||
        row.title.length > 300 ||
        typeof row.at !== "string" ||
        !Number.isFinite(Date.parse(row.at)) ||
        new Date(row.at).toISOString() !== row.at ||
        !(row.before === null || id(row.before)) ||
        !(row.after === null || id(row.after)) ||
        row.before === row.after ||
        (row.undoOf !== undefined && !id(row.undoOf))
      )
        return false;
      if (
        !validTimeAuditTools({
          id: "time-audit-tools",
          corrections: [{ eventKey: row.eventKey, categoryId: row.after || row.before }],
          goals: [],
        })
      )
        return false;
      ids.add(row.id);
    }
  }
  const events = new Set(),
    categories = new Set();
  return (
    value.corrections.every((c) => {
      if (
        !c ||
        typeof c.eventKey !== "string" ||
        c.eventKey.length > 1000 ||
        !id(c.categoryId) ||
        events.has(c.eventKey)
      )
        return false;
      try {
        const key = JSON.parse(c.eventKey);
        if (
          !Array.isArray(key) ||
          key.length !== 3 ||
          !key.every((v) => typeof v === "string") ||
          !["google", "outlook", "custom"].includes(key[0]) ||
          !key[2]
        )
          return false;
      } catch {
        return false;
      }
      events.add(c.eventKey);
      return true;
    }) &&
    value.goals.every((g) => {
      if (
        !g ||
        !id(g.categoryId) ||
        categories.has(g.categoryId) ||
        !Number.isInteger(g.minutes) ||
        g.minutes < 1 ||
        g.minutes > 10080 ||
        !["minimum", "maximum"].includes(g.kind)
      )
        return false;
      categories.add(g.categoryId);
      return true;
    })
  );
}
/** View-only annotation. Never send this clone to a provider or overwrite source events. */
export function correctedAuditEvents(
  events: DashboardEvent[],
  tools: TimeAuditToolsPreference,
  categories: TimeAuditCategory[],
) {
  const allowed = new Set(categories.map((c) => c.id)),
    corrections = new Map(tools.corrections.map((c) => [c.eventKey, c.categoryId]));
  return events.map((event) => {
    const categoryId = corrections.get(auditEventKey(event));
    return {
      ...event,
      auditCategoryId: categoryId && allowed.has(categoryId) ? categoryId : undefined,
    };
  });
}
export function setAuditCorrection(
  tools: TimeAuditToolsPreference,
  event: DashboardEvent,
  categoryId: string | null,
  now = new Date(),
) {
  if (!event.id) throw Error("This event has no stable identifier.");
  const eventKey = auditEventKey(event),
    corrections = tools.corrections.filter((c) => c.eventKey !== eventKey);
  if (categoryId) corrections.push({ eventKey, categoryId });
  const before = tools.corrections.find((c) => c.eventKey === eventKey)?.categoryId || null;
  if (before === categoryId) return tools;
  const history: AuditCorrectionHistory[] = [
    ...(tools.history || []),
    {
      id: crypto.randomUUID(),
      eventKey,
      title: (event.summary || "Untitled event").slice(0, 300),
      before,
      after: categoryId,
      at: now.toISOString(),
    },
  ].slice(-100);
  const next = { ...tools, corrections, history };
  if (!validTimeAuditTools(next)) throw Error("Too many corrections or invalid category.");
  return next;
}
export function auditReviewRows(
  events: DashboardEvent[],
  categories: TimeAuditCategory[],
  now: Date,
) {
  const seen = new Set<string>();
  return events
    .flatMap((event) => {
      const key = auditEventKey(event);
      if (seen.has(key)) return [];
      seen.add(key);
      const row = processEventForAudit(event, categories);
      if (
        !row ||
        !Number.isFinite(row.start.getTime()) ||
        !Number.isFinite(row.end.getTime()) ||
        row.start >= now
      )
        return [];
      const minutes = Math.max(
        0,
        (Math.min(row.end.getTime(), now.getTime()) - row.start.getTime()) / 60000,
      );
      return minutes ? [{ event, key, row, minutes }] : [];
    })
    .sort((a, b) => b.row.start.getTime() - a.row.start.getTime());
}
export function auditRuleImpact(
  events: DashboardEvent[],
  before: TimeAuditCategory[],
  after: TimeAuditCategory[],
  now: Date,
) {
  const changed = auditReviewRows(events, before, now).flatMap((item) => {
    const next = processEventForAudit(item.event, after);
    return next && next.category.id !== item.row.category.id
      ? [{ ...item, to: next.category }]
      : [];
  });
  return {
    changed,
    minutes: changed.reduce((sum, item) => sum + item.minutes, 0),
  };
}
export function auditWeekProgress(
  events: DashboardEvent[],
  categories: TimeAuditCategory[],
  now: Date,
) {
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - ((from.getDay() + 6) % 7));
  const minutes = new Map<string, number>();
  for (const item of auditReviewRows(events, categories, now)) {
    const elapsed =
      (Math.min(item.row.end.getTime(), now.getTime()) -
        Math.max(item.row.start.getTime(), from.getTime())) /
      60000;
    if (elapsed > 0)
      minutes.set(item.row.category.id, (minutes.get(item.row.category.id) || 0) + elapsed);
  }
  return { from, minutes };
}

/** Undo only the most recent unchanged correction for this identity. Never overwrite newer edits. */
export function canUndoAuditCorrection(
  tools: TimeAuditToolsPreference,
  entry: AuditCorrectionHistory,
) {
  const history = tools.history || [],
    last = history.filter((row) => row.eventKey === entry.eventKey).at(-1);
  return (
    !entry.undoOf &&
    last?.id === entry.id &&
    !history.some((row) => row.undoOf === entry.id) &&
    (tools.corrections.find((c) => c.eventKey === entry.eventKey)?.categoryId || null) ===
      entry.after
  );
}
export function undoAuditCorrection(
  tools: TimeAuditToolsPreference,
  id: string,
  now = new Date(),
): TimeAuditToolsPreference {
  const entry = tools.history?.find((row) => row.id === id);
  if (!entry || !canUndoAuditCorrection(tools, entry))
    throw Error("This correction changed later. Review the current event instead.");
  const corrections = tools.corrections.filter((row) => row.eventKey !== entry.eventKey);
  if (entry.before) corrections.push({ eventKey: entry.eventKey, categoryId: entry.before });
  const history: AuditCorrectionHistory[] = [
    ...(tools.history || []),
    {
      id: crypto.randomUUID(),
      eventKey: entry.eventKey,
      title: entry.title,
      before: entry.after,
      after: entry.before,
      at: now.toISOString(),
      undoOf: entry.id,
    },
  ].slice(-100);
  const next = { ...tools, corrections, history };
  if (!validTimeAuditTools(next)) throw Error("Could not validate correction history.");
  return next;
}
export function explainAuditMatch(event: DashboardEvent, categories: TimeAuditCategory[]) {
  const correction = categories.find((c) => c.id === event.auditCategoryId);
  if (correction)
    return `One-event correction → ${correction.name}. Keyword rules are bypassed for this event.`;
  const match = previewCategoryMatch(event.summary?.trim() || "Untitled Event", categories);
  return match.keyword
    ? `${match.category.matchMode === "exact-case" ? "Exact case-sensitive title" : match.category.wholeWordKeys?.some((k) => k.trim().toLowerCase() === match.keyword?.trim().toLowerCase()) ? "Whole-word keyword" : "Keyword"} “${match.keyword}” → ${match.category.name}. The first matching category wins.`
    : `No keyword matched → ${match.category.name} (fallback category).`;
}
export type AuditCoverageConfidence = {
  state: "complete" | "partial" | "unknown";
  label: string;
  detail: string;
  partial: boolean;
};
export function auditCoverageConfidence(input: {
  enrolled: boolean;
  loaded: boolean;
  error: string;
  count: number;
  coverage: { complete: boolean; catalogComplete: boolean; count: number } | null;
  supplemental: boolean;
}): AuditCoverageConfidence {
  if (input.error)
    return {
      state: "partial",
      label: "History read needs attention",
      detail:
        "Showing saved or recent events. Retry the history read before treating these totals as complete.",
      partial: true,
    };
  if (!input.loaded)
    return {
      state: "unknown",
      label: "Coverage not verified yet",
      detail:
        "History is still being read. Empty dates do not establish that no activity occurred.",
      partial: true,
    };
  if (!input.enrolled || !input.coverage)
    return {
      state: "unknown",
      label: "Recent or loaded events only",
      detail:
        "No complete archive coverage is reported. Recaps and targets can undercount your activity.",
      partial: true,
    };
  if (
    !input.coverage.complete ||
    !input.coverage.catalogComplete ||
    input.count < input.coverage.count
  )
    return {
      state: "partial",
      label: "Partial Google history",
      detail: `${input.count} of ${input.coverage.count} saved activity events loaded. Backfill or page loading is incomplete; empty dates are unverified.`,
      partial: true,
    };
  return {
    state: "complete",
    label: "Google archive fully loaded",
    detail: input.supplemental
      ? "Google archive coverage is complete. Other loaded calendars may have incomplete history."
      : "All saved Google activity events are loaded. This describes archive coverage, not guaranteed real-world activity or current availability.",
    partial: input.supplemental,
  };
}
export function weeklyAuditRecap(
  events: DashboardEvent[],
  categories: TimeAuditCategory[],
  now: Date,
  goals: AuditGoal[],
) {
  const current = auditWeekProgress(events, categories, now),
    previousStart = new Date(current.from),
    previousEnd = new Date(now);
  previousStart.setDate(previousStart.getDate() - 7);
  previousEnd.setDate(previousEnd.getDate() - 7);
  const previous = new Map<string, number>();
  for (const item of auditReviewRows(events, categories, now)) {
    const duration =
      (Math.min(item.row.end.getTime(), previousEnd.getTime()) -
        Math.max(item.row.start.getTime(), previousStart.getTime())) /
      60000;
    if (duration > 0)
      previous.set(item.row.category.id, (previous.get(item.row.category.id) || 0) + duration);
  }
  const changes = categories
    .map((category) => ({
      category,
      current: current.minutes.get(category.id) || 0,
      previous: previous.get(category.id) || 0,
      delta: (current.minutes.get(category.id) || 0) - (previous.get(category.id) || 0),
    }))
    .filter((row) => Math.abs(row.delta) >= 0.5)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const total = (values: Map<string, number>) =>
    Array.from(values.values()).reduce((a, b) => a + b, 0);
  const uncategorised = categories
    .filter((c) => c.id === "other" || c.name.toLowerCase() === "other")
    .reduce((sum, c) => sum + (current.minutes.get(c.id) || 0), 0);
  const targets = goals
    .filter((goal) => categories.some((c) => c.id === goal.categoryId))
    .map((goal) => ({ ...goal, actual: current.minutes.get(goal.categoryId) || 0 }));
  return {
    from: current.from,
    through: now,
    previousStart,
    previousEnd,
    total: total(current.minutes),
    previousTotal: total(previous),
    uncategorised,
    changes,
    targets,
  };
}

/** Group identical normalised titles; never infer that similar words mean the same activity. */
export function groupedAuditReview(rows: ReturnType<typeof auditReviewRows>) {
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = JSON.stringify([row.row.title.trim().toLowerCase(), row.row.category.id]);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return Array.from(groups.values()).sort((a, b) => b.length - a.length);
}
export function auditTargetPacing(goal: AuditGoal, actual: number, now: Date) {
  const days = 7 - ((now.getDay() + 6) % 7),
    remaining = Math.max(0, goal.minutes - actual);
  return {
    days,
    remaining,
    perDay: goal.kind === "maximum" ? Math.floor(remaining / days) : Math.ceil(remaining / days),
    over: Math.max(0, actual - goal.minutes),
  };
}

export function auditTitleConflicts(title: string, categories: TimeAuditCategory[]) {
  return categories.flatMap((category) => {
    const match = previewCategoryMatch(title, [category]);
    return match.keyword ? [{ category, keyword: match.keyword }] : [];
  });
}
