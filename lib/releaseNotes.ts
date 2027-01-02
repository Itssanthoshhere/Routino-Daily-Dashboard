/** Update this marker and list together when shipping user-visible changes. */
export const currentRelease = {
  version: "2027.01.02.07",
  date: "2 January 2027",
  updates: [
    {
      date: "2027-01-02",
      title: "Separate product search from brand filters",
      description:
        "The purchase tracker keeps its search field in a separate row from the brand filters at every screen width, so it no longer covers filter tabs.",
    },
    {
      date: "2027-01-02",
      title: "Show saved typing snapshots up front",
      description:
        "Typing Progress now surfaces the latest saved Edclub website snapshot beside weekly session metrics and clarifies that habit check-ins and individual imported sessions are different records.",
    },
    {
      date: "2027-01-02",
      title: "Explore full typing progress in Trackers",
      description:
        "Trackers now includes the full Typing practice tools: a navigable check-in calendar, weekly goals, imported source-specific session progress and milestones, plus preview-before-save imports. Changes use the existing synced Typing habit.",
    },
    {
      date: "2027-01-02",
      title: "Match navigation to page flow",
      description:
        "Landing-page navigation now lists Live Demos before How It Works, matching the order visitors encounter those sections while scrolling.",
    },
    {
      date: "2027-01-02",
      title: "Highlight the section in view",
      description:
        "Landing-page navigation now highlights the section currently on screen on desktop and in the mobile menu, with the current location announced to assistive technology.",
    },
    {
      date: "2027-01-02",
      title: "Return to the top while browsing",
      description:
        "The landing page shows an accessible back-to-top button after scrolling down. It scrolls smoothly when motion is allowed and returns instantly when reduced motion is preferred.",
    },
    {
      date: "2027-01-02",
      title: "Show the full tracker mix",
      description:
        "The public landing page now introduces both token-sheet trackers and the Cinema tracker, including the source boundaries that keep sheet, journal and calendar records unchanged.",
    },
    {
      date: "2027-01-01",
      title: "Improve Sync Center keyboard controls",
      description:
        "Sync Center announces its dialog state and restores keyboard focus on close. Data health has a named region, and the backup file picker uses one keyboard control.",
    },
    {
      date: "2027-01-01",
      title: "Explain common sync recovery states",
      description:
        "Sync Center includes a read-only guide for offline queues, quota pauses, revision conflicts, tracker saves and stale device reports. The guide explains existing recovery steps without starting sync or changing records.",
    },
    {
      date: "2027-01-01",
      title: "Keep local backup verification history",
      description:
        "Sync Center keeps the ten latest successful backup restore checks per account in this browser. It records file and preview metadata only, not backup contents.",
    },
    {
      date: "2027-01-01",
      title: "Check device handoff readiness",
      description:
        "Sync Center summarizes whether core and tracker saves are confirmed and whether this browser has pending core queue entries before you switch devices. The checklist does not start sync.",
    },
    {
      date: "2027-01-01",
      title: "Test a backup restore locally",
      description:
        "Select a downloaded Routino JSON file to run the same supported-field validation as restore and preview change counts against the loaded workspace. The file is not uploaded and no records are changed.",
    },
    {
      date: "2027-01-01",
      title: "Review local sync activity",
      description:
        "Sync Center shows this browser’s estimated core workspace response sizes and full snapshots from the last seven days. The local history stores response metadata only and is not provider usage.",
    },
    {
      date: "2027-01-01",
      title: "Reduce device activity reports",
      description:
        "Device activity now reports on a four-minute heartbeat and shares a per-profile throttle across tabs. Each device still reports independently.",
    },
    {
      date: "2027-01-01",
      title: "Keep link-title suggestions available without Redis",
      description:
        "Link-title suggestions use a bounded per-process rate limit when shared Redis is not configured. This fallback is not a global limit across serverless instances.",
    },
    {
      date: "2027-01-01",
      title: "Match backup warnings to their schedules",
      description:
        "External backup warnings now allow the weekly backup interval and a retry day. Daily database snapshot warnings keep their 48-hour threshold.",
    },
    {
      date: "2027-01-01",
      title: "Match Time Audit suggestions to custom category names",
      description:
        "Time Audit suggestions now update compatible saved categories such as Food & meals and Health & fitness.",
    },
    {
      date: "2027-01-01",
      title: "Improve Time Audit categorisation",
      description:
        "Editable rules recognise more career, health, household, technology, study, family and errand activities, with additional meal, social and screening keywords.",
    },
    {
      date: "2027-01-01",
      title: "Review cinema spending",
      description:
        "The Cinema tracker keeps dated visits separate and compares booking receipts with journal amounts without changing the source records.",
    },
    {
      date: "2027-01-01",
      title: "Show total habit check-ins",
      description:
        "Habit cards show accumulated check-ins, the current streak and the last check-in, with a shortcut to the existing history editor.",
    },
    {
      date: "2027-01-01",
      title: "Keep workspace verification during startup",
      description:
        "Preserve a verified workspace when the dashboard loads the same account, so the sync badge reflects the account connection after refresh.",
    },
    {
      date: "2026-12-30",
      title: "Reuse unchanged calendar history",
      description:
        "Reopening Time Audit checks the cached archive version first, avoiding another full event download when history has not changed.",
    },
    {
      date: "2026-12-30",
      title: "Share a fuller sync diagnostic",
      description:
        "Copy release, sync, pending-change, quota-pause, last-known backup and recovery-option status without account identifiers or workspace contents. Remote health checks stay paused while a database quota pause is active.",
    },
    {
      date: "2026-12-29",
      title: "Copy a private-safe sync summary",
      description:
        "Sync Center can copy a local diagnostic summary of connection and pending-save status without including account details or workspace contents.",
    },
    {
      date: "2026-12-29",
      title: "Sync changed workspace records",
      description:
        "Core and tracker checks use account-scoped checkpoints to transfer changed records and preserve deletions. Unidentified collections safely fall back to whole fields.",
    },
    {
      date: "2026-12-29",
      title: "Keep workspace reads scoped",
      description:
        "Conflict review and typing previews load only their required workspace fields. Backup controls show an estimated JSON size before an explicit download.",
    },
    {
      date: "2026-12-29",
      title: "Pause device reports during quota limits",
      description:
        "Device activity uses a three-minute visible heartbeat and pauses on recognised database quota failures until Retry sync.",
    },
    {
      date: "2026-12-28",
      title: "Adaptive workspace sync",
      description:
        "Active devices check every 30 seconds, idle devices every two or five minutes. Background tabs pause polling, and supported browsers share one polling tab per account.",
    },
    {
      date: "2026-12-28",
      title: "Sync calendar history incrementally",
      description:
        "Devices download changed and deleted calendar events using saved checkpoints. New devices and expired checkpoints safely reload the full archive.",
    },
    {
      date: "2026-12-28",
      title: "Weekly encrypted external backups",
      description:
        "Scheduled external snapshots run once per UTC week, with daily retries if needed. Internal backups and attachment checks remain daily, and manual backups remain available.",
    },
    {
      date: "2026-12-28",
      title: "Track Codex token expiry",
      description:
        "A Codex Tokens tracker reads the matching Codex Token Expiry sheet, with its own availability, cooldown, profile filters and copy-ready actions.",
    },
    {
      date: "2026-12-25",
      title: "Keep placement filters clear",
      description:
        "The Placements search field stays full width above status and source filters until the layout has room for both columns.",
    },
    {
      date: "2026-12-10",
      title: "Keep incoming shared drafts",
      description:
        "Shared links retain their handoff until the matching account’s dialog opens. Successive shares initialize the correct draft, and earlier dialog events cannot clear or save a newer one.",
    },
    {
      date: "2026-12-10",
      title: "Consistent calendar rendering",
      description:
        "Overview day, week, habit and month labels share the initial server calendar day, then use your local date without hydration recovery or changing saved records.",
    },
    {
      date: "2026-12-09",
      title: "Reduce document and sync transfers",
      description:
        "Document reviews read only required fields; retention checks keep backup bodies in the database. Tracker-only edits skip unchanged core downloads, and empty sync avoids redundant saves.",
    },
    {
      date: "2026-12-09",
      title: "Recover pending saves",
      description:
        "Recognised database quota failures pause workspace and tracker retries; inspect device-only status and export pending changes before an explicit retry.",
    },
    {
      date: "2026-12-09",
      title: "Preview rule batches",
      description:
        "Stage Time Audit phrases, inspect their effect, save once and optionally use whole-word matching while keeping category priority and corrections.",
    },
    {
      date: "2026-12-09",
      title: "Lighter database transfers",
      description:
        "Routine sync reads only the fields it needs, skips unchanged tracker downloads and keeps full backups and exports available.",
    },
    {
      date: "2026-12-09",
      title: "Safer saved category rules",
      description:
        "Save Rules keeps account database sync, preserves unrelated preferences and rejects stale local rule saves with clearer recovery guidance.",
    },
    {
      date: "2026-12-09",
      title: "MF360 activity",
      description:
        "An editable MF360 category groups matching activity ahead of broader rules while preserving existing keywords and corrections.",
    },
    {
      date: "2026-12-09",
      title: "ISAC activity",
      description:
        "An editable ISAC category recognises ISAC activity titles through the existing keyword rules, preserving saved categories and corrections.",
    },
    {
      date: "2026-12-09",
      title: "Uppercase INSTAA activity",
      description:
        "A dedicated INSTAA rule matches only the exact uppercase title; mixed-case, lowercase and longer titles keep their existing rules, with shared-keyword checks respecting matching mode.",
    },
    {
      date: "2026-12-09",
      title: "Project activity rules",
      description:
        "Group your named apps and development projects in an editable Projects category, with specific project phrases ahead of general activity rules.",
    },
    {
      date: "2026-12-09",
      title: "Josh Talks activity",
      description:
        "Time Audit includes an editable Josh Talks category with specific title keywords, preserving existing rules and category priority.",
    },
    {
      date: "2026-12-09",
      title: "Review patterns safely",
      description:
        "Group repeated titles, inspect competing rules, reuse saved event-log filters and see daily pacing toward weekly targets.",
    },
    {
      date: "2026-12-09",
      title: "Teach a category once",
      description:
        "Uncategorised review prefills a title phrase so one saved rule classifies matching loaded and future events, with a one-event option kept separately.",
    },
    {
      date: "2026-12-09",
      title: "Understand your Time Audit",
      description:
        "Explain category matches, undo recent corrections, see archive coverage confidence and compare matching weekly activity.",
    },
    {
      date: "2026-12-09",
      title: "Review and plan your time",
      description:
        "Review uncategorised events, save one-event corrections, preview rule impact and set optional weekly category targets.",
    },
    {
      date: "2026-12-09",
      title: "Food & meals in Time Audit",
      description:
        "Group meal, drink and cooking keywords under Food & meals while keeping unrelated rules unchanged.",
    },
    {
      date: "2026-12-08",
      title: "More accurate Outlook focus checks",
      description:
        "Free and cancelled Outlook events no longer block focus time; booking checks use the selected time range and its buffers.",
    },
    {
      date: "2026-12-08",
      title: "More reliable connection cleanup",
      description:
        "Outlook disconnect reports storage failures; stalled reads stop with a retryable failure, and calendar retries reuse the original event, focus edits verify ownership, and document cleanup rejects racing stale saves.",
    },
    {
      date: "2026-12-08",
      title: "Clearer task insights",
      description:
        "Scan compact task panels with icons, metric badges and bounded scrolling for dependencies, workload, opportunities, project health and targets. Missing workload estimates are clearly called out, and dependencies have a clear empty state and prerequisite cards.",
    },
    {
      date: "2026-12-08",
      title: "Compare, celebrate and find what matters",
      description:
        "Read Investment Journal school/university rows and expandable source calculations, with discrepancy notes and the supporter section removed.",
    },
    {
      date: "2026-12-08",
      title: "Recover calendar history reads",
      description:
        "See saved history as pages load and retry failed reads without starting an import.",
    },
    {
      date: "2026-12-08",
      title: "Try the live preview",
      description:
        "Explore the interactive fictional dashboard without signing in, with consistent release dates across browsers.",
    },
    {
      date: "2026-12-08",
      title: "Explore your full calendar history",
      description:
        "Backfill Google activity into a resumable database archive, see coverage, and keep old edits and deletions in sync.",
    },
    {
      date: "2026-12-08",
      title: "Calmer background refreshes",
      description:
        "Combine overlapping Google and Outlook reads, stop stalled requests and retain loaded data for recovery.",
    },
    {
      date: "2026-12-07",
      title: "Lighter workspace checks",
      description:
        "Skip unchanged workspace downloads, coalesce overlapping refreshes and end stalled reads with a recoverable error while preserving loaded data.",
    },
    {
      date: "2026-12-07",
      title: "Edclub preview",
      description:
        "Review captured typing statistics and visible practice dates before confirming a save to your account.",
    },
    {
      date: "2026-12-07",
      title: "Typing practice",
      description:
        "Review source-specific performance, daily WPM charts and dated practice snapshots in Typing Progress.",
    },
    {
      date: "2026-12-07",
      title: "Explore your practice",
      description:
        "Correct check-ins in a calendar, set weekly goals, review source-specific metrics, preview imports and keep explicit haircut history.",
    },
    {
      date: "2026-12-07",
      title: "Track days since a haircut",
      description:
        "Record or correct the last haircut date, preserving history and keeping the counter separate from daily completion totals.",
    },
    {
      date: "2026-12-07",
      title: "Count typing practice days",
      description:
        "See total practice days and this week’s check-ins, with streaks kept secondary and existing history preserved.",
    },
    {
      date: "2026-12-07",
      title: "Overview layout",
      description:
        "Keep list cards at a standard height and scroll longer content inside, with headings and footer actions visible.",
    },
    {
      date: "2026-12-05",
      title: "Know what to work on next",
      description:
        "Inspect workload tasks and project health, keep saved-link takeaways, record renewal reasons and check observed source freshness.",
    },
    {
      date: "2026-12-05",
      title: "Plan from one place",
      description:
        "Open a compact Today queue, reuse saved-view starters, preview next-week task moves, undo bulk reminder snoozes and collapse Overview cards.",
    },
    {
      date: "2026-12-05",
      title: "Find and compare finance records",
      description:
        "Search loaded holdings globally, compare complete dated allocation, inspect refresh changes and budget shares, and collapse overview details.",
    },
    {
      date: "2026-12-05",
      title: "Inspect finance without changing it",
      description:
        "Check largest positions, compare matching snapshot rows, adjust category scenarios, inspect source read times and hide Finance amounts.",
    },
    {
      date: "2026-12-05",
      title: "Explore your finance sheet",
      description:
        "Expand budget categories, try temporary FIRE scenarios, review valuation issues and allocation gaps, and browse dated snapshot records.",
    },
    {
      date: "2026-12-05",
      title: "Finance, read from your sheet",
      description:
        "Review separate stocks, mutual funds and mother’s holdings, allocation targets, the sheet’s FIRE target and incomplete quote notices without editing the spreadsheet.",
    },
    {
      date: "2026-12-05",
      title: "Familiar Calendar layout",
      description:
        "Start with the schedule and day/week controls; coverage stays below, and Month opens only when you choose it.",
    },
    {
      date: "2026-12-05",
      title: "More reliable shared drafts",
      description:
        "Open shared-link drafts after browser history navigation, and wait for account loading before searching Quick Links.",
    },
    {
      date: "2026-12-05",
      title: "Leaving and back",
      description:
        "Record manual outings, correct times and confirm an optional calendar copy from Time Audit.",
    },
    {
      date: "2026-12-05",
      title: "Edit saved links directly",
      description:
        "Use compact Edit and Delete icons on saved cards, with an editor and confirmed deletion.",
    },
    {
      date: "2026-12-05",
      title: "Suggest a saved-link title",
      description:
        "Look up public page titles after pasting, preserve typed titles and keep saving available when lookup fails.",
    },
    {
      date: "2026-12-05",
      title: "Preview saved Instagram posts",
      description:
        "Load a compact post or reel preview when you choose, with an original-post fallback and unchanged review controls.",
    },
    {
      date: "2026-12-05",
      title: "Find your shortcuts faster",
      description:
        "Search Quick Links, recognise pinned favourites and preview a group before opening its tabs.",
    },
    {
      date: "2026-12-05",
      title: "Review links when they are due",
      description:
        "Set quick reminder dates, snooze a link and start a focused session from Due today.",
    },
    {
      date: "2026-12-05",
      title: "A calmer saved list",
      description:
        "Find links with status tabs and search; open filters, management and bulk tools only when needed.",
    },
    {
      date: "2026-12-05",
      title: "Review a little at a time",
      description:
        "Work through five saved links or a ten-minute session, with explicit completion and a compact progress summary.",
    },
    {
      date: "2026-12-05",
      title: "Capture and organise faster",
      description:
        "Review incoming shared links, paste copied URLs and organise Quick Links into separate shortcut groups.",
    },
    {
      date: "2026-12-05",
      title: "Know what needs review",
      description:
        "Browse task prerequisites, missing payment evidence and optional document expiry reminders without automatic changes.",
    },
    {
      date: "2026-12-05",
      title: "Review before changing",
      description:
        "Inspect queued records, compare note versions and preview project renames with linked target dates.",
    },
    {
      date: "2026-12-05",
      title: "Clearer history and coverage",
      description:
        "See loaded calendar ranges, future habit-schedule history and read-only duplicate expense candidates.",
    },
    {
      date: "2026-12-05",
      title: "Safer saves and recovery",
      description:
        "Clearer save failures, preserved habit history and Recycle Bin entries, plus snapshot-first encrypted backups.",
    },
    {
      date: "2026-12-05",
      title: "More reliable connections and exports",
      description:
        "Handle chunked Google sessions, share Outlook refreshes and keep CSV exports and document previews safer.",
    },
    {
      date: "2026-12-04",
      title: "Simpler workspace controls",
      description:
        "Privacy mode is removed, and habit-manager actions remain reachable on small screens.",
    },
    {
      date: "2026-12-04",
      title: "Shortcuts stay separate",
      description:
        "Manage Quick Links independently from Saved for Later, with recognisable LinkedIn icons.",
    },
    {
      date: "2026-12-04",
      title: "Clearer reviews",
      description:
        "Review dated completions and export weekly or monthly reports with their counting notes.",
    },
    {
      date: "2026-12-04",
      title: "Organise in fewer steps",
      description:
        "Preview bulk reminder snoozes, archive habits and rename saved-link collections.",
    },
    {
      date: "2026-12-03",
      title: "Find expenses faster",
      description: "Search loaded journals across years, filter amounts and export matching rows.",
    },
    {
      date: "2026-12-03",
      title: "Save now, review later",
      description:
        "Capture links, organise collections and turn a saved item into a task after confirmation.",
    },
    {
      date: "2026-12-03",
      title: "Plan your next step",
      description:
        "Review morning opportunities, track applications and browse monthly activity and calendar events.",
    },
    {
      date: "2026-12-08",
      title: "Easier timeline reading",
      description:
        "Read expanded milestone details as short grouped bullets, with full historical notes available separately.",
    },
  ],
} as const;

