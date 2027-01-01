import { isHolidayOrBirthday } from "@/lib/timeAuditExclusions";
export { isHolidayOrBirthday } from "@/lib/timeAuditExclusions";
import { csvTextCell } from "@/lib/csv";
import { accountStorageKey, writeBrowserStorage } from "@/lib/accountStorage";
import { DashboardEvent, TimeAuditCategory, AuditedEvent } from "@/types/dashboard";

/** Combined category lists explicitly supplied by the workspace owner. */
export const DEFAULT_TIME_AUDIT_CATEGORIES: TimeAuditCategory[] = [
  { id: "mf360", name: "MF360", color: "#0D9488", keys: ["mf360"] },
  { id: "instaa", name: "INSTAA", color: "#DB2777", keys: ["INSTAA"], matchMode: "exact-case" },
  {
    id: "projects",
    name: "Projects",
    color: "#0891B2",
    keys: [
      "chaptapp",
      "flutter - expense tracker",
      "flutter expense tracker",
      "real-time stock market app",
      "real time stock market app",
      "subscription-management-app",
      "subscription management app",
      "lms saas app",
      "full stack systems architecture webapp",
      "sweet bite",
      "go - cli",
      "go cli",
      "feasto",
      "real estate app",
      "zonomo",
      "drivora",
      "expo ecommerce app",
      "expo e-commerce app",
      "mfapi fetch",
    ],
  },
  {
    id: "sleep",
    name: "Sleep",
    color: "#534AB7",
    keys: ["sleep", "slee", "sle"],
  },
  {
    id: "typing",
    name: "Typing / Journaling",
    color: "#9B59B6",
    keys: ["typing", "journal", "notes"],
  },
  {
    id: "social",
    name: "Social Media",
    color: "#D85A30",
    keys: [
      "instaa",
      "instagram",
      "youtube",
      "candy crush",
      "coc",
      "bgmi",
      "gaming",
      "chit chat",
      "bakchodi",
      "roaming",
      "timepass",
      "time pass",
      "reels",
      "twitter",
      "reddit",
    ],
  },
  {
    id: "study_work",
    name: "Study / Work",
    color: "#1D9E75",
    keys: [
      "cset",
      "assignment",
      "project",
      "course",
      "coursera",
      "codechef",
      "leetcode",
      "web dev",
      "wavechat",
      "nlp",
      "soft computing",
      "career skills",
      "ieee",
      "dcc",
      "placement",
      "fastapi",
      "roomify",
      "mf360",
      "codigo",
      "latest",
      "nptel",
      "hackathon",
      "contest",
      "linkedin",
      "certificate",
      "routino",
      "building",
    ],
  },
  {
    id: "entertainment",
    name: "Entertainment",
    color: "#378ADD",
    keys: ["movie", "series", "cinema", "watch", "netflix", "hotstar", "i'm game movie"],
  },
  {
    id: "routine",
    name: "Daily Routine",
    color: "#BA7517",
    keys: [
      "bath",
      "freshup",
      "fresh up",
      "laundry",
      "sorting",
      "vc w",
      "call w",
      "utensil",
      "face wash",
      "acne",
      "ance cream",
      "oil",
      "trim",
      "haircut",
      "head bath",
    ],
  },
  {
    id: "food",
    name: "Food & meals",
    color: "#E89B45",
    keys: [
      "fish",
      "soup",
      "chicken",
      "breakfast",
      "lunch",
      "dinner",
      "snack",
      "meal",
      "food",
      "maggi",
      "biryani",
      "chai",
      "coffee",
      "cooking",
    ],
  },
  {
    id: "travel",
    name: "Travel / Outings",
    color: "#888780",
    keys: [
      "manali",
      "train",
      "travel",
      "trip",
      "ndls",
      "mas",
      "bus",
      "outing",
      "roaming around",
      "cab",
      "metro",
      "airport",
      "station",
      "central",
      "gate",
    ],
  },
  {
    id: "gaming",
    name: "Games / Gaming",
    color: "#E11D48",
    keys: [
      "coc",
      "clash of clans",
      "bgmi",
      "pubg",
      "games",
      "game",
      "gaming",
      "candy crush",
      "chess",
      "valorant",
      "fifa",
      "gta",
      "minecraft",
      "free fire",
      "call of duty",
      "cod",
      "steam",
      "playstation",
    ],
  },
  {
    id: "josh_talks",
    name: "Josh Talks",
    color: "#2563EB",
    keys: ["joshtalks", "josh talks", "josh talk", "josh-talks"],
  },
  { id: "isac", name: "ISAC", color: "#7C3AED", keys: ["isac"] },
  {
    id: "other",
    name: "Other",
    color: "#D4537E",
    keys: [],
  },
];

