export type ReleaseDetailGroup = { title: string; items: string[] };
// Plain-language reading guides. The original milestone text remains available
// as full notes and in search, so historical detail is never discarded.
const guides: Record<string, ReleaseDetailGroup[]> = {
  "2027-01-01-sync-center-accessibility": [
    {
      title: "Keyboard and screen readers",
      items: [
        "The Sync Center button announces that it opens a dialog and whether it is expanded.",
        "Data health has a named region. The restore drill uses its Choose backup file button to open the file picker.",
      ],
    },
  ],
  "2027-01-01-sync-troubleshooting-guide": [
    {
      title: "Read the current status",
      items: [
        "See whether the browser is signed in, paused by quota, still syncing or reporting a save error.",
        "The guide reads existing status and does not start a request or change records.",
      ],
    },
    {
      title: "Use the existing recovery controls",
      items: [
        "Keep browser storage while changes are pending; resolve quota pauses and conflicts through the existing Sync Center controls.",
        "Device reports older than five minutes can be stale when a browser is closed, hidden or offline.",
        "A local restore drill checks a file but does not prove database restoration.",
      ],
    },
  ],
  "2027-01-01-backup-verification-history": [
    {
      title: "Local history",
      items: [
        "See the ten latest successful file checks for this account in this browser.",
        "Entries include file and preview metadata only; backup contents are not saved.",
      ],
    },
    {
      title: "Honest results",
      items: [
        "A failed local history write is reported even when file validation passed.",
        "History is not synced to other devices and does not verify a database restore.",
      ],
    },
  ],
  "2027-01-01-device-handoff-checklist": [
    {
      title: "Before leaving the current device",
      items: [
        "Check that the core queue is clear and a core save is confirmed.",
        "Check that tracker sync reports a database-confirmed save.",
      ],
    },
    {
      title: "Continue on another device",
      items: [
        "Sign in to the same account and wait for core and tracker sync to report success.",
        "Pending, unreadable, saving, failed and local-only states are not marked ready; the checklist does not start sync.",
      ],
    },
  ],
  "2027-01-01-local-backup-restore-drill": [
    {
      title: "Local validation",
      items: [
        "Check the file’s supported workspace fields with the same validation as Restore Workspace.",
        "Preview add, remove, change, reorder and unchanged counts against the loaded workspace.",
      ],
    },
    {
      title: "No restore is applied",
      items: [
        "The selected file is read in the browser and is not uploaded or saved by the drill.",
        "A successful local check does not test database access or guarantee a database restore.",
      ],
    },
  ],
  "2027-01-01-local-sync-activity-view": [
    {
      title: "Local estimate",
      items: [
        "See estimated core workspace response sizes, full snapshots and recent version checks from this browser.",
        "The seven-day estimate is not Neon usage and excludes uploads, other devices and database-internal transfer.",
      ],
    },
    {
      title: "Private browser metadata",
      items: [
        "Store timestamps, response types and byte estimates per account in this browser; workspace contents are not stored.",
        "Clear the local activity history without changing synced or pending workspace data.",
      ],
    },
  ],
  "2027-01-01-cinema-tracker": [
    {
      title: "Screenings",
      items: [
        "Keep each cinema visit separate, including repeat movies and multiple visits on one date.",
        "Review past cinema, theatre and theater calendar candidates before recording a visit.",
      ],
    },
    {
      title: "Expense reconciliation",
      items: [
        "Keep booking prices, fees and paid totals separate from journal amounts.",
        "Match unique expenses using the show or booking date and the recorded amount.",
        "Review changed source records again. Separate payment journals remain individually selectable.",
      ],
    },
  ],
  "2026-12-30-safe-sync-diagnostics": [
    {
      title: "Read-only status",
      items: [
        "Copy the app release, last successful saves, pending change counts and known quota-pause state.",
        "See the latest backup time from the last completed health check and which recovery paths were available then.",
      ],
    },
    {
      title: "Private and quota-aware",
      items: [
        "Reports omit account identifiers, credentials and workspace contents.",
        "During a quota pause, the report uses local state and previously observed backup status without making remote health requests.",
      ],
    },
  ],
  "2026-12-10-shared-link-handoff": [
    {
      title: "Incoming drafts",
      items: [
        "Keep an incoming shared URL through a reload while account loading and dialog initialization are pending.",
        "Each received share initializes its own form before its URL fragment is consumed.",
      ],
    },
    {
      title: "Account and dialog events",
      items: [
        "Earlier dialogs and accounts cannot clear or save a newer shared draft.",
        "Background account checks preserve edits in an initialized draft.",
      ],
    },
    {
      title: "Explicit actions",
      items: [
        "Cancel saves nothing; explicit confirmation saves once.",
        "Existing synchronization, polling, quota safeguards and backups are unchanged.",
      ],
    },
  ],
  "2026-12-10-calendar-hydration": [
    {
      title: "Calendar labels",
      items: [
        "Server HTML and the first browser render share one calendar day.",
        "Local dates, midnight refreshes and selected review months remain available.",
      ],
    },
    {
      title: "CI measurements",
      items: [
        "Transfer comparisons use a hash-pinned copy of the historical route.",
        "Shallow checkouts retain the same before-and-after measurement assertions.",
      ],
    },
  ],
  "2026-12-09-food-and-meals": [
    {
      title: "Classify activity",
      items: [
        "Group meal, drink and cooking keywords under Food & meals.",
        "Use editable Josh Talks and named Projects categories, plus an exact uppercase INSTAA title rule.",
        "Review uncategorised events and correct one event without changing its calendar entry.",
      ],
    },
    {
      title: "Preview and plan",
      items: [
        "Preview category changes and elapsed hours before saving keyword rules.",
        "Set optional weekly minimum goals or maximum limits using loaded activity.",
      ],
    },
    {
      title: "Understand your activity",
      items: [
        "Explain keyword matches, one-event corrections and fallback categories.",
        "Review new correction history with guarded undo, coverage labels and matching-weekday recaps.",
      ],
    },
    {
      title: "Review patterns",
      items: [
        "Group repeated titles and inspect shared-keyword or competing-title warnings.",
        "Save event-log filter views and see daily pacing toward weekly targets.",
        "Use the existing Undo last rule save action to restore the previous rules once.",
      ],
    },
    {
      title: "Lighter sync",
      items: [
        "Routine database checks skip unrelated fields and unchanged tracker downloads.",
        "Existing save actions, backups, exports and conflict controls are preserved.",
      ],
    },
    {
      title: "Keep control",
      items: [
        "Remove a correction with Use rules again.",
        "Corrections and targets use workspace sync; source events stay unchanged.",
      ],
    },
  ],
  "2026-11-17-a-connected-offline-capable-workspace": [
    {
      title: "Plan and focus",
      items: [
        "Save trackers, edit repeating tasks and schedule focus sessions.",
        "Connect renewal planning, reading lists and meeting notes.",
      ],
    },
    {
      title: "Sync and recovery",
      items: [
        "Use offline queues, Sync Center and installable app controls.",
        "Recover work with encrypted backups, Undo and the Recycle Bin.",
      ],
    },
  ],
  "2026-11-19-organisation-and-recovery": [
    {
      title: "Tasks and notes",
      items: [
        "Organise tasks with tags, projects, bulk actions and attachments.",
        "Use note templates, backlinks and reading organisation.",
      ],
    },
    {
      title: "Documents and payments",
      items: [
        "Review subscription budgets, payments, warranties and asset care.",
        "Check attachment backup coverage and export portable document bundles.",
      ],
    },
    {
      title: "Reminders and recovery",
      items: [
        "Snooze reminders and review device activity.",
        "Inspect preserved conflict copies and recover individual records.",
      ],
    },
  ],
  "2026-12-01-privacy-payment-clarity-and-mobile-polish": [
    {
      title: "Sync",
      items: [
        "Check sync status from any screen and open Sync Center for details.",
        "Review export freshness and configure backup reminders.",
      ],
    },
    {
      title: "Subscriptions",
      items: [
        "See monthly budget limits and compare recorded payment prices.",
        "Review renewal choices and payment evidence before making changes.",
      ],
    },
    {
      title: "Layout and release checks",
      items: [
        "Use clearer tools and layouts on phones, tablets and desktop.",
        "Browse the searchable product timeline.",
      ],
    },
  ],
  "2026-12-02-search-clarity-and-daily-review": [
    {
      title: "Search and reviews",
      items: [
        "Find highlighted note passages and more task or subscription matches.",
        "Review daily and weekly progress from Overview.",
      ],
    },
    {
      title: "Tasks and focus",
      items: [
        "Customise Quick Capture and see task-linked focus minutes.",
        "Preview repeat dates and calendar bookings before approving them.",
      ],
    },
    {
      title: "Privacy and exports",
      items: [
        "Locked notes stay out of search until unlocked.",
        "Export journal text with spreadsheet-formula protection.",
      ],
    },
  ],
  "2026-12-03-morning-opportunity-check-in": [
    {
      title: "Planning and progress",
      items: [
        "Review monthly activity, task effort and project target dates.",
        "Track opportunity stages and follow-ups alongside your tasks.",
        "Review habit check-ins and completed focus sessions without inventing missing history.",
      ],
    },
    {
      title: "Capture and find",
      items: [
        "Organise saved links into collections and work through a review queue.",
        "Find loaded attachment metadata and preview saved note versions.",
        "Reuse task templates and export ordinary note drafts as Markdown.",
      ],
    },
    {
      title: "Explore Routino",
      items: [
        "Try the fictional interactive dashboard from the landing page.",
        "Explore the day-flow preview and feature explanations.",
      ],
    },
  ],
  "2026-12-04-review-and-organise-with-fewer-steps": [
    {
      title: "Reviews and reminders",
      items: [
        "Export weekly and monthly reviews with their counting notes.",
        "Search reminders and preview bulk snoozes.",
        "Check evening completions and possible duplicate morning tasks.",
      ],
    },
    {
      title: "Keep things organised",
      items: [
        "Manage Quick Links separately from Saved for Later.",
        "Archive habits while preserving their history.",
        "Rename or merge saved-link collections after reviewing the affected records.",
      ],
    },
    {
      title: "Workspace polish",
      items: [
        "Use the scrollable habit manager on short screens.",
        "Browse six short release highlights and search the full timeline.",
        "The former Privacy mode control and shortcut were removed; the notes vault is unchanged.",
      ],
    },
  ],
  "2026-12-05-safer-sync-recovery-and-exports": [
    {
      title: "Tasks and saved links",
      items: [
        "Inspect prerequisites, project health and workload estimates.",
        "Edit saved links, set review dates and start a focused review session.",
        "Search Quick Links and preview a group before opening its tabs.",
      ],
    },
    {
      title: "Calendar and finance",
      items: [
        "Record Time away manually and confirm an optional calendar copy.",
        "Use the familiar calendar schedule with loaded coverage shown separately.",
        "Explore read-only finance holdings, budgets and comparison tools.",
      ],
    },
    {
      title: "Safer saves",
      items: [
        "Review pending records, note versions and project rename previews.",
        "Keep habit history and recovery copies when syncing or restoring.",
        "Get clearer save failures and safer CSV exports.",
      ],
    },
  ],
  "2026-12-07-consistent-overview-cards": [
    {
      title: "Typing practice",
      items: [
        "See practice days, source-specific statistics and daily WPM charts.",
        "Preview JSON/CSV imports before confirming them.",
        "Use the Edclub extension to preview visible statistics, then confirm the save in Routino.",
      ],
    },
    {
      title: "Habits",
      items: [
        "Edit typing check-ins and weekly targets.",
        "Record actual haircut dates with a separate days-since counter.",
      ],
    },
    {
      title: "Overview and sync",
      items: [
        "Scroll long lists inside matching-height Overview cards.",
        "Keep headings and footer actions visible.",
        "Avoid downloading unchanged workspace data during background checks.",
      ],
    },
  ],
  "2026-12-08-a-durable-time-audit-archive": [
    {
      title: "Calendar and Time Audit",
      items: [
        "Load historical activity into a resumable account archive.",
        "See the earliest loaded date and per-calendar progress.",
        "Compare custom ranges and monthly activity while preserving existing filters.",
      ],
    },
    {
      title: "Trackers and payments",
      items: [
        "Read Investment Journal school and university details, source calculations and discrepancy notes.",
        "Use more compact subscription, Airtel and monthly payment panels.",
        "Review expense duplicates and compare journal years without changing the source records.",
      ],
    },
    {
      title: "Everyday workspace",
      items: [
        "Scan task and project panels with icons, count badges and scrollable details.",
        "Review typing milestones and source-specific weekly progress.",
        "Open the User Guide or try the landing-page demo without signing in.",
      ],
    },
  ],
  "2026-12-08-more-reliable-background-refreshes": [
    {
      title: "Sync and connections",
      items: [
        "Stalled Google and spreadsheet requests stop cleanly and can be retried.",
        "Outlook confirms credential removal before reporting a disconnect.",
        "Overlapping background checks share work and preserve loaded data on failure.",
      ],
    },
    {
      title: "Calendar and documents",
      items: [
        "Retry a calendar booking without creating another event.",
        "Focus edits and deletes verify that the event belongs to Routino.",
        "Document cleanup protects against stale saves from another device.",
      ],
    },
  ],
};
export function releaseDetailSentences(details: string): string[] {
  return details
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((text) => text.trim())
    .filter(Boolean);
}
export function releaseDetailGroups(milestone: {
  id: string;
  details: string;
}): ReleaseDetailGroup[] {
  return (
    guides[milestone.id] || [
      { title: "What changed", items: releaseDetailSentences(milestone.details) },
    ]
  );
}
export function hasReleaseReadingGuide(id: string): boolean {
  return id in guides;
}
