<div align="center">

  <h1>☀️ Routino</h1>

  <p align="center">
    <a href="https://github.com/Itssanthoshhere/Routino-Daily-Dashboard">
      <img src="https://img.shields.io/badge/Repository-Routino--Daily--Dashboard-8b6b3f?style=for-the-badge&logo=github&logoColor=white" alt="GitHub repository" />
    </a>
    <a href="https://github.com/Itssanthoshhere/Routino-Daily-Dashboard">
      <img src="https://img.shields.io/badge/Stack-Next.js_·_TypeScript_·_Tailwind-1f2937?style=for-the-badge" alt="Next.js, TypeScript, and Tailwind CSS" />
    </a>
    <a href="https://github.com/Itssanthoshhere/Routino-Daily-Dashboard">
      <img src="https://img.shields.io/badge/Google-Gmail,_Calendar_%26_Drive_Metadata-6f8a61?style=for-the-badge&logo=google&logoColor=white" alt="Google Gmail, Calendar, and Drive metadata integrations" />
    </a>
    <a href="https://github.com/Itssanthoshhere/Routino-Daily-Dashboard">
      <img src="https://img.shields.io/badge/Trackers-Subscriptions_%26_Airtel_History-059669?style=for-the-badge&logo=googlesheets&logoColor=white" alt="Subscription management and Airtel recharge history" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge" alt="MIT License" />
    </a>
    <a href="CONTRIBUTING.md">
      <img src="https://img.shields.io/badge/PRs-Welcome-brightgreen?style=for-the-badge" alt="PRs Welcome" />
    </a>
  </p>

  <a href="https://getroutino.vercel.app" target="_blank">
    <img src="https://img.shields.io/badge/🚀_OPEN_LIVE_DASHBOARD-getroutino.vercel.app-a4161a?style=for-the-badge&logo=vercel&logoColor=white" alt="Open Live Dashboard" />
  </a>

  <p align="center">
    <em>A calm, responsive workspace for your schedule, messages, tasks, notes, routines, and focus. Bring Google Calendar, Gmail, Drive file metadata, and Microsoft Outlook together with subscription management and recharge history.</em>
  </p>

  <p align="center">
    <code>nextjs</code> · <code>react</code> · <code>typescript</code> · <code>tailwindcss</code> · <code>dashboard</code> · <code>productivity</code> · <code>daily-planner</code> · <code>desk-sheet</code> · <code>google-calendar</code> · <code>gmail-api</code> · <code>outlook</code> · <code>microsoft-graph</code> · <code>google-keep</code> · <code>subscription-manager</code> · <code>recharge-tracker</code> · <code>zero-knowledge</code> · <code>aes-256-gcm</code> · <code>focus-timer</code> · <code>habit-tracker</code> · <code>open-source</code>
  </p>

  <p align="center"><a href="docs/user-guide.md"><strong>📖 Read the User Guide</strong></a> · <a href="CONTRIBUTING.md">Contribute</a></p>

</div>

---

## 📌 Overview

Sync Center’s Data health panel can copy a read-only diagnostic summary with release, sync, pending-change, quota-pause, last-known backup and recovery-option status. It omits account identifiers, credentials and workspace contents, and skips remote health requests while quota pause is active. Its local Sync & storage activity view estimates successful core workspace response sizes observed by this browser over seven days; it is not provider usage and excludes uploads, other devices and database-internal transfer. The history stores response metadata only and can be cleared without changing workspace data. Test a downloaded JSON backup locally against the restore validators and see change counts against loaded data; the drill does not upload the file or change records and does not test database restoration. Sync Center keeps the ten latest successful backup checks per account in this browser as file and preview metadata only. A device handoff checklist shows core queue and tracker-save status before moving between devices; it reads existing status and does not trigger sync. The Sync Center troubleshooting guide explains current save states and existing recovery steps without triggering sync or changing records. See the [architecture guide](docs/architecture.md) and [sync benchmarks](docs/sync-benchmarks.md) for the data flow and synthetic measurements.

Sync Center exposes its dialog state to assistive technology. The restore drill uses one keyboard file selection control, and Data health is a named region.

On startup, the workspace retains its verification when the dashboard identifies the same account. A conditional response without a verified workspace triggers an authenticated workspace read before sync resumes.

Habit cards show total check-in days, the current streak and the last check-in. View history opens the monthly editor. Days-since habits retain their elapsed-time display.

**Routino** is an open-source personal workspace for your calendar, inbox, tasks, notes, routines, focus and personal trackers. Plan your day, capture what matters and review your progress on phone, tablet or desktop.

The Cinema tracker under Trackers reviews recorded cinema expenses against same-day calendar events whose titles contain cinema, theatre or theater. Movie-only and OTT event titles are excluded. Each recorded visit remains separate, including repeated movies and multiple visits on one date. Confirm or edit the suggested movie title, or browse all expenses to identify untagged visits. Reviews sync with tracker records without rewriting the expense journal or calendar. Separate FamPay and PG journals can be selected individually to avoid overlapping totals.

Time Audit adds editable suggestions for career, health, household, technology, study, family and errands, plus meal, social and screening keywords. Suggestions also update compatible custom category names such as Food & meals and Health & fitness. Existing rule priority and event corrections remain intact. Ambiguous titles remain available for review.

Routine core sync compares projected content so tracker-only edits avoid downloading unchanged core collections; save timestamps remain fresh. Document coverage, bundles and health checks read their required fields, and retention reviews check live/backup references inside PostgreSQL. Empty core sync skips redundant saves while preserving pending deletions and explicit resets. Full exports and backups remain available as before.