export const TIME_AUDIT_STORAGE_KEY = "routino_time_audit_categories_v2";

/** Append missing keywords within each category; never move cross-category matches. */
export function combineTimeAuditCategories(saved: TimeAuditCategory[]): TimeAuditCategory[] {
  const result = saved.map((category) => ({ ...category, keys: [...category.keys] }));
  for (const required of DEFAULT_TIME_AUDIT_CATEGORIES) {
    const existing = result.find(
      (category) =>
        category.id === required.id || category.name.toLowerCase() === required.name.toLowerCase(),
    );
    if (existing) {
      const known = new Set(existing.keys.map((key) => key.trim().toLowerCase()));
      for (const key of required.keys)
        if (!known.has(key.toLowerCase())) {
          existing.keys.push(key);
          known.add(key.toLowerCase());
        }
    } else {
      const index = result.findIndex((category) => category.id === "other");
      result.splice(
        ["projects", "instaa", "mf360"].includes(required.id)
          ? 0
          : index < 0
            ? result.length
            : index,
        0,
        { ...required, keys: [...required.keys] },
      );
    }
  }
  return result;
}

/** Move meal keywords to Food without changing unrelated rules or their order. */
export function withFoodCategory(saved: TimeAuditCategory[]): TimeAuditCategory[] {
  const defaults = DEFAULT_TIME_AUDIT_CATEGORIES.find((category) => category.id === "food")!;
  const food = saved.find(
    (category) => category.id === "food" || category.name.toLowerCase() === "food & meals",
  );
  const normalize = (key: string) => key.trim().toLowerCase();
  const mealKeys = new Set([...defaults.keys, ...(food?.keys || [])].map(normalize));
  const moved = saved
    .filter((category) => category !== food)
    .flatMap((category) => category.keys.filter((key) => mealKeys.has(normalize(key))));
  const keys = [...(food?.keys || defaults.keys)];
  for (const key of moved)
    if (!keys.some((existing) => normalize(existing) === normalize(key))) keys.push(key);
  let changed = !food || keys.length !== food.keys.length;
  const result = saved.map((category) => {
    if (category === food)
      return keys.length === category.keys.length ? category : { ...category, keys };
    const remaining = category.keys.filter((key) => !mealKeys.has(normalize(key)));
    if (remaining.length === category.keys.length) return category;
    changed = true;
    return { ...category, keys: remaining };
  });
  if (!food) {
    const other = result.findIndex((category) => category.id === "other");
    result.splice(other < 0 ? result.length : other, 0, { ...defaults, keys });
  }
  return changed ? result : saved;
}

/** Add Josh Talks once without altering existing categories, priority or explicit edits. */
export function withJoshTalksCategory(saved: TimeAuditCategory[]): TimeAuditCategory[] {
  if (
    saved.some(
      (category) =>
        category.id === "josh_talks" ||
        category.name.toLowerCase().replace(/[\s-]/g, "") === "joshtalks",
    )
  )
    return saved;
  if (saved.length >= 100) return saved;
  const category = DEFAULT_TIME_AUDIT_CATEGORIES.find((item) => item.id === "josh_talks")!;
  const result = [...saved];
  const other = result.findIndex(
    (item) => item.id === "other" || item.name.toLowerCase() === "other",
  );
  result.splice(other < 0 ? result.length : other, 0, { ...category, keys: [...category.keys] });
  return result;
}

/** Specific project names precede general matches; existing rules keep their relative order. */
export function withProjectsCategory(saved: TimeAuditCategory[]): TimeAuditCategory[] {
  if (
    saved.some(
      (category) =>
        category.id === "projects" ||
        ["project", "projects"].includes(category.name.trim().toLowerCase()),
    )
  )
    return saved;
  if (saved.length >= 100) return saved;
  const category = DEFAULT_TIME_AUDIT_CATEGORIES.find((item) => item.id === "projects")!;
  return [{ ...category, keys: [...category.keys] }, ...saved];
}