/** Product milestones grouped by repository commit date, oldest first. */
export const releaseTimeline = [
  {
    id: "2027-01-02-product-search-filter-layout",
    date: "2027-01-02",
    title: "Separate product search from brand filters",
    details:
      "The purchase tracker stacks product search above brand filters at every screen width. This prevents the search control from covering filter tabs without changing filtering or sorting behavior.",
  },
  {
    id: "2027-01-02-typing-snapshot-visibility",
    date: "2027-01-02",
    title: "Show saved typing snapshots up front",
    details:
      "Typing Progress places the latest Edclub layout snapshot near the weekly summary so reported WPM, accuracy and total time are visible immediately. It labels Edclub website figures separately from individual imported sessions and keeps the all-source habit check-in count distinct.",
  },
  {
    id: "2027-01-02-typing-progress-tracker",
    date: "2027-01-02",
    title: "Explore full typing progress in Trackers",
    details:
      "The Trackers section exposes the existing Typing practice tools with a navigable check-in calendar, weekly goal controls, source-separated imported session metrics and milestones, and preview-before-save imports. Check-in and import changes use the existing account-synced habit update path; source website data stays separate.",
  },
  {
    id: "2027-01-02-landing-nav-section-order",
    date: "2027-01-02",
    title: "Match navigation to page flow",
    details:
      "The desktop and mobile section links follow the landing page order: Features, Live Demos, How It Works, Trackers Hub, Security and FAQ. The scroll highlight follows the same section sequence.",
  },
  {
    id: "2027-01-02-landing-scroll-navigation",
    date: "2027-01-02",
    title: "Highlight the section in view",
    details:
      "Landing-page navigation tracks the section beneath the sticky header and highlights its link on desktop and mobile. The active link exposes its current location to assistive technology.",
  },
  {
    id: "2027-01-02-landing-back-to-top",
    date: "2027-01-02",
    title: "Return to the top while browsing",
    details:
      "A keyboard-accessible back-to-top control appears after scrolling down the public landing page. It follows the visitor's reduced-motion preference and leaves the sticky navigation in place.",
  },
  {
    id: "2027-01-02-landing-tracker-overview",
    date: "2027-01-02",
    title: "Show the full tracker mix",
    details:
      "The public landing page now describes Antigravity and Codex as separate token-sheet sources and explains how Cinema compares journal expenses with same-day cinema, theatre or theater calendar events. It calls out that movie-only and OTT events are excluded, repeat visits stay separate, and Routino does not edit the source sheet, journal or calendar.",
  },
  {
    id: "2027-01-01-sync-center-accessibility",
    date: "2027-01-01",
    title: "Improve Sync Center keyboard controls",
    details:
      "The Sync Center button exposes its dialog and expanded state to assistive technology. Closing the dialog returns focus to its trigger or the compact workspace tools button. Data health has an accessible region name, recovery guidance has stronger contrast, and the backup restore drill presents one file selection button to keyboard users. The existing file validation and sync actions remain unchanged.",
  },
  {
    id: "2027-01-01-sync-troubleshooting-guide",
    date: "2027-01-01",
    title: "Explain common sync recovery states",
    details:
      "Sync Center includes a read-only troubleshooting guide that maps current sign-in, quota, core-save, tracker-save and in-progress states to existing recovery steps. It explains how to retain local queues, review conflicts, retry after service returns and interpret stale device reports. The guide itself does not trigger sync or change records. A local backup restore drill validates a file and previews changes; it does not prove that a database restore succeeded.",
  },
  {
    id: "2027-01-01-backup-verification-history",
    date: "2027-01-01",
    title: "Keep local backup verification history",
    details:
      "Sync Center keeps up to ten successful local backup restore checks per account in this browser. Each entry stores the file name and size, export and verification times, supported section names and preview change counts. The history contains no backup contents and is not synced to another device. A storage failure is reported separately from a successful local validation.",
  },
  {
    id: "2027-01-01-device-handoff-checklist",
    date: "2027-01-01",
    title: "Check device handoff readiness",
    details:
      "Sync Center reports current core and tracker save status and whether the current browser has pending core queue entries before moving to another device. Pending, unreadable, in-progress, errored and local-only states remain visible as attention or checking states. The checklist reads existing status and does not trigger a sync or change records. On the next device, sign in to the same account and wait for both areas to report success before editing the same records.",
  },
  {
    id: "2027-01-01-local-backup-restore-drill",
    date: "2027-01-01",
    title: "Test a backup restore locally",
    details:
      "Select a downloaded Routino JSON backup to check its supported fields with the same validation used by the restore workflow and compare add, remove, change, reorder and unchanged counts against the currently loaded workspace. The local browser reads the file without uploading or saving its contents. No records are changed. This verifies the file and preview path but does not test database availability or prove a database restore will succeed.",
  },
  {
    id: "2027-01-01-local-sync-activity-view",
    date: "2027-01-01",
    title: "Review local sync activity",
    details:
      "Sync Center records response-size estimates for successful core workspace snapshots, changes and version checks observed by this browser. It stores only timestamps, response types and byte estimates in account-scoped local browser storage. The estimate excludes uploads, other devices and database-internal transfer, and it is not Neon usage. Users can clear the local history without changing workspace data.",
  },
  {
    id: "2027-01-01-throttle-device-activity-reports",
    date: "2027-01-01",
    title: "Reduce device activity reports",
    details:
      "Visible browser profiles report device activity at most every four minutes, sharing a local throttle across their tabs. Other devices keep independent activity records. Workspace and tracker synchronization intervals are unchanged.",
  },
  {
    id: "2027-01-01-link-title-local-rate-limit-fallback",
    date: "2027-01-01",
    title: "Keep link-title suggestions available without Redis",
    details:
      "When Redis is not configured, authenticated link-title suggestions use a bounded process-local account limit. Serverless instances do not share this fallback counter; configured Redis remains the shared atomic option. The rest of Save for Later remains available.",
  },
  {
    id: "2027-01-01-weekly-external-backup-freshness",
    date: "2027-01-01",
    title: "Match backup warnings to their schedules",
    details:
      "External workspace backups run weekly and retry on daily checks when needed, so their stale warning begins after eight days. Daily database snapshots retain the existing 48-hour warning threshold.",
  },
  {
    id: "2027-01-01-audit-category-aliases",
    date: "2027-01-01",
    title: "Match Time Audit suggestions to custom category names",
    details:
      "Apply review keywords to existing compatible category names and avoid adding duplicate suggestion categories. One-event corrections remain unchanged.",
  },
  {
    id: "2027-01-01-audit-review-suggestions",
    date: "2027-01-01",
    title: "Improve Time Audit categorisation",
    details:
      "Add editable rules for recurring career, health, household, technology, study, family and errand titles, including hospital updates and device cleaning. Existing rule priority and event corrections are preserved. Suggested rules migrate once through account sync and can be edited or undone.",
  },
  {
    id: "2027-01-01-cinema-tracker",
    date: "2027-01-01",
    title: "Review cinema spending",
    details:
      "Track cinema expenses by journal and keep individual cinema visits, including repeated titles and multiple visits on one date. Recorded booking evidence preserves ticket prices, fees and paid totals separately from journal amounts. Matching considers the show or booking date and requires a unique amount match. Reviews sync through tracker storage and require another review if the source expense changes. Separate payment journals remain individually selectable.",
  },
  {
    id: "2027-01-01-habit-check-in-summary",
    date: "2027-01-01",
    title: "Show total habit check-ins",
    details:
      "Habit cards show distinct recorded check-in days through today, the current streak and the last check-in. View history opens the existing monthly editor. Days-since habits retain their elapsed-time display.",
  },
  {
    id: "2027-01-01-workspace-verification",
    date: "2027-01-01",
    title: "Keep workspace verification during startup",
    details:
      "Dashboard startup retains workspace verification when the dashboard and verified workspace identify the same account. If a conditional response arrives without a verified account, the workspace requests an authenticated response before resuming sync.",
  },
  {
    id: "2026-12-30-calendar-history-version-check",
    date: "2026-12-30",
    title: "Reuse unchanged calendar history",
    details:
      "When an already-loaded Time Audit archive is reopened, the device sends its cached archive version first. Unchanged history returns a compact confirmation instead of another full event snapshot. Changed history, new devices and the existing incremental checkpoint path retain their current behavior.",
  },
  {
    id: "2026-12-30-safe-sync-diagnostics",
    date: "2026-12-30",
    title: "Share a fuller sync diagnostic",
    details:
      "The read-only diagnostic summary includes release, last successful saves, pending workspace fields, tracker-pending status, quota-pause status, the latest known database or external backup time, and available recovery options. It does not include account identifiers, credentials or workspace content. While quota pause is active, local status remains available without requesting remote health or backup data.",
  },
  {
    id: "2026-12-29-sync-diagnostic-summary",
    date: "2026-12-29",
    title: "Copy a private-safe sync summary",
    details:
      "Copy a diagnostic summary from Data health. It includes release and status flags, with no account identifier, credentials or workspace content. Copying does not trigger a server request.",
  },
  {
    id: "2026-12-29-workspace-record-deltas",
    date: "2026-12-29",
    title: "Sync changed workspace records",
    details:
      "PostgreSQL computes account-scoped fingerprints for core and tracker projections. Ordered record collections transfer changed items and IDs for deletions or reordering. Scalar fields and collections without unique IDs use whole-field updates. Initial reads, manual refresh and unsupported storage retain snapshots. Pending saves and conflict checks remain in place.",
  },
  {
    id: "2026-12-29-scoped-workspace-exports",
    date: "2026-12-29",
    title: "Keep workspace reads scoped",
    details:
      "Default workspace reads return core fields, typing previews request habits and their revision, and full server snapshots require an explicit full scope. Backup download controls estimate the size of loaded portable JSON locally. Scheduled backups and recovery remain available.",
  },
  {
    id: "2026-12-29-device-report-quota",
    date: "2026-12-29",
    title: "Pause device reports during quota limits",
    details:
      "Device activity reports on status changes and a three-minute visible heartbeat. Recognised database quota failures pause automatic device reports with workspace sync until an explicit retry. Pending changes remain local.",
  },
  {
    id: "2026-11-05-routino-begins",
    date: "2026-11-05",
    title: "Routino begins",
    details:
      "The first daily dashboard, live Google Calendar and Gmail, Google sign-in, Routino branding, interactive views, quick links and saved workspace state.",
  },
  {
    id: "2026-11-06-a-personal-workspace-takes-shape",
    date: "2026-11-06",
    title: "A personal workspace takes shape",
    details:
      "Account database persistence, Outlook mail and calendar, habits and streaks, task checklists, keyboard shortcuts, focus soundscapes, weather and daily intentions. Notes gained formatting, images, auto-save and a private encrypted vault. Drive metadata, meeting countdowns, daily routines, scratchpad and habit insights followed.",
  },
  {
    id: "2026-11-07-plan-capture-and-focus",
    date: "2026-11-07",
    title: "Plan, capture and focus",
    details:
      "Printable Daily Desk Sheet, universal Quick Capture, more ambient audio, Today’s Flow, project and travel categories, schedule conflict alerts, travel cards, task deadlines and scratchpad-to-task conversion. Print layouts and late-night timeline markers were refined.",
  },
  {
    id: "2026-11-08-more-calendar-coverage",
    date: "2026-11-08",
    title: "More calendar coverage",
    details:
      "Multi-calendar support, yellow calendar events, past-day navigation and multi-week ranges expanded schedule visibility.",
  },
  {
    id: "2026-11-09-calendar-and-task-refinements",
    date: "2026-11-09",
    title: "Calendar and task refinements",
    details:
      "Improved calendar fetching, week overview and day counts, plus more reliable task quick-add and calendar rendering.",
  },
  {
    id: "2026-11-10-understand-where-time-goes",
    date: "2026-11-10",
    title: "Understand where time goes",
    details:
      "Time Audit & Analytics arrived with a Google Sheets reporting script and holiday/birthday exclusions. Notes gained multiple-image galleries and a lightbox; calendar colour tools and permission prompts were added.",
  },
  {
    id: "2026-11-12-the-trackers-hub-arrives",
    date: "2026-11-12",
    title: "The Trackers Hub arrives",
    details:
      "Live spreadsheet trackers brought together electricity readings, expense journals, investments, career applications, purchases, life statistics and token cooldowns. Search, filters, CSV exports, budget breakdowns, forecasts and Overview snapshots followed. A public landing page, shareable section URLs and stronger tracker access controls completed the hub.",
  },
  {
    id: "2026-11-13-presentation-and-polish",
    date: "2026-11-13",
    title: "Presentation and polish",
    details:
      "Product walkthrough and showcase updates, cleaner timeline layering, more reliable feedback messages and improved Drive quick links.",
  },
  {
    id: "2026-11-14-clearer-priorities",
    date: "2026-11-14",
    title: "Clearer priorities",
    details:
      "Task checklist and deadline improvements, compact priority cards, active/completed tabs and a direct route to the Tasks board.",
  },
  {
    id: "2026-11-15-a-more-dependable-daily-briefing",
    date: "2026-11-15",
    title: "A more dependable daily briefing",
    details:
      "Executive briefing enhancements, clearer provider health and privacy labels, reviewable email-to-task actions, inbox pagination and duplicate protection. Outlook pagination, partial-failure handling, habit-history preservation and workspace access safeguards improved reliability.",
  },
  {
    id: "2026-11-16-subscriptions-and-recharges",
    date: "2026-11-16",
    title: "Subscriptions and recharges",
    details:
      "Subscription management and Airtel recharge history joined the trackers, with reviewed plan completion, Google Keep quick links and classification cleanup.",
  },
  {
    id: "2026-11-17-a-connected-offline-capable-workspace",
    date: "2026-11-17",
    title: "A connected, offline-capable workspace",
    details:
      "Durable tracker saves, editable repeating tasks, backup and encrypted recovery tools, expiry reminders, selective Undo, Recycle Bin, search and activity history. Calendar slot finding, focus scheduling, renewal planning, reading lists and meeting notes connected daily work. The installable PWA, offline queues, Sync Center and update controls made reopening and recovery more reliable.",
  },
  {
    id: "2026-11-18-documents-care-and-smarter-input",
    date: "2026-11-18",
    title: "Documents, care and smarter input",
    details:
      "Private invoice attachments and previews, asset warranties, repair history, subscription price comparisons and database health. Calendar colour previews with Undo, event search, date jump and remembered views arrived alongside natural-language task parsing and duplicate-task warnings.",
  },
  {
    id: "2026-11-19-organisation-and-recovery",
    date: "2026-11-19",
    title: "Organisation and recovery",
    details:
      "Task inbox, custom tags, projects, bulk actions and attachments; task-linked focus history; subscription budgets and payment reconciliation; searchable documents and asset care, verified attachment backup coverage, portable document bundles, maintenance schedules and warranty claims. Note templates, backlinks, reading organisation, flexible habits, accessible display settings and custom Overview layouts expanded personalisation. Unified reminders, snooze, cancellation follow-up, device activity, advanced search filters, preserved conflict-copy browsing and selective record recovery strengthened recovery alongside portable encrypted backups.",
  },
  {
    id: "2026-11-20-finance-clarity-and-mobile-improvements",
    date: "2026-11-20",
    title: "Finance clarity and mobile improvements",
    details:
      "Recharge spending and renewals connected to expenses and reminders. Gmail receipt review, payment linking, price comparisons and journal Summary pivots added context. Category/month drill-down and backup restore previews followed. Phone Quick Capture, resume sync status, notes fixes and refined phone/iPad layouts improved everyday use.",
  },
  {
    id: "2026-11-21-pick-up-where-you-left-off",
    date: "2026-11-21",
    title: "Pick up where you left off",
    details:
      "Remembered workspace section and scroll position, clearer first-time documentation, safer email acronym matching, local-day event handling and browser-storage warnings.",
  },
  {
    id: "2026-11-22-rules-and-trackers-that-travel-with-you",
    date: "2026-11-22",
    title: "Rules and trackers that travel with you",
    details:
      "Account-synced Time Audit categories, combined keyword preservation, automatic future-year journal discovery and durable manual tracker records. Keyword previews, reliable pending-keyword saves, shared-keyword priority hints and one-step rule Undo made customisation easier to understand and recover.",
  },
  {
    id: "2026-12-01-privacy-payment-clarity-and-mobile-polish",
    date: "2026-12-01",
    title: "Privacy, payment clarity and mobile polish",
    details:
      "Rule-save confirmations with Undo, sync indicators on every screen, expandable sync details and a Sync Center shortcut. Outside-click and Escape dismissal added polish. The redesigned What’s new panel introduced a searchable product timeline. A screen-sharing privacy shield preserves drafts, and subscription insights compare recorded monthly charges without changing saved payments. Compact placeholders, notes sizing, clickable tools and centered subscription actions refine phone, tablet and desktop layouts. The compact workspace tools menu uses two columns with room for labels and the New badge. Automated security checks, dependency update proposals and responsive layout tests strengthen release verification. Subscription budgets show remaining or over-budget monthly estimates with per-currency limit indicators. Latest-payment price updates now preview monthly/yearly estimates and require confirmation without rewriting payments. Renewal decision cards bring prices, recent payments, reminders and planning choices together for active recurring plans. Renewal payment evidence flags manual records for receipt or journal review, with explicit reference-only linking and stale-source protection. Sync Center tracks device-local export freshness, compares portable workspace fields and offers configurable export reminders.",
  },
  {
    id: "2026-12-02-search-clarity-and-daily-review",
    date: "2026-12-02",
    title: "Search clarity and daily review",
    details:
      "Notes search highlights literal title, text and checklist matches and shows nearby context for passages below the usual card preview. Locked notes are excluded from search results and tag filters until successfully decrypted in an unlocked session; re-locking removes those results. Search leaves saved note content unchanged. Global search previews and record labels stay readable on the selected red row, and legacy encrypted notes remain excluded from the palette. Overview adds a read-only daily review with recorded task/focus summaries, tomorrow’s local-day events and renewal decisions linked to existing screens, with a compact header, icon-led stats, three action cards and expandable counting details. Quick Capture adds synced action ordering and visibility, a Focus shortcut, explicit layout saves and protections for in-progress drafts. Task cards show local-day focused minutes, and completed sessions offer Continue, Take a break and explicit task completion with the existing repeat and Undo flow. The timer opens with a clear header and task selector, collapsible intention/sound options, and a dedicated completion view. A read-only Weekly review brings together Monday-to-now task/focus totals, pause-aware habit progress, unfinished priorities and seven-day subscription renewals with links to existing screens. Task editing previews up to five next repeat dates using the existing engine, respecting intervals, month-end anchors, pauses and end dates without creating records. Journal CSV exports preserve complete text and neutralise formula-like text, while Google requests share refreshed tokens within each server process without changing saved data. A clearly styled calendar action opens focus gap suggestions with quick durations, minute/window refresh and a separate booking preview before explicit approval, with incomplete calendar coverage clearly labelled. Section search adds task/project match context, subscription plan and payment-note matches, filtered counts and Clear controls while preserving locked-note exclusions.",
  },
  {
    id: "2026-12-03-morning-opportunity-check-in",
    date: "2026-12-03",
    title: "Morning opportunity check-in",
    details:
      "Global search includes loaded attachment metadata and opens existing authenticated previews without indexing document contents. Calendar gains a monthly grid with local-day overlap counts and unfinished task due dates; incomplete loaded coverage stays labelled. Project and milestone target dates save through workspace preferences without changing task dates or adding reminders. Saved links support optional collections, temporary filtering and confirmed bulk moves through existing sync and Undo. Monthly review combines dated checked-task completions, recorded focus, habit check-ins and separate journal debit totals without reconstructing missing history. Overview orders the reports Daily, Weekly, then Monthly, with matching header padding, icon tiles and subtitle sizing. Its compact icon-led header includes a month badge and chevron; expanded cards group activity and spending while keeping detailed counting notes collapsible. Habit insights add read-only 30/90-day check-in grids and formula-safe CSV, with current schedule context and no invented creation dates. Journal comparisons keep same-month category ledger rows separate from Summary pivots and distinguish missing rows from verified zero spending. Saved for Later offers a filtered review queue; skipping is temporary and marking reviewed uses the existing synced status flow. Ordinary note drafts export title, text and checklist as Markdown, excluding vault notes and images. Task templates retain validated optional effort estimates while leaving dates and completion history uncopied. Optional task effort estimates and recorded focus comparisons connect to explicit calendar-slot sizing; weekly focus goals use completed timer sessions. Note version previews preserve bounded earlier edits, keep vault payloads encrypted and restore only after confirmation; changing lock state clears history. Habits support specific weekdays with pause-aware scheduled streaks and preserved check-ins. Temporary subscription forecast scenarios compare price/cycle changes or excluded future renewals without saved mutations. Health findings open exact identified loaded sources and reject missing or ambiguous targets. Overview replaces the full Saved for Later manager with review counts, one next item and save/open shortcuts, keeping the complete controls in the sidebar section. Daily workload compares today’s estimates with remaining merged loaded-calendar gaps inside focus hours. Project groups show effort and recorded focus; opportunity tasks group by application stage and due follow-ups. Completed focus history gains search, local-date filters and complete CSV exports. Notes can be archived and restored without deletion while global search retains archived ordinary notes. Device/account-scoped notification quiet hours and generic text leave in-app reminders available. Bulk saved-link reminder dates require preview and confirmation, preserve review status and support Undo. Overview Quick Links excludes reviewed saved items, including legacy review states, without deleting the shared link records; reopened items are eligible again. The existing Morning Brief adds a compact list of recent loaded Gmail messages with keyword-based opportunity hints. Gmail and manual college Outlook roles become opportunity-tagged tasks only after review and confirmation, with optional deadlines and duplicate protection. External Outlook, WhatsApp and Instagram shortcuts claim no unread counts or new integration. Opportunity-tagged tasks also gain application stages and an optional follow-up date in the existing editor, with compact task-card progress and no automatic completion or notifications. Existing account sync handles saved tasks; no mail state, scopes or account connections change. The public landing page now reflects implemented morning, task, review, payment, document and recovery tools, with clearer integration and privacy boundaries, existing demos preserved and wrapping footer navigation on phones. Morning Check-in buttons and links gain hover feedback and keyboard-focus rings without changing save behavior. Public landing presentation adds a centered hero with a labelled fictional preview matching the original dashboard layout, pill-shaped actions and contrasting feature cards alongside bold sans-serif headings and crimson italic serif accents; dashboard typography stays unchanged. The fictional preview adds in-memory navigation, expandable events and messages, task checkboxes, habit toggles, the original overview snapshot and a demo timer; workflow headings turn crimson on hover. Demo tabs render their own content without leaking Overview widgets. The whole-day feature catalogue becomes a four-stage interactive workflow explorer. FAQ topic shortcuts open the matching answer beside related exploration links. Long timeline milestones show compact summaries with expandable full details; search still checks and highlights the complete history. Landing accessibility adds larger touch targets, labelled task rows, keyboard focus, a skip link and reduced-motion refinements. Axe accessibility scans cover public landing and demo states in the existing device CI matrix, with improved secondary-text contrast and a labelled sound-volume slider. Demo navigation remembers its selected tab in browser session storage; Reset demo restores fictional tasks, habits, messages, notes and timer without affecting account data. The landing brand link returns to the top without reloading the page, and the logo drops its separate 2.0 label; dated release numbers remain in What’s New. Public website links, preview branding, printed footer and OAuth setup examples use getroutino.vercel.app. Saved for Later adds sidebar navigation and a Quick Capture link form with notes, tags, duplicate checks and review states. Desktop and mobile share the navigation list, and compact mobile filters retain 44px touch targets. Existing reading records, layout preferences and account sync are preserved; links open on their original websites without fetching previews. Saved links can carry an optional reminder date, appear in the existing reminder and snooze flow, and open their highlighted source record. Shortcut 7 and a command-palette action open Saved for Later. The renewal banner gains a compact icon-led header, count and expandable list on every screen size. Reviewed links are excluded, and overdue saved dates do not cause automatic daily browser alerts. Saved for Later adds confirmed bulk review for selected visible links using the existing workspace Undo path; reviewed links stop reminder alerts. Saved-link platform chips show counts for Instagram, YouTube, LinkedIn, GitHub and other sites, combining with existing filters without changing records. Saved links gain accessible pin/unpin controls and pinned-first ordering within existing filters, sharing the existing Quick Link pin field and sync path. A Needs review view filters saved links by local-day due or overdue reminder dates, excluding reviewed, future and undated links while retaining pinned-first order. Global search includes saved links and opens their matching record without external requests. Saved links can become confirmed tasks with source URLs and optional deadlines, with existing-link duplicate protection. Bulk link import previews up to 100 pasted URLs, skips duplicates and saves only explicitly confirmed selections via existing sync and Undo. New saves and imports record their save time and offer newest/oldest sorting under pinned items; legacy records remain undated, including in global date filters. Saved-link review history retains up to 200 timestamped status changes, including bulk review, without fabricating legacy history. Weekly Review adds read-only saved-link save/review counts and overdue reminder totals using recorded timestamps only. Selected visible saved links, including reviewed items, can be exported as Markdown or formula-safe CSV with unknown legacy dates preserved. The PWA manifest adds a Saved for Later shortcut without changing the normal start URL; operating-system support varies. Saved for Later remembers platform, status, tag, review and favourite filters plus sorting on this browser per account; Reset view restores defaults, while search text and selections stay temporary and direct record opens do not overwrite the remembered view. Saved for Later places reviewed links last, including legacy review states, while retaining the selected ordering within each group. Global search indexes loaded expense journals across years, including manual records, and opens a highlighted exact transaction without changing records or Summary totals. Global search adds validated inclusive expense amount ranges; a set range excludes non-expense records and never changes entries. Named saved searches opt in to account preference sync, with fixed query/filter restoration, validation, a 20-entry bound and confirmed removal. Relative search date presets use local calendar boundaries and recalculate saved ranges when reopened, while custom dates remain fixed. Global expense CSV export includes all matching loaded journal rows with source identifiers, complete text and separate debit/income columns, without changing records or Summary totals. Global search progressively reveals loaded workspace, task and calendar matches with counts, resetting batches on query/filter changes and reopening. Global search reports matched expense-row counts and recorded debit sums across all results, excluding income fields and keeping journal Summary totals unchanged.",
  },
  {
    id: "2026-12-04-review-and-organise-with-fewer-steps",
    date: "2026-12-04",
    title: "Review and organise with fewer steps",
    details:
      "Habit management uses one scrollable dialog so action buttons cannot sit beneath its footer on short screens. Mobile workspace-tool checks match the four remaining controls, and saved-search reload tests open the palette through its visible button. Privacy mode, its header control and Alt+Shift+P shortcut have been removed. Saved records, account sync and the notes vault remain unchanged. What’s New shows at most six short highlights, ordered by development date, with its date range and count derived from the displayed entries. Full historical milestones remain searchable below. Quick Links and Saved for Later have independent lists and management actions. Saved ownership uses explicit record metadata rather than URL keywords; shortcut-manager edits, pins, reorder and removal preserve all saved records. New shortcuts explicitly stay shortcuts. Saved duplicate/import checks apply only within Saved for Later, allowing the same URL independently in Quick Links. Existing records, saved review history and account sync remain preserved without a destructive migration. LinkedIn shortcut icons resolve from the actual hostname, including previously saved generic icons, without rewriting records. Evening reflection counts dated still-checked completions today and excludes skipped, reopened and undated history. Morning planning previews repeated draft titles and possible unfinished-task matches, skipping matches by default unless the user explicitly chooses another task. Weekly and monthly review Markdown exports use the rendered report counts, source labels and counting limitations without altering records. Saved-link exports append collection names with formula-safe CSV and escaped Markdown. Global search indexes only loaded asset product/model/brand/seller/date metadata, never serial identifiers or care notes, and opens the existing asset detail flow with missing/ambiguous-source protection. Reminders add literal search, visible-item selection and previewed bulk snooze using existing account preferences, with unchanged source dates. Focus insights summarise filtered completed sessions by recorded task label, current project assignment or local month, without reconstructing historic projects. Habits can be archived/restored through existing account sync and Undo; daily check-ins and current weekly goals hide retired habits while stored history and monthly recorded counts remain. Saved-link collection rename/merge previews all affected source links across filters and preserves status, tags and reminders. Project groups add a chronological target list with overdue/next-seven-day filters, completed-target visibility and explicit missing-source labels; no notifications or dates change automatically. Habit manager actions wrap below names on phones, keeping archived records and Restore controls readable.",
  },
  {
    id: "2026-12-05-safer-sync-recovery-and-exports",
    date: "2026-12-05",
    title: "Safer sync, recovery and exports",
    details:
      "Workspace insights expose the tasks behind existing effort estimates, project blockers/overdue targets/next actions, bounded saved-link review notes, append-only bounded subscription decision reasons and observed source-read status separate from saves. Failed Google API responses retain loaded account/data instead of replacing them with an error payload. Workspace planning adds a compact deduplicated Today queue, explicit saved-view starters with relative dates, confirmed next-week task rescheduling through existing guarded Undo, bulk reminder snooze Undo that preserves unrelated edits and backward-compatible collapsed Overview widgets. Finance adds account-scoped global holding-name search with owner-specific row opening, complete same-date historical allocation comparisons, active-visit refresh value changes, budget category shares and a reversible compact Overview without persisting data or layout. Finance adds owner-separated largest-position shares, same-item dated snapshot comparisons, temporary category budget scenarios, last-successful per-tab read timestamps and a Finance-only visual amount toggle that preserves layout and does not persist. Finance adds collapsible budget categories, temporary FIRE spending/multiplier scenarios, holding-level valuation health, percentage-point allocation gaps and dated category Snapshot records without inferring portfolio returns or creating snapshots. Finance shows the Monthly Budget total, derived annual spending and the sheet’s labelled FIRE target without modelling returns or combining family assets. Finance adds a read-only sidebar section with separate personal Stocks and Mutual funds cards that open filtered holdings, mother’s holdings, optional combined investment values, existing asset-allocation targets and source links. Owner-gated server reads exclude the duplicate combined holdings tab, preserve units and identify missing quotes or reconciliation issues instead of substituting zeros. Refresh failures retain previously loaded values in the active view; quote freshness and source date labels stay distinct. No extra OAuth scopes, spreadsheet writes or transaction-performance claims are added. Calendar restores the familiar schedule-first day/week arrangement, moves coverage below the calendar and keeps Month as a secondary toolbar action. Remembered Month views reopen as Selected Day; saved dates, category filters and event records are preserved. Shared-link drafts also handle browser history and page-restoration events, retaining explicit save and cancel. Quick Links search waits for account loading so initial account verification cannot clear a newly typed query. Manual Time away controls record departure and return taps, keep editable outing history through existing account sync and offer explicitly confirmed Google Calendar export with retry-safe event IDs. Outings stay separate from calendar totals; later edits do not silently change the exported copy. No location tracking is used. Saved-link cards expose labelled pencil Edit and trash Delete icons, retaining confirmation for deletion and a compact editor. Confirmed changes retain review status, history, collection and pinning; Cancel and Escape discard drafts. Duplicate checks remain separate from Quick Links. Signed-in saved-link capture suggests a public page title after a short debounce without overwriting manual or shared titles. Bounded server lookups validate public addresses, pin DNS results and recheck redirects; unavailable titles retain the website fallback and saving never waits. Saved Instagram posts and reels offer compact opt-in isolated previews on cards and in review sessions. Preview frames load only after Load preview; hiding or advancing removes the frame. Canonical post paths strip tracking parameters, and an original-post link remains available when previews fail or are restricted. Previewing does not persist media or credentials and no review state changes automatically. Quick Links searches shortcut names, descriptions and websites within existing groups and retains pinned-first ordering. Named groups preview available unique web destinations before explicit bulk opening, with individual links for popup restrictions or groups over ten. Search and previews do not modify records or include Saved for Later. Saved links offer tomorrow, weekend and custom reminder dates through existing account sync. Due today includes overdue dates and excludes completed links; review sessions use the matching due list. Snoozing changes only the reminder date, preserving status and history. Save link ignores stale dialog cleanup events so a reopened form stays visible. Saved for Later separates search and status tabs from collapsed Filters and Manage tools. Selection reveals bulk actions; compact rows retain details and actions, while a running session hides the list. Saved records and Quick Links remain separate and unchanged. Saved for Later adds five-item and ten-minute review sessions using the filtered unreviewed order at session start. Complete uses existing reviewed-status sync; Keep for later and Skip only advance locally. Time limits and closing never complete records automatically; session progress is temporary. Supported installed browsers can receive text/link shares through a bounded POST receiver that opens an unsaved draft; the redirect carries content in a fragment which is removed after reading. The share receiver does not fetch the linked page; the separate form title lookup may do so. Clipboard paste is user-initiated, with manual paste as the fallback; iPhone share-target availability is not assumed. Tasks show unresolved prerequisites, missing references and dependency cycles with direct source navigation. Active recurring subscription reviews flag periods lacking recorded payment evidence from known history, excluding unsupported cycles and ambiguous cycle changes; gaps do not mean unpaid. Optional document expiry dates save on existing task, subscription and asset references and appear in the snoozable Reminders inbox without deleting files or changing deadlines. Browser delivery remains separate. Quick Link groups are optional account-synced shortcut metadata, with temporary group filtering; Saved for Later remains independent. Sync Center adds a local pending-record preview with protected-note titles masked and separate tracker-queue limitations labelled. Notes compare a selected saved version with the current editor title, text and checklist without sending content externally. Safe project rename previews task and target-date counts, refuses existing destinations and stale previews, carries recurring templates and keeps milestone names and dates unchanged; account-scoped guarded Undo restores the touched records. Calendar coverage reports actual Google and Outlook query windows and partial sources instead of inferring coverage from event dates. Habit schedule changes record effective local dates prospectively with bounded account-synced history; trends distinguish known recorded settings from unknown earlier history and retain all check-ins. Expenses & Budget lists exact date/item/debit candidate groups across loaded journals with links to identified rows, without merging, deleting or adjusting totals. Workspace saves distinguish invalid JSON from temporary storage failures and report a new revision only after a successful save. Habit merging preserves known completion dates unless explicitly replaced, while retaining unchecking, deletions, ordering and full replacement. Weekly habits update their stored streak through the existing weekly calculation. Google token lookup recognises secure and legacy chunked session cookies. Outlook dashboard and pagination share refresh work within each server process, persist rotated credentials before success and distinguish reconnect-required responses from temporary failures without using expired tokens. Database backup restore retains both snapshot and current Recycle Bin entries with current entries winning duplicate IDs, under the existing version guard and safety snapshot. External backups write and verify immutable workspace snapshots before attachment copying, apply an elapsed-time budget to Blob operations, report deferred work and clean expired snapshots even when today’s slot already exists. Time Audit CSV neutralises formula-like text, task direct links render only HTTP/HTTPS protocols and tracker error responses omit demo data. Frame headers allow authenticated PDF/image previews to choose SAMEORIGIN while downloads and other pages retain DENY. Personal classification keywords, workload/all-day policy, OAuth scopes and existing stored records are not migrated.",
  },
  {
    id: "2026-12-07-consistent-overview-cards",
    date: "2026-12-07",
    title: "Consistent Overview cards",
    details:
      "Workspace rechecks use account-bound conditional reads to avoid retransferring unchanged JSONB data. Tracker reads project only tracker fields. Core and tracker reads coalesce focus/visibility bursts and abort stalled checks after 20 seconds without deleting local records. A downloadable active-tab Edclub extension reads the selected typing subject’s visible stats, previews source data, and opens an authenticated Routino confirmation page. Confirmed snapshots and new visible dated WPM check-ins save through existing account/revision checks; no password storage, private API calls or background sync is introduced. Typing Progress gains a charcoal stats panel with source tabs, metric coverage, calendar-spaced daily WPM points and selectable day details. Dated source-reported website summaries stay separate from imported session averages and period filters. Typing practice tools add an editable monthly check-in calendar, existing weekly targets, source-specific imported WPM/accuracy/time and locally parsed JSON/CSV previews with explicit confirmation and duplicate detection. Imported metrics and actual haircut occurrence dates save through existing account sync; old daily check-ins are not reclassified as haircuts. Days-since habits support recording or correcting their anchor date, preserve existing history and stay outside daily completion totals and insights. Typing habits show unique valid recorded practice days through today, Monday-to-today check-ins and a secondary calculated current streak. Check in / Practised today uses the existing reversible habit toggle and account sync. No completion dates are embedded in code or migrated. Other daily habits retain their existing behavior. All main Overview content cards—schedule, priorities, week, inbox, focus, Saved for Later, meeting follow-ups, Quick Links, Drive and Scratchpad—use matching 440-pixel frames. Long lists scroll inside keyboard-focusable regions while headings and footer actions remain visible. Original content, ordering, saved widget preferences and actions are preserved; phone cards remain stacked. Saved for Later and Focus footer shortcuts keep compact left-aligned hit areas instead of stretching across the card. The next saved-item preview keeps its label, title and arrow readable on hover and keyboard focus.",
  },
  {
    id: "2026-12-08-a-durable-time-audit-archive",
    date: "2026-12-08",
    title: "A durable Time Audit archive",
    details:
      "Task insight panels share compact icon headings, metric badges and bounded scrolling while retaining their existing controls. Time Audit reuses an account-scoped in-memory snapshot and skips unchanged archive page transfers using a content fingerprint; changed archives reload safely. Investment Journal also displays the sheet’s written school-phase and university calculations in expandable sections, separate from totals and newer detail rows. Investment Journal reads real summary and annual fee rows, derives blank scholarship cells transparently, flags conflicting source totals and removes hardcoded chart fallbacks. The Family & Supporter Contributions section is removed. Monthly payments keeps a fixed header, grouped monthly totals and collapsible counting notes; history search has compact primary filters, expandable date/amount filters and unchanged CSV export. Expense duplicate review uses a compact count and bounded candidate list; journal-year comparison groups source/month controls and a scrolling category table without changing matching or calculations. Supporting subscription records use consistent full-width compact disclosures, including documents and payment history, with visible red keyboard focus. Individual subscription cards keep price/edit/renew controls at the top and group renewal payments and supporting review side by side, with compact reasons and preserved history/documents. Subscription review panels use compact icon headers, bounded lists, grouped budget fields and quieter evidence disclosures while preserving decision, reconciliation, budget and usage behavior. Airtel saved-plan cards separate remaining validity, start/end and payment dates, with allowance chips and benefit tiles that preserve usage-confirmation labels. Airtel transaction import groups preparation and preview, keeps format help expandable and preserves the plan; Gmail receipt search groups compact filters and retains explicit original-message review and payment confirmation. Tracker account status uses a compact strip with state-specific icons while preserving save messages and recovery actions; no save timestamp is inferred. Calendar coverage separates each provider’s loaded window, fetched/partial status and check timestamp into compact cards with an explicit unreported state. Today queue has a compact count, today/overdue labels, a bounded scrolling list and a loaded-records empty state without changing source deadlines or record navigation. Time away uses a fixed header and privacy footer, a clear departure/return action and scrollable dated history cards with duration badges; editing and confirmed calendar export retain their existing behavior. The custom-range disclosure uses a compact chevron, rounded hover state and visible keyboard focus. Custom Time Audit ranges compare elapsed activity and daily averages using existing categories. Typing milestones derive unique saved check-ins and source-specific dated WPM bests without writing completions. Saved takeaways are visible/searchable with a local filter. Calendar day/week/month hints distinguish reported coverage from unknown dates, including missing connected-source metadata; coverage does not guarantee availability. Help & User Guide opens the canonical public guide from desktop/mobile navigation. Calendar history displays a compact status badge and prominent count/earliest-date tiles, with per-calendar checkpoints and exclusions inside Calendar progress. Monthly insights use compact summary tiles, category share bars, a clearer month selector and collapsible calculation notes. They split elapsed activity at local month boundaries and link to the filtered event log. Typing Progress compares Monday-to-today with matching weekdays last week per source, separate from lifetime snapshots. Overview resurfaces one eligible saved link over a week old per day on this device, with existing snooze/review actions; visibility and ordering remain in Customise Overview. Calendar history reads show saved pages progressively, stop stalled reads and offer a read-only retry; timeline milestones have stable unique IDs. Release highlight date ranges use fixed month labels, spaces and punctuation so server and browser text match during hydration. The landing page introduces the daily workspace with a direct no-sign-in interactive preview and shorter release entries while retaining searchable timeline details. Google Calendar activity history is saved separately from the workspace with account/calendar/event keys, atomic page checkpoints and expiring worker leases. Date-unbounded Google backfills resume in bounded batches. Incremental sync tokens include old edits, cancellations and upcoming events; expired tokens trigger an explicitly incomplete reconciliation without clearing the visible saved archive first. Time Audit reads the database, shows calendar progress and the earliest eligible activity date, and preserves category filters and outing controls. Holiday/birthday calendars, all-day reminders and excluded titles do not affect archive counts or earliest dates. Oldest-first sorting, event years and paged rows make older history accessible. The optional Apps Script remains a separate recent-data Sheets export. Background credentials are encrypted per account; browser batches work locally and the protected daily cron requires deployment configuration.",
  },
  {
    id: "2026-12-08-more-reliable-background-refreshes",
    date: "2026-12-08",
    title: "More reliable background refreshes",
    details:
      "Outlook availability preserves free, working-elsewhere, tentative and cancelled states for focus planning. Booking rechecks query the selected buffered time range for both providers. Local setup and CI use the Node 22 major, with a documented 22.13.0 minimum for the installed dependencies. Expanded timeline entries use short grouped reading guides, with original change notes available separately and still searchable. Outlook disconnect confirms configured storage deletion and reports failures so it can be retried. Google OAuth refresh, Google API requests and tracker sheet reads have server-side timeouts; caller cancellation is preserved. Focus bookings, renewal alerts and delete undo use account-scoped request IDs, so retries return the original calendar event instead of creating duplicates. Document cleanup reserves unused paths under a workspace lock and uses a database trigger to reject racing saves or restores that would reattach a removed file. Focus edits/deletes require private Routino metadata or an independently saved legacy Google booking in the current account, rather than trusting a title prefix. Google and Outlook focus checks share in-flight requests and a short cooldown. Stalled reads end after 20 seconds while preserving loaded data, manual refresh and deeper inbox pages. Drive metadata reads also abort on timeout or unmount. Workspace and tracker GET responses expose request-local auth, database and total Server-Timing durations without account identifiers. Smooth scrolling declares the Next.js route-transition attribute.",
  },
  {
    id: "2026-12-09-food-and-meals",
    date: "2026-12-09",
    title: "Food & meals in Time Audit",
    details:
      "Time Audit includes an editable Food & meals category with fish, soup, chicken and common meal keywords. Shared meal, chai, coffee and cooking keywords move into Food & meals; unrelated categories, keywords, colours and order are preserved. Save Rules uses the existing account sync flow. Calendar entries are not edited. Review & plan your time adds a searchable uncategorised queue and event-specific corrections stored in workspace preferences, with Use rules again to remove a correction. Rule impact previews count changed loaded events and elapsed time, respecting event corrections. Optional weekly minimum or maximum category targets compare Monday-to-now loaded activity and remain separate from scheduling. Corrections and targets use account sync and preserve original calendar records. Event match explanations distinguish keyword priority, explicit corrections and fallback. New correction saves retain up to 100 history records with guarded undo; earlier timestamps are not invented. Coverage labels distinguish incomplete reads, partial archives and fully loaded Google history without implying complete Outlook coverage. Weekly recaps compare matching weekdays and local time last week, with uncategorised time, category differences and target progress. Uncategorised review prefills the event title as a reusable phrase and places Save rule for matching events before the separate one-event correction option; impact is shown before saving. Repeated titles can be grouped for reusable-rule review. Rule previews expose shared keywords and loaded titles matching multiple categories, with priority unchanged. Existing account-synced last-rule undo remains available. Up to 20 saved event-log views retain range, category, search and sort; weekly targets show remaining daily pacing based on loaded activity. An editable Josh Talks category recognises joshtalks, josh talks, josh talk and josh-talks titles without moving existing keywords or reordering existing categories. Projects recognises the supplied app and development project names with specific phrases ahead of general rules; unrelated keywords and existing category order remain intact. INSTAA uses an exact case-sensitive title rule; Instaa, instaa and longer titles continue through existing rules. Shared-keyword warnings compare rules with the same matching mode; exact-title matches remain separately explained. An additive editable ISAC category recognises isac titles case-insensitively through existing keyword matching, preserving prior categories and corrections. MF360 has its own editable category ahead of broader matches without deleting the existing Study / Work keyword; explicit event corrections still win. Rule saves read the latest local workspace preferences, verify the account and rule baseline, preserve unrelated preferences and use the existing database sync queue with pending/conflict status. Routine dashboard reads omit separately loaded tracker archives; save validation projects only merge dependencies and revision guards. Tracker checks compare account-bound content tags and unchanged polls return no tracker payload. Tracker saves acknowledge only revision and save time. Full exports, source records, backup snapshots, local queues and existing conflict controls remain available. Recognised database quota failures pause automatic core workspace and tracker attempts for that account until Retry sync; pending queues remain on the device. Sync Center distinguishes unconfirmed local changes and exports only the selected account’s pending outboxes without clearing them. Bulk rule preview stages up to 100 phrases and shows loaded-history impact before a single save through the existing queue. Rule conflict review retains category priority; optional whole-word matching changes only selected normal keywords and preserves exact-case titles, corrections and rule undo. Document-retention review checks candidate references inside Postgres across live and backup JSON, including unknown fields and ambiguous keys, without downloading backup bodies. Coverage and bundles read document fields; health checks include notes, habits and links. Core sync fingerprints projected content, detects direct writes and restores, and refreshes save-time metadata separately. Metadata-only sync skips redundant saves without treating explicit empty arrays, deletions or resets as empty. Existing backup retention, polling, account checks and revision conflicts remain in place.",
  },
  {
    id: "2026-12-10-shared-link-handoff",
    date: "2026-12-10",
    title: "Keep incoming shared drafts",
    details:
      "Incoming shared URLs remain recoverable through a reload while account loading and dialog initialization are pending. Each received share initializes its own form; an earlier dialog or account cannot clear or save a newer draft. The matching dialog acknowledges initialization before the URL fragment is consumed. Cancel still saves nothing, explicit confirmation saves once, and ordinary background account checks preserve edits in an open draft. Quick Links regression checks wait for the mounted account-ready widget before checking exclusions or scrolling. Existing synchronization, polling, quota safeguards and backup behavior are unchanged.",
  },
  {
    id: "2026-12-10-calendar-hydration",
    date: "2026-12-10",
    title: "Consistent calendar rendering",
    details:
      "Overview dates and habit dates start from the same serialized calendar day in server HTML and the first browser render, then resume local midnight and focus refreshes. Day/week labels and the initial monthly review stay consistent across server and browser timezones; a selected review month stays selected. Time Audit, quota recovery, sync, retention and backup behavior are preserved. The Phase 1 empty-transfer comparison uses a hash-pinned verbatim historical route fixture so it also works in a shallow CI checkout, retaining identical synthetic before/after byte, request and backup-preparation assertions.",
  },
  {
    id: "2026-12-25-responsive-placement-filters",
    date: "2026-12-25",
    title: "Keep placement filters clear",
    details:
      "The Placements search field stays full width above status and source filters until the layout has room for both columns, preventing the input from collapsing or overlapping nearby controls.",
  },
  {
    id: "2026-12-28-codex-token-expiry",
    date: "2026-12-28",
    title: "Track Codex token expiry",
    details:
      "Trackers reads the Codex Token Expiry sheet as a separate token source. It uses the same availability, cooldown, profile, sorting and copy-ready views as Antigravity while keeping its summary and rows independent. If that sheet read fails, previously loaded Codex rows remain visible as stale until a refresh succeeds; the sheet is read only.",
  },
  {
    id: "2026-12-28-external-backup-transfers",
    date: "2026-12-28",
    title: "Weekly encrypted external backups",
    details:
      "Scheduled encrypted external snapshots run once per UTC week and retry on subsequent daily checks if needed. Matching authenticated snapshots can be reused to reduce transfers. Internal backups and attachment checks remain daily, and manual external backups remain available.",
  },
  {
    id: "2026-12-28-incremental-calendar-history",
    date: "2026-12-28",
    title: "Sync calendar history incrementally",
    details:
      "Account-scoped checkpoints let each device apply calendar additions, edits and deletions without downloading the whole archive. New devices, expired checkpoints and calendar-source changes reload a full snapshot. Time Audit rules and corrections remain unchanged.",
  },
  {
    id: "2026-12-28-adaptive-workspace-sync",
    date: "2026-12-28",
    title: "Adaptive workspace sync",
    details:
      "Workspace and tracker checks follow activity, with 30-second active, two-minute idle and five-minute extended-idle intervals. Hidden tabs pause checks, supported browsers coordinate polling across tabs, and returning or reconnecting checks promptly. Pending saves retain their existing behavior.",
  },
] as const;

/** Derive display metadata from the visible highlights, never from the wall clock. */
export function getReleaseHighlights<T extends { date: string }>(updates: readonly T[]) {
  const items = [...updates].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const dates = items.map((item) => item.date).sort();
  // Intl.formatRange uses runtime ICU/CLDR punctuation and spacing, which can
  // differ between Node and browsers even with an explicit locale/time zone.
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
  const parts = (date: string) => {
    const [year, month, day] = date.split("-").map(Number);
    return { year, month, day, label: `${months[month - 1]} ${day}` };
  };
  let dateRange = "";
  if (dates.length) {
    const first = parts(dates[0]),
      last = parts(dates[dates.length - 1]);
    dateRange =
      dates[0] === dates[dates.length - 1]
        ? `${first.label}, ${first.year}`
        : first.year !== last.year
          ? `${first.label}, ${first.year}–${last.label}, ${last.year}`
          : first.month !== last.month
            ? `${first.label}–${last.label}, ${last.year}`
            : `${first.label}–${last.day}, ${last.year}`;
  }
  return { items, dateRange, count: items.length };
}