Workspace and tracker polling checks every 30 seconds during activity, every two minutes after two minutes idle, and every five minutes after ten minutes idle. Hidden tabs pause polling. Browsers with Web Locks and BroadcastChannel share one polling tab per account and sync channel; other browsers poll independently. Returning to the app or reconnecting checks promptly, and pending saves and manual sync remain available.

Workspace reads default to core fields. Conflict review uses the core scope, and typing previews request only habits and the core revision. An explicit `scope=full` request retains the complete server snapshot for recovery tools. Manual JSON export controls estimate the size of the loaded portable data locally before download. Scheduled backups remain independent.

On PostgreSQL, workspace and tracker polling use account-scoped record fingerprints. Initial and manual refreshes load a snapshot. Subsequent checks return changed records and ordered IDs, including deletions. Fields without unique record IDs use whole-field updates. Other storage providers retain the existing snapshot protocol. Checkpoints live in memory while the page is open and never replace pending local changes or backup copies.

Device activity reports while the app is visible and online, after device-status changes and at a four-minute heartbeat. Tabs in the same browser profile share a report throttle, while each device reports independently. Recognised database quota failures pause automatic device reports alongside workspace sync until an explicit Retry sync.

Scheduled encrypted external backups run once per UTC week, starting Monday, and retry on subsequent daily checks if needed. Their freshness warning allows eight days for the weekly run and one retry day; daily internal database snapshot warnings retain a 48-hour threshold. Internal database snapshots and attachment backup checks remain daily. Manual external backups remain available. Matching authenticated snapshots can be reused to reduce database transfers. External snapshot retention remains 30 days.

Calendar history uses account-scoped checkpoints and a local read-only archive cache to download event changes and deletions. Reopening a cached archive checks its version before requesting event data, so unchanged history does not download another full snapshot. New devices, checkpoints older than 100,000 changes, and calendar-source changes use a full snapshot. Calendar tracking is installed transactionally on first use, requiring the configured database role to create tables, functions and triggers. If installation is unavailable, the existing full-history protocol remains available. Signing out clears the calendar cache.

Calendar labels share a serialized day for the initial server/browser render, then follow the browser’s local date and existing midnight/focus refreshes. Phase 1 transfer measurements use a hash-pinned historical fixture and work with shallow CI checkouts.

**[📖 Read the User Guide](docs/user-guide.md)** for walkthroughs, connection requirements, sync troubleshooting, privacy and self-hosting setup.

## 🧭 Getting started

1. Open **[Routino live](https://getroutino.vercel.app/)** and choose **Try the live preview**. No sign-in is needed; the interactive sample uses fictional data.
2. Choose **Launch Workspace** to explore the full app. Connect services only when you want your own data; see [what works in demo mode](docs/user-guide.md#try-routino) and [connection/privacy requirements](docs/user-guide.md#setup-and-privacy).

Inside the workspace, **Help & User Guide** in the sidebar opens the detailed guide in a new tab.

## ✨ Features

| Area                        | What you can do                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Overview & Calendar**     | Review your day, arrange cards, find focus time and inspect loaded appointments.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Tasks & Saved for Later** | Capture tasks or links, organise projects, schedule repeats and review saved items. Incoming shared links keep their draft through account loading and reloads during handoff; cancellation stays separate from saving.                                                                                                                                                                                                                                                                                                                                                                               |
| **Notes, habits & focus**   | Keep ordinary or protected notes, record practice days and run task-linked focus sessions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Inbox & Drive**           | Connect Google or Outlook for message/calendar previews; browse Google Drive file metadata.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Time Audit**              | Explore calendar history and monthly comparisons, explain classifications (including Food & meals, Josh Talks, ISAC, MF360, exact uppercase INSTAA and named Projects rules), undo corrections, group repeated titles, save event-log views, inspect rule conflicts, preview phrase batches and optional whole-word matching, review weekly recaps with target pacing, and record time away.                                                                                                                                                                                                          |
| **Trackers & Finance**      | Review expenses, subscriptions, recharges, cinema visits, typing progress, assets and a read-only investment workbook; track Antigravity and Codex token cooldowns from separate spreadsheet tabs. Typing includes a navigable check-in calendar, weekly goals, source-separated imported session metrics, saved website snapshots, milestones and previewed imports, saved through the existing habit sync. Cinema review compares journal expenses with same-day cinema/theatre calendar titles, excludes movie-only/OTT events and keeps repeated visits separate without changing source records. |
| **Sync & recovery**         | Inspect pending saves, offline status, Undo and configured backup/recovery tools; recognised database quota failures pause automatic workspace retries, with local pending-change export and explicit recovery.                                                                                                                                                                                                                                                                                                                                                                                       |

Find detailed steps and data requirements in the **[User Guide](docs/user-guide.md)**.

<a id="run-locally"></a>

## 🚀 Run locally

Use **Node.js 22** (at least **22.13.0**) and npm. The `.nvmrc` file selects the same Node major used by CI; with nvm installed, run `nvm install` and `nvm use` before installing dependencies.

```bash
git clone https://github.com/Itssanthoshhere/Routino-Daily-Dashboard.git
cd Routino-Daily-Dashboard
npm ci
cp .env.example .env.local
```

For a preview-only start, edit `.env.local`: leave Google and optional storage credentials blank instead of using template placeholders, and set a generated `NEXTAUTH_SECRET` (`openssl rand -base64 32`). If you also set `AUTH_SECRET`, use the same value.

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). For personal accounts and persistence, follow [service and storage setup](docs/user-guide.md#setup-and-privacy); [environment variables](docs/user-guide.md#environment-variables) and [deployment instructions](docs/user-guide.md#deploy-to-vercel) are in the guide.

## 🤝 Contributing & license

Contributions are welcome—see [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). Report vulnerabilities through the [Security policy](SECURITY.md).

Routino is distributed under the [MIT License](LICENSE).