/** Uppercase-only title rule is additive; preserve all existing category definitions. */
export function withInstaaCategory(saved: TimeAuditCategory[]): TimeAuditCategory[] {
  if (
    saved.some((category) => category.id === "instaa" || category.name.trim() === "INSTAA") ||
    saved.length >= 100
  )
    return saved;
  const category = DEFAULT_TIME_AUDIT_CATEGORIES.find((item) => item.id === "instaa")!;
  return [{ ...category, keys: [...category.keys] }, ...saved];
}

/** Add ISAC without replacing existing custom category definitions. */
export function withIsacCategory(saved: TimeAuditCategory[]): TimeAuditCategory[] {
  if (
    saved.some(
      (category) => category.id === "isac" || category.name.trim().toLowerCase() === "isac",
    ) ||
    saved.length >= 100
  )
    return saved;
  const category = DEFAULT_TIME_AUDIT_CATEGORIES.find((item) => item.id === "isac")!;
  const result = [...saved];
  const other = result.findIndex(
    (item) => item.id === "other" || item.name.toLowerCase() === "other",
  );
  result.splice(other < 0 ? result.length : other, 0, { ...category, keys: [...category.keys] });
  return result;
}

/** Give MF360 its own category before broader rules without deleting their keywords. */
export function withMf360Category(saved: TimeAuditCategory[]): TimeAuditCategory[] {
  if (
    saved.some(
      (category) => category.id === "mf360" || category.name.trim().toLowerCase() === "mf360",
    ) ||
    saved.length >= 100
  )
    return saved;
  const category = DEFAULT_TIME_AUDIT_CATEGORIES.find((item) => item.id === "mf360")!;
  return [{ ...category, keys: [...category.keys] }, ...saved];
}

/** Add editable review suggestions after existing rules, preserving their priority. */
export function withReviewSuggestedCategories(saved: TimeAuditCategory[]): TimeAuditCategory[] {
  const aliases: Record<string, string[]> = {
    career_search: ["career / job search", "career search", "job search"],
    health_medical: ["health & fitness", "health and fitness", "health / medical"],
    household: ["household chores", "home chores"],
    technology: ["tech", "devices & technology", "computer technology"],
    commutes_errands: ["family & errands", "family and errands", "errands"],
    family_social: ["family & social", "family / social", "family and social"],
    renewal_admin: ["renewals / admin", "renewals and admin", "renewals"],
  };
  const suggestions: TimeAuditCategory[] = [
    {
      id: "career_search",
      name: "Career / Job Search",
      color: "#2563EB",
      keys: [
        "interview",
        "resume tailoring",
        "communication assessment",
        "job application",
        "career fair",
      ],
    },
    {
      id: "health_medical",
      name: "Health / Medical",
      color: "#DC5263",
      keys: ["hospital visit", "hospital", "medical appointment", "doctor appointment", "accident"],
    },
    {
      id: "household",
      name: "Household",
      color: "#B7791F",
      keys: [
        "balcony cleaning",
        "dish washing",
        "washing dishes",
        "house cleaning",
        "grinding rice",
        "cupboard fitting",
        "housework",
      ],
    },
    {
      id: "technology",
      name: "Technology",
      color: "#475569",
      keys: [
        "codex access",
        "implementing codex",
        "mac storage",
        "storage reviewing",
        "software installation",
      ],
    },
    {
      id: "commutes_errands",
      name: "Commutes / Errands",
      color: "#64748B",
      keys: ["on the way", "center entry", "center going", "commute", "mall", "stores"],
      wholeWordKeys: ["mall", "stores"],
    },
    {
      id: "family_social",
      name: "Social / Family",
      color: "#C0267E",
      keys: [
        "house",
        "visiting home",
        "akka",
        "cousins",
        "family visit",
        "christmas party",
        "playing w",
      ],
      wholeWordKeys: ["house", "akka", "cousins"],
    },
    {
      id: "renewal_admin",
      name: "Renewals / Admin",
      color: "#8B5CF6",
      keys: ["review renewal", "renewal reminder", "renewal review"],
    },
  ];
  const missing = suggestions.filter(
    (suggestion) =>
      !saved.some(
        (category) =>
          category.id === suggestion.id ||
          category.name.trim().toLowerCase() === suggestion.name.toLowerCase() ||
          aliases[suggestion.id]?.includes(category.name.trim().toLowerCase()),
      ),
  );
  if (!missing.length || saved.length + missing.length > 100) return saved;
  const result = saved.map((category) => ({ ...category, keys: [...category.keys] }));
  // Extend familiar categories once during this migration. Subsequent edits remain intact.
  for (const [id, keys] of [
    ["food", ["shawarma"]],
    ["entertainment", ["ua13+", "ua16+", "ua 13+", "ua 16+"]],
  ] as const) {
    const category = result.find((item) => item.id === id && item.matchMode !== "exact-case");
    if (!category) continue;
    for (const key of keys)
      if (
        category.keys.length < 500 &&
        !category.keys.some((existing) => existing.toLowerCase() === key)
      )
        category.keys.push(key);
  }
  const other = result.findIndex(
    (category) => category.id === "other" || category.name.toLowerCase() === "other",
  );
  result.splice(
    other < 0 ? result.length : other,
    0,
    ...missing.map((category) => ({
      ...category,
      keys: [...category.keys],
      ...(category.wholeWordKeys ? { wholeWordKeys: [...category.wholeWordKeys] } : {}),
    })),
  );
  return result;
}

/** One-time expansion for recurring titles. Existing rules retain their priority. */
export function withExtendedReviewSuggestions(saved: TimeAuditCategory[]): TimeAuditCategory[] {
  const base = withReviewSuggestedCategories(saved);
  const additions: Record<string, string[]> = {
    health_medical: [
      "discharged",
      "ward shifted",
      "ward transfer",
      "dandruff",
      "yoga practice",
      "yogo pract",
    ],
    household: [
      "car washing",
      "clothes draining",
      "washing clothes",
      "room self cleaning",
      "drawer cleaning",
    ],
    technology: [
      "claude code",
      "airpods",
      "macbook",
      "iphone",
      "pendrive",
      "apple care",
      "pc cleaning",
      "build update",
      "sd card cleanup",
      "camera cleanup",
      "video edit",
    ],
    study_work: [
      "generative ai",
      "large language models",
      "green computing",
      "qa test help",
      "ppt help",
      "qa exam",
    ],
    commutes_errands: [
      "school pickup",
      "school pick up",
      "drop off",
      "thatha drop",
      "resort opening",
      "car driving",
      "car service",
      "shop w thatha",
      "office for courier",
    ],
    career_search: ["shortlisted"],
    family_social: ["wedding", "anna engagement"],
    food: [
      "provision items",
      "grocery shopping",
      "cocunut rice",
      "coconut rice",
      "rose milk",
      "momos",
      "chocos",
    ],
    social: ["chat chit", "chit chit", "reel edit"],
    entertainment: ["episode", "india’s got latent", "india's got latent"],
    renewal_admin: ["reverting back replies", "reviewing & reverting"],
  };
  const aliases: Record<string, string[]> = {
    health_medical: ["health & fitness", "health and fitness", "health / medical"],
    household: ["household chores", "home chores"],
    technology: ["tech", "devices & technology", "computer technology"],
    commutes_errands: ["family & errands", "family and errands", "errands"],
    family_social: ["family & social", "family / social", "family and social"],
    food: ["food & meals", "food and meals"],
    social: ["social media"],
    study_work: ["study / work", "study and work", "education"],
  };
  return base.map((category) => {
    const name = category.name.trim().toLowerCase();
    const group = additions[category.id]
      ? category.id
      : Object.keys(aliases).find((id) => aliases[id].includes(name));
    if (category.matchMode === "exact-case" || !group) return category;
    const known = new Set(category.keys.map((key) => key.trim().toLowerCase()));
    const keys = [...category.keys];
    for (const key of additions[group])
      if (keys.length < 500 && !known.has(key)) {
        keys.push(key);
        known.add(key);
      }
    return keys.length === category.keys.length ? category : { ...category, keys };
  });
}

export function loadSavedCategories(account: string | null = null): TimeAuditCategory[] {
  if (typeof window === "undefined") return DEFAULT_TIME_AUDIT_CATEGORIES;
  try {
    let raw = localStorage.getItem(accountStorageKey(TIME_AUDIT_STORAGE_KEY, account));
    if (!raw) {
      // Only the previously verified owner can adopt legacy preferences; originals stay intact.
      const owner =
        localStorage.getItem("routino_legacy_cache_owner") ||
        localStorage.getItem("routino_verified_workspace_account");
      if (account && owner?.toLowerCase() === account.toLowerCase())
        raw =
          localStorage.getItem(TIME_AUDIT_STORAGE_KEY) ||
          localStorage.getItem("routino_time_audit_categories_v1");
    }
    if (!raw) return DEFAULT_TIME_AUDIT_CATEGORIES;
    const parsed = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length > 0 &&
      parsed.every(
        (category) =>
          category &&
          typeof category.id === "string" &&
          typeof category.name === "string" &&
          typeof category.color === "string" &&
          Array.isArray(category.keys) &&
          category.keys.every((key: unknown) => typeof key === "string"),
      )
    ) {
      const migrationKey = `${accountStorageKey(TIME_AUDIT_STORAGE_KEY, account)}:combined-lists-v1`;
      if (localStorage.getItem(migrationKey)) return parsed;
      const combined = combineTimeAuditCategories(parsed);
      // Preserve the original bytes before the one-time, explicitly requested union.
      const backupKey = `${migrationKey}:original`;
      try {
        if (!localStorage.getItem(backupKey)) writeBrowserStorage(backupKey, raw);
        writeBrowserStorage(
          accountStorageKey(TIME_AUDIT_STORAGE_KEY, account),
          JSON.stringify(combined),
        );
        writeBrowserStorage(migrationKey, "1");
      } catch {
        /* Keep original copies and show the storage failure warning. */
      }
      return combined;
    }
  } catch {
    // fallback
  }
  return DEFAULT_TIME_AUDIT_CATEGORIES;
}

export function saveCategories(
  categories: TimeAuditCategory[],
  account: string | null = null,
): void {
  if (typeof window === "undefined") return;
  try {
    const key = accountStorageKey(TIME_AUDIT_STORAGE_KEY, account);
    writeBrowserStorage(key, JSON.stringify(categories));
    writeBrowserStorage(`${key}:combined-lists-v1`, "1");
  } catch {
    // ignore
  }
}

export function previewCategoryMatch(
  title: string,
  categories: TimeAuditCategory[],
): { category: TimeAuditCategory; keyword: string | null } {
  const t = (title || "").toLowerCase();
  for (const cat of categories) {
    if (cat.id === "other" || cat.name === "Other") continue;
    const wholeWords = cat.wholeWordKeys?.length
      ? new Set(cat.wholeWordKeys.map((key) => key.trim().toLowerCase()))
      : undefined;
    const keyword = cat.keys.find((k) => {
      if (!k) return false;
      if (cat.matchMode === "exact-case") return title.trim() === k.trim();
      const lk = k.toLowerCase().trim();
      if (!lk) return false;
      // If keyword is 3 chars or fewer (e.g. 'coc', 'sle', 'cod', 'gta', 'bus'), match with word boundary
      if (lk.length <= 3 || wholeWords?.has(lk)) {
        const literal = lk.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(`(^|[^a-z0-9])${literal}([^a-z0-9]|$)`, "i");
        return regex.test(t);
      }
      return t.includes(lk);
    });
    if (keyword !== undefined) return { category: cat, keyword };
  }
  const otherCat = categories.find((c) => c.id === "other" || c.name.toLowerCase() === "other");
  return {
    keyword: null,
    category: otherCat ||
      categories[categories.length - 1] || {
        id: "other",
        name: "Other",
        color: "#D4537E",
        keys: [],
      },
  };
}

export function categorizeEventTitle(
  title: string,
  categories: TimeAuditCategory[],
): TimeAuditCategory {
  return previewCategoryMatch(title, categories).category;
}

export function processEventForAudit(
  event: DashboardEvent,
  categories: TimeAuditCategory[],
): AuditedEvent | null {
  const startRaw = event.start?.dateTime ?? event.start?.date;
  const endRaw = event.end?.dateTime ?? event.end?.date;
  if (!startRaw || !endRaw) return null;

  const isAllDay = !event.start?.dateTime && Boolean(event.start?.date);
  const title = event.summary?.trim() || "Untitled Event";
  const calendarName = event.calendarSummary || "Google Calendar";

  // Filter out holidays, birthdays, and all-day non-activity events
  if (isHolidayOrBirthday(title, calendarName, isAllDay)) {
    return null;
  }

  const startDate = new Date(startRaw);
  const endDate = new Date(endRaw);

  const diffMs = endDate.getTime() - startDate.getTime();
  const durationMinutes = Math.round(diffMs / (1000 * 60));

  if (durationMinutes <= 0) return null;

  const category =
    categories.find((category) => category.id === event.auditCategoryId) ||
    categorizeEventTitle(title, categories);

  return {
    id: `${event.calendarId || event.source || "custom"}:${event.id}`,
    title,
    start: startDate,
    end: endDate,
    durationMinutes,
    category,
    calendarName,
    isAllDay: false,
  };
}

export function formatMinutes(minutes: number): string {
  if (!minutes || minutes <= 0) return "0m";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatHoursDecimal(minutes: number): string {
  return (Math.round((minutes / 60) * 10) / 10).toFixed(1) + "h";
}

export function generateAuditCSV(events: AuditedEvent[]): string {
  const headers = [
    "Title",
    "Date",
    "Start Time",
    "End Time",
    "Duration (Mins)",
    "Duration (Hours)",
    "Category",
    "Calendar",
  ];

  const escapeCell = (value: string | number) =>
    typeof value === "number" ? `"${value}"` : csvTextCell(value);

  const rows = events.map((ev) => {
    const dateStr = ev.start.toLocaleDateString("en-CA"); // YYYY-MM-DD
    const startTimeStr = ev.isAllDay
      ? "All Day"
      : ev.start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const endTimeStr = ev.isAllDay
      ? "All Day"
      : ev.end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    return [
      escapeCell(ev.title),
      escapeCell(dateStr),
      escapeCell(startTimeStr),
      escapeCell(endTimeStr),
      escapeCell(ev.durationMinutes),
      escapeCell(formatMinutes(ev.durationMinutes)),
      escapeCell(ev.category.name),
      escapeCell(ev.calendarName || "Calendar"),
    ].join(",");
  });

  return [headers.join(","), ...rows].join("\n");
}

export const CLEAN_GOOGLE_APPS_SCRIPT = `/**
 * Google Apps Script for Calendar → Google Sheets Sync & Time Audit
 *
 * Optional recent-data Sheets export only. Routino full history uses its database archive.
 * This export does not control archive coverage or checkpoints.
 * Setup Instructions:
 * 1. Open Google Sheets (create a blank spreadsheet)
 * 2. Click "Extensions" → "Apps Script"
 * 3. Replace all code in Code.gs with this script
 * 4. Click "Save" and then click "Run" -> runAll
 * 5. Authorize permissions when prompted
 * 6. (Optional) Set up an automated daily trigger via Triggers (Alarm Icon)
 */

const CONFIG = {
  SHEET_NAME: "Calendar Events",
  TIME_RANGE_DAYS: 90, // Past 90 days (fast & stays within Apps Script 6-min limit)
  MAX_EVENTS: 5000,
  TIMEZONE: "GMT+5:30", // Change if needed (e.g. Session.getScriptTimeZone())
};

const CATEGORY_CONFIG = {
  "Sleep": {
    color: "#534AB7",
    keys: ["sleep", "slee", "sle"]
  },
  "Typing / Journaling": {
    color: "#9B59B6",
    keys: ["typing", "journal", "notes"]
  },
  "Social Media": {
    color: "#D85A30",
    keys: ["instaa", "instagram", "youtube", "chit chat", "bakchodi", "roaming", "timepass", "time pass", "reels"]
  },
  "Games / Gaming": {
    color: "#E11D48",
    keys: ["coc", "clash of clans", "bgmi", "pubg", "games", "game", "gaming", "candy crush", "chess", "valorant", "fifa", "gta", "minecraft", "free fire", "cod", "steam"]
  },
  "Study / Work": {
    color: "#1D9E75",
    keys: ["cset", "assignment", "project", "course", "coursera", "codechef", "leetcode", "web dev", "wavechat", "nlp", "soft computing", "career skills", "ieee", "dcc", "placement", "fastapi", "roomify", "mf360", "codigo", "latest", "nptel", "hackathon", "contest", "linkedin", "certificate"]
  },
  "Entertainment": {
    color: "#378ADD",
    keys: ["movie", "series", "cinema", "watch", "netflix", "hotstar"]
  },
  "Daily Routine": {
    color: "#BA7517",
    keys: ["bath", "freshup", "fresh up", "laundry", "sorting", "vc w", "call w", "utensil", "face wash", "acne", "ance cream", "oil", "trim", "haircut", "head bath"]
  },
  "Food & meals": {
    color: "#E89B45",
    keys: ["fish", "soup", "chicken", "breakfast", "lunch", "dinner", "snack", "meal", "food", "maggi", "biryani", "chai", "coffee", "cooking"]
  },
  "Travel / Outings": {
    color: "#888780",
    keys: ["manali", "train", "travel", "trip", "ndls", "mas", "bus", "outing", "roaming around", "cab", "metro", "airport", "station", "central", "gate"]
  },
  "Other": {
    color: "#D4537E",
    keys: []
  }
};

function runAll() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let dataSheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!dataSheet) dataSheet = ss.insertSheet(CONFIG.SHEET_NAME);

  const now = new Date();
  const past = new Date();
  past.setDate(now.getDate() - CONFIG.TIME_RANGE_DAYS);

  const allCalendars = CalendarApp.getAllCalendars();
  const rows = [["Title", "Date", "Start", "End", "Minutes", "Hours", "Category", "Calendar"]];

  const tz = CONFIG.TIMEZONE || Session.getScriptTimeZone();

  for (let cal of allCalendars) {
    const events = cal.getEvents(past, now, { max: CONFIG.MAX_EVENTS });
    events.forEach(e => {
      if (!e.isAllDayEvent()) {
        const start = e.getStartTime();
        const end = e.getEndTime();
        const diff = Math.round((end - start) / (1000 * 60));
        if (diff <= 0) return;

        const title = e.getTitle() || "Untitled";
        const calName = cal.getName() || "";
        const lowerTitle = title.toLowerCase();
        const lowerCal = calName.toLowerCase();

        // Skip holidays and birthdays
        if (
          lowerTitle.includes("birthday") ||
          lowerTitle.includes("b'day") ||
          lowerTitle.includes("bday") ||
          lowerTitle.includes("holiday") ||
          lowerCal.includes("birthday") ||
          lowerCal.includes("holiday")
        ) {
          return;
        }

        const cat = matchCategory(title);

        rows.push([
          title,
          Utilities.formatDate(start, tz, "yyyy-MM-dd"),
          Utilities.formatDate(start, tz, "hh:mm a"),
          Utilities.formatDate(end, tz, "hh:mm a"),
          diff,
          Math.floor(diff / 60) + "h " + (diff % 60) + "m",
          cat,
          cal.getName()
        ]);
      }
    });
  }

  dataSheet.clear();
  dataSheet.getRange(1, 1, rows.length, rows[0].length).setNumberFormat('@STRING@');
  dataSheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  SpreadsheetApp.flush();

  // Summary & Categories
  const stats = {};
  const categories = {};
  Object.keys(CATEGORY_CONFIG).forEach(cat => categories[cat] = 0);
  let totalMins = 0;

  for (let i = 1; i < rows.length; i++) {
    const title = rows[i][0];
    const mins = Number(rows[i][4]);
    const cat = rows[i][6];

    stats[title] = (stats[title] || 0) + mins;
    categories[cat] = (categories[cat] || 0) + mins;
    totalMins += mins;
  }

  // Summary Sheet
  const summaryData = [["Activity", "Total Time", "%"]];
  Object.keys(stats).sort((a, b) => stats[b] - stats[a]).forEach(key => {
    const p = totalMins > 0 ? ((stats[key] / totalMins) * 100).toFixed(1) + "%" : "0%";
    const h = Math.floor(stats[key] / 60);
    const m = stats[key] % 60;
    summaryData.push([key, h + "h " + m + "m", p]);
  });

  let summarySheet = ss.getSheetByName("📊 Summary");
  if (!summarySheet) summarySheet = ss.insertSheet("📊 Summary");
  summarySheet.clear();
  summarySheet.getRange(1, 1, summaryData.length, 3).setValues(summaryData);

  // Dashboard Sheet & Charts
  buildDashboard(ss, stats, categories, totalMins);

  SpreadsheetApp.getUi().alert("✅ Synced " + (rows.length - 1) + " events across " + allCalendars.length + " calendars.");
}

function matchCategory(title) {
  const t = (title || "").toLowerCase();
  for (const [cat, cfg] of Object.entries(CATEGORY_CONFIG)) {
    if (cat === "Other") continue;
    if (cfg.keys.some(k => t.includes(k))) return cat;
  }
  return "Other";
}

function buildDashboard(ss, stats, categories, totalMins) {
  let chartData = ss.getSheetByName("_chart_data");
  if (!chartData) chartData = ss.insertSheet("_chart_data");
  chartData.clear();
  chartData.hideSheet();

  // Top 15 activities data
  chartData.getRange(1, 1, 1, 2).setValues([["Activity", "Hours"]]);
  const sorted = Object.entries(stats).sort((a, b) => b[1] - a[1]).slice(0, 15);
  sorted.forEach(([title, mins], i) => {
    chartData.getRange(i + 2, 1, 1, 2).setValues([[title, Math.round((mins / 60) * 10) / 10]]);
  });

  // Category data
  chartData.getRange(18, 1, 1, 2).setValues([["Category", "Hours"]]);
  Object.entries(categories).forEach(([cat, mins], i) => {
    chartData.getRange(19 + i, 1, 1, 2).setValues([[cat, Math.round(mins / 60)]]);
  });

  // Dashboard UI sheet
  let dash = ss.getSheetByName("📈 Dashboard");
  if (!dash) dash = ss.insertSheet("📈 Dashboard");
  dash.clear();
  dash.getCharts().forEach(c => dash.removeChart(c));

  // Top 15 Bar Chart
  const barChart = dash.newChart()
    .setChartType(Charts.ChartType.BAR)
    .addRange(chartData.getRange(1, 1, sorted.length + 1, 2))
    .setPosition(1, 1, 0, 0)
    .setOption("title", "Top 15 Activities by Hours")
    .setOption("hAxis.title", "Hours")
    .setOption("legend", { position: "none" })
    .setOption("width", 620)
    .setOption("height", 460)
    .setOption("colors", ["#534AB7"])
    .build();
  dash.insertChart(barChart);

  // Category Pie/Donut Chart
  const pieColors = Object.values(CATEGORY_CONFIG).map(c => c.color);
  const pieChart = dash.newChart()
    .setChartType(Charts.ChartType.PIE)
    .addRange(chartData.getRange(18, 1, Object.keys(categories).length + 1, 2))
    .setPosition(1, 10, 0, 0)
    .setOption("title", "Time by Category")
    .setOption("pieHole", 0.4)
    .setOption("width", 460)
    .setOption("height", 460)
    .setOption("colors", pieColors)
    .build();
  dash.insertChart(pieChart);

  // Category Summary Table
  dash.getRange(1, 17, 1, 3).setValues([["Category", "Hours", "%"]]);
  dash.getRange(1, 17, 1, 3).setFontWeight("bold");
  dash.getRange(1, 17, 1, 3).setBackground("#222222");
  dash.getRange(1, 17, 1, 3).setFontColor("#ffffff");
  dash.getRange(1, 17, 1, 3).setHorizontalAlignment("center");

  Object.entries(categories).forEach(([cat, mins], i) => {
    const hrs = Math.round(mins / 60);
    const pct = totalMins > 0 ? ((mins / totalMins) * 100).toFixed(1) + "%" : "0%";
    const row = i + 2;
    const color = CATEGORY_CONFIG[cat].color;

    dash.getRange(row, 17, 1, 3).setValues([[cat, hrs + "h", pct]]);
    dash.getRange(row, 17).setBackground(color);
    dash.getRange(row, 17).setFontColor("#ffffff");
    dash.getRange(row, 17).setFontWeight("bold");
    dash.getRange(row, 18, 1, 2).setHorizontalAlignment("center");
    dash.getRange(row, 18, 1, 2).setBackground("#f8f8f8");
  });

  dash.setColumnWidth(17, 180);
  dash.setColumnWidth(18, 80);
  dash.setColumnWidth(19, 70);

  // Keywords Table
  const keyTableStartRow = Object.keys(categories).length + 4;
  dash.getRange(keyTableStartRow, 17, 1, 2).setValues([["Category", "Keywords"]]);
  dash.getRange(keyTableStartRow, 17, 1, 2).setFontWeight("bold");
  dash.getRange(keyTableStartRow, 17, 1, 2).setBackground("#222222");
  dash.getRange(keyTableStartRow, 17, 1, 2).setFontColor("#ffffff");

  Object.entries(CATEGORY_CONFIG).forEach(([cat, cfg], i) => {
    const row = keyTableStartRow + i + 1;
    const keywordStr = cfg.keys.length > 0 ? cfg.keys.join(", ") : "everything else";

    dash.getRange(row, 17, 1, 2).setValues([[cat, keywordStr]]);
    dash.getRange(row, 17).setBackground(cfg.color);
    dash.getRange(row, 17).setFontColor("#ffffff");
    dash.getRange(row, 17).setFontWeight("bold");
    dash.getRange(row, 18).setWrap(true);
    dash.getRange(row, 18).setBackground("#f8f8f8");
    dash.setRowHeight(row, 44);
  });

  dash.setColumnWidth(18, 420);
  dash.activate();
}
`;
