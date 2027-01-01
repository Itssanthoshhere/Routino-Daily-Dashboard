<div align="center">

  <h1>📖 Routino User Guide</h1>
  <p><em>Find a tool, try a workflow, and understand where its data comes from.</em></p>
  <p><a href="../README.md">← Back to Routino</a> · <a href="https://getroutino.vercel.app/">Try the live preview</a> · <a href="../CONTRIBUTING.md">Contributing</a></p>

</div>

---

## 🧭 Contents

- [Try Routino and choose a workspace](#try-routino)
- [Plan your day](#planning-your-day)
- [Capture tasks, links and quick thoughts](#capturing-tasks-and-links)
- [Keep notes and linked records](#notes-and-linked-records)
- [Use Time Audit and record time away](#using-time-audit)
- [Build habits and review typing practice](#habits-and-typing)
- [Manage trackers and Finance](#managing-trackers)
- [Troubleshoot sync and recover data](#troubleshooting-sync)
- [Connect services, protect data and self-host](#setup-and-privacy)
- [Verification and development reference](#development-reference)

---

<a id="try-routino"></a>

## 🧭 Try Routino and choose a workspace

**Where:** [Live landing page](https://getroutino.vercel.app/) → **Try the live preview**, or **Launch Workspace** for `/dashboard`.

**Help in the app:** Choose **Help & User Guide** in the desktop sidebar or **Open menu** on compact screens. It opens this public guide on GitHub in a new tab and needs internet access; it does not send workspace records.

**How:** In the fictional landing preview, switch tabs, check a sample task, edit the demo note, or start/pause/reset the timer. **Reset demo** restores the sample state. Open the workspace when you want to explore the full screens; compact screens put secondary header actions in **Workspace tools** and navigation under **Open menu**.

**Availability:** The public preview needs no sign-in and never changes account data. Its in-memory demo edits are not a saved personal workspace. Workspace tools use browser/account storage as described below; connected services need their own setup.

| What you want to use                                                 | Demo or connection requirement                                                                                                                                   |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Interactive task checkboxes, note draft, timer and sample navigation | Public landing preview; fictional data, no sign-in.                                                                                                              |
| Your own tasks, notes, habits, focus records and saved links         | Workspace tools; browser-local/offline behavior depends on the loaded workspace. Sign in with configured durable storage for account saves and multiple devices. |
| Real calendar, mail and Drive listings                               | Google connection with requested permissions; optional Microsoft connection for read-only Outlook.                                                               |
| Full Google history and manual outing history                        | Signed-in workspace; Google + PostgreSQL for the archive. Google is needed only if you explicitly export an outing to Calendar.                                  |
| Sheet-backed trackers and Finance                                    | Configured spreadsheet source and matching owner account; not the fictional demo totals.                                                                         |
| Recycle Bin and database snapshots                                   | Neon Postgres account storage; optional private Blob for encrypted external copies/uploads.                                                                      |

See [connections and privacy](#setup-and-privacy) before connecting personal sources.

### Navigation, preview and release history

The landing-page electricity demo accepts current/previous readings, elapsed days, a per-unit rate and one to four people. It projects average daily use over 30 days and splits the estimated flat-rate cost equally, without saving inputs. Fixed charges, taxes and slab tariffs are excluded; invalid or incomplete values hide the estimate until corrected.

The landing dashboard preview supports demo navigation, expandable calendar events and messages, task checkboxes, habit toggles, an overview tracker snapshot, a note draft and a focus timer. Demo records stay in page memory and never alter account data. Only the selected demo tab is remembered in session storage for the current browser tab; Reset demo restores all fictional records and clears that preference. The landing logo returns to the top without reloading.

The whole-day feature explorer groups tools into four selectable stages: morning clarity, progress, everyday organisation and recovery. All twelve feature descriptions remain available through these stages.

Landing FAQs include expandable answers, topic shortcuts that open the corresponding answer, and related feature links in a responsive sidebar. Landing controls include visible keyboard focus, a skip-to-content link, larger touch targets and reduced-motion support.

**Phone and iPad layouts:** Below 1280px, the compact header keeps navigation, search and Quick Capture visible; **Workspace tools** contains Undo history, Reminders, Sync Center, notifications and profile controls. The sidebar becomes a drawer, tracker navigation uses a labelled selector, and renewals/yearly journal summaries expand on demand. At 1280px and above, desktop navigation remains visible. Phone expense transactions use readable cards; tablet/desktop use the table with the same filters and pagination. Phone task actions stack below the task content, with horizontally scrollable view/filter controls. See [mobile review and verification coverage](mobile-review.md) for viewport checks and remaining physical-device verification.

**Return to your place:** Reopening `/dashboard` remembers the last section, tracker and vertical scroll position on this device, separately for each account. Explicit section links, anchors, setup flows and Capture/Focus shortcuts take priority. Restoration briefly retries while asynchronous content mounts and stops immediately when you touch, scroll, type or use browser history. This saves navigation metadata locally; it does not save open dialogs, unsaved forms, tracker filters or additional journal rows loaded with Show More. Storage restrictions or changed page content can limit restoration. Existing open-app resume/sync behavior remains in place.

**What’s new** in the header (inside **Workspace tools** on compact screens) lists recent updates and the release marker included in the currently loaded app. It opens on demand and does not alter account data or check for newer deployments. Release entries and their marker are maintained together in `lib/releaseNotes.ts`; refresh or reopen the app after deployment to load an updated version.

Highlights show at most six short updates, newest first; their date range and count come automatically from the displayed release entries. The list follows the loaded release rather than the current day.

Below the release highlights, a dated product timeline follows Routino from its first repository version to the current release. Milestones summarise features and fixes by development day; these dates are not deployment timestamps.

**Search the timeline** filters milestone titles, descriptions and dates locally, ignoring case. Multiple words must all match the same milestone. The result count updates as you type; **Clear** restores every milestone. Search resets when the panel reopens and does not change the release highlights or saved account data.

Matching text in milestone titles, descriptions and displayed dates is highlighted while searching. Clearing the search removes the highlights.

A **New** badge appears when this browser has not viewed the loaded release marker. Opening What’s new clears it, including in other tabs of the same browser. This is device-local and does not open the panel automatically. If browser storage is unavailable, the badge may return on a later visit.

---

<a id="planning-your-day"></a>

## 📅 Plan your day

**Where:** **Overview**, **Calendar** and **Inbox** in the sidebar; **Focus timer** opens with **F** outside text fields.

| Workflow                            | How to use it                                                                                                                                                                         | Demo / account requirement                                                                                                |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Pick your next action               | Start at **Overview → Today queue**, then open a task, saved reminder or renewal. **Daily review**, **Weekly review** and **Monthly review** explain the records behind their counts. | Full workspace reports use loaded records; the public preview only demonstrates sample content.                           |
| See appointments or find focus time | Open **Calendar**; use **Schedule Event**, **Find focus time**, **Month**, search or date navigation. Review a slot before approving a booking.                                       | Sample navigation is in the public preview. Real events need Google/Outlook; Google writes require explicit confirmation. |
| Follow up on an email               | Open **Inbox** or **Overview → Morning Brief**. **Save as opportunity** previews a task rather than sending a reply.                                                                  | The public preview uses fictional messages. Real Gmail/Outlook requires a connection.                                     |
| Record a focus session              | Choose an unfinished task in **Focus timer**, start, finish and review the recorded session.                                                                                          | The demo timer is interactive; real session history uses the workspace and account sync when configured.                  |
| Arrange the dashboard               | **Customise Overview** → show/hide, move up/down or collapse cards. **Reset Overview layout** restores defaults.                                                                      | Full workspace control; hiding keeps data. Signed-in preferences sync.                                                    |

**Calendar coverage hints:** Day and week views label the visible range as loaded, partial or not loaded using provider-reported ranges. In **Month**, empty checked dates show **0**; unknown/incomplete dates show **?**. Select a date for its source details. Missing metadata from a connected source prevents a complete-coverage claim. These are loaded-event counts, not a free/busy guarantee; booking rechecks providers.

Weather asks for browser location permission. Permission denial leaves it unavailable; location is not needed for the other workflows.

### 📅 Focus scheduling and meeting notes

**Find focus time** scans loaded Google, Outlook, and custom events for 15-, 25-, 30-, 45-, 60-, or 90-minute openings over the next seven days (local 08:00–20:00 by default). All-day events and overlaps block slots. Connected calendars are rechecked before booking; failed checks stop creation. Suggestions do not reserve availability, and concurrent calendar edits can still conflict.

**Reliable Google requests:** Concurrent requests share token refreshes and reuse refreshed access tokens until near expiry in a bounded server-process cache. Every request still validates the signed-in session; a server restart or another instance may refresh independently. Workspace records and session cookies are unchanged.

**Gap suggestions:** Quick 15 / 30 / 60-minute choices and Refresh suggestions help compare openings. Suggestions refresh each minute and when returning to the window. Review the task, local time, duration and destination before explicitly approving; changed selections invalidate the preview. Loaded calendar coverage may be incomplete.

**Focus planning:** Configure working days/hours and 0–120 minute breaks/travel buffers in **Find focus time**. Optionally restrict suggestions to overdue tasks, choose a task/slot, then approve booking. Buffers are rechecked before creation; task deadlines and recurrence stay unchanged.

**Completed focus history:** Choose a task before starting the timer. Finished work sessions retain task, date, and duration; breaks and stopped/reset sessions are excluded. Running timers use wall-clock time in background tabs; closing pauses them. History/preferences use account-scoped offline storage, revision-checked sync, and export/import.

Task focus events are created in your primary Google Calendar with a linked workspace copy. Reschedule/delete from Details; guarded **Undo** skips newer edits and recreates deleted future events with a new link. Outlook remains read-only.

**Create Meeting Note** prepares a Routino template with available event details and sections for notes, decisions, and actions. Existing linked notes reopen; unfinished checklists in unencrypted notes can become tasks with duplicate protection. This is not an automatic transcript, AI summary, or Google Keep write.

**Meeting follow-ups** on Overview collects unfinished checklist actions from unencrypted meeting notes. Open the note, open its linked task, or convert an action into a task. Completed/skipped linked tasks leave the follow-up list; locked note content is not exposed.

**Jump to date** opens a day and its seven-day strip; **Today** returns to now. Calendar remembers date, day/week view, and category per account on this device, but not search text.

**Calendar search** combines titles, dates, and categories across loaded events, beyond the selected week. Results open event Details; clearing search restores the calendar. Unloaded history is not searched.

**Colour events** provides ordered keyword rules, Google colours, whole-word/contains matching, exclusions, a **Colour guide**, and a read-only title tester. Preview a local **From / Through** range up to two years, then **Apply selected & save rules**. All-day, excluded, unmatched, and already-correct events are skipped. **Keep this colour** protects an event without recolouring it. Apply rechecks event versions and changes only Google `colorId`; Outlook/custom events remain unchanged.

**History & Undo** keeps the latest 10 colour batches and skips events changed since Apply. **Recover interrupted operation** releases stalled locks after two minutes; uncertain writes require a fresh preview. Workspace backups preserve colour settings/history but do not roll back Google Calendar colours.

### 📬 Live 48-hour Inbox badge

The desktop/mobile badge counts unread Gmail and Outlook Inbox messages received in the **last 48 hours**. Gmail excludes Promotions and Social, matching the app query. Counts come from paginated message IDs, rather than full-mailbox totals, search estimates, or the loaded preview size.

It refreshes with account sync/focus. Zero is valid; failed or incomplete pagination shows unavailable (`—`). The badge is hidden without a connected account. Requests are capped at ten 500-ID pages per provider; hitting the cap reports unavailable instead of a partial count. Preview estimates remain separately labelled.

### Daily planning and reviews

- **Overview → Saved for Later:** **Rediscover today** suggests an unread link saved at least a week ago, respecting future reminders. Open it, snooze until tomorrow or mark reviewed. One suggestion per account/device/day; snooze and review use the existing account save and Undo flow.

- **Customise Overview:** see the visible-card count, show/hide cards and use the arrows to change their order. Existing preferences and hidden-card data are preserved.

**Weekly review:** Expand Weekly review in Overview for Monday-to-now dated task completions, recorded focus minutes, daily/weekly habit progress, unfinished priorities, and active subscription renewals for today through six days ahead. Pauses are respected and days-since counters are excluded. Links open Tasks, Habits, Focus, and Subscriptions without changing records; all totals reflect loaded records.

**Focus linked to tasks:** Choose an unfinished task in the Focus timer before starting. Completed sessions retain their task ID and title; task cards in Tasks and Overview show minutes recorded today in your local timezone. The timer keeps intention/sound options collapsible and switches to a dedicated completion view. After saving a session locally, Continue prepares another focus session, Take a break prepares a five-minute break, and Mark task complete explicitly completes the linked active task using the existing repeat/Undo flow. Timers start separately; breaks and stopped timers do not count. Task completion failures keep the focus record, and account delivery follows existing sync status.

**Daily review:** Expand the compact panel in Overview, with four quick stats, three action cards and counting details under About these numbers, to review dated task completions today, overdue tasks, recorded timer minutes, tomorrow’s loaded calendar events and renewals needing a decision within 30 days (including overdue dates). Links open Tasks, Calendar and Subscriptions. Counts use recorded history, not estimates; older checked tasks without a completion date are excluded. The panel does not change records or fetch additional calendar coverage.

Weather uses browser location permission and Open-Meteo. If location is denied or unavailable, it shows **Weather unavailable**; it does not silently choose a city or perform an IP-location lookup.

Preferences → General offers **Accessible display** scaling (Standard, Large 112.5%, Larger 125%), reduced motion, and stronger contrast. **Customise Overview** hides/shows and reorders the available widgets without removing their data. Display/layout settings use account sync, conflict review, export/import, and recovery.

**Application progress:** Edit an `opportunity`-tagged task to choose **To apply, Applied, Interview, Offer or Closed** and an optional follow-up date. Task cards show the saved progress. Changes use normal task sync; the application deadline and completion checkbox stay independent. Follow-up dates are planning fields and do not send notifications. Existing opportunities default visually to To apply until edited.

**Morning check-in:** Open **Morning Brief** in Overview for up to four loaded Gmail messages from the past seven days, prioritising keyword hints for jobs, internships and placements. **Save as opportunity** previews a role name, source link and optional deadline before adding an `opportunity`-tagged task through normal account sync. **Add role from Outlook** captures a role manually. Duplicate confirmation is blocked; source messages and existing tasks stay unchanged. College Outlook, WhatsApp and Instagram DMs are external shortcuts, with no unread-count or connected-account claim.

- **Calendar:** opens with the familiar day/week layout; a previously selected Month view reopens as Selected Day. Saved dates, category filters and event records are preserved. Coverage details are below the schedule.

- **Calendar → Month** (toolbar): navigate months or select a month, then select a day for loaded events and unfinished dated tasks. Existing category filters apply. This does not fetch a full calendar archive or guarantee availability.

- **Overview → Monthly review:** follows Daily review and Weekly review. Expand the compact month-badged header and choose a current or past month. Icon-led activity cards and separate spending rows keep the report scannable; counting details remain expandable. Dated task completions, timer sessions and habit check-ins use loaded records only; journal debit totals and Summary-sheet figures remain separate per journal. The report never changes source records.

- **Focus timer → Completed focus sessions → Focus insights:** use the history search/date filters, then group by Task, Project or Month. Projects reflect current task assignments; deleted/unassigned tasks have no current project. Records are never rewritten.

- **Daily routine → Evening Reflection:** Tasks completed today uses dated completion activity in your local timezone and tasks still checked. Skipped, reopened, future-dated, deleted and undated legacy completions are excluded.

- **Daily routine → Morning Plan:** enter priorities or pick pending titles → Review priorities → inspect possible existing matches → Confirm priorities. Repeated draft titles are combined; unfinished matches are skipped by default. Explicitly check Create another only if you intend another task. Existing matching tasks are never edited.

- **Overview → Weekly/Monthly review:** expand the report and choose Export weekly/monthly review Markdown. Downloads retain the displayed counting rules, source states and separate journal/Summary figures. Review these private reports before sharing; exports do not modify saved records.

- **Calendar → Calendar coverage:** expand to see actual provider query ranges and partial failures. Empty dates outside those windows are not verified availability. Missing metadata says not reported; custom events do not establish provider coverage. The compact status header opens source cards showing loaded windows, fetch status and last check; opening it does not start a refresh.

- **Weekly review → Plan next week** lists unfinished carry-forward candidates and existing next-week deadlines. Select candidates, choose a date within the next calendar week, then **Preview carry-forward**. **Cancel planning** changes nothing; **Confirm carry-forward** uses existing task rescheduling and recurrence handling. Stale selected records block application. **Undo history** can reverse the supported changes while preserving unrelated edits.
- Bulk task and saved-link actions retain existing Undo. **Reminders → Preview bulk snooze → Confirm bulk snooze** now also registers in **Undo history**. It changes delivery times only; guarded Undo preserves unrelated preferences and refuses to overwrite newer edits to affected snoozes. Undo remains account/session scoped for 30 minutes, using the existing history.

- **Customise Overview** keeps existing reorder/hide controls and adds **Collapse / Expand** per widget. Collapsed widgets retain mounted content and drafts; hiding keeps data too. These choices use the existing account-synced Overview preference. Old preferences without collapsed widgets remain valid. A collapsed card exposes an Expand button without reopening settings; Reset Overview layout restores defaults.

Overview keeps its original content in matching 440-pixel list cards for Schedule, Priorities, Week ahead, Inbox, Focus, Saved for Later, Meeting follow-ups, Quick Links, Drive and Scratchpad. Long lists scroll inside each card while headings and footer actions stay visible. Scroll regions support touch, mouse and keyboard focus; phone cards remain stacked.

---

<a id="capturing-tasks-and-links"></a>

## ⚡ Capture tasks, links and quick thoughts

**Where:** **Quick Capture** in the header (**Q** outside text fields), plus **Tasks**, **Saved for Later** and Overview’s **Quick links** card.

| Workflow                  | How to use it                                                                                                                                                                                     | Demo / account requirement                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Capture something quickly | Choose **Task**, **Note**, **Scratchpad**, **Focus** or **Save link**. Review the draft before saving. **Customise Quick Capture → Save layout** changes the available shortcuts.                 | The public preview demonstrates tasks/notes/timer; full capture uses the workspace. Voice needs browser support and microphone permission. |
| Organise a task           | In **Tasks**, edit a deadline, checklist, estimate, project, tags or repeat schedule; inspect the repeat preview before saving.                                                                   | Full workspace; account sync needs sign-in/storage. Local parsing does not need a service connection.                                      |
| Save a link               | **Quick Capture → Save link → Paste copied link**, or paste manually; confirm **Save for later**. Use **Details & actions**, pencil **Edit**, reminder or review controls in **Saved for Later**. | The public demo has sample UI only. Real saves use the workspace; automatic title lookup needs sign-in/network.                            |
| Revisit an old link       | **Overview → Saved for Later → Rediscover today** offers one eligible older unread link on this account/device/day. Open, snooze until tomorrow or mark reviewed.                                 | Full workspace; requires an eligible dated save over a week old. Future reminders are respected.                                           |
| Keep a frequent shortcut  | **Quick links → Manage** edits shortcut records independently of Saved for Later.                                                                                                                 | Full workspace; the same URL may be saved separately in both lists.                                                                        |
| Find a record             | **⌘/Ctrl K** → type a query; use **Filters** or **Save current search** when needed.                                                                                                              | Searches loaded records only; connected-source results require those records to be loaded.                                                 |

Task/save-link actions do not send messages, buy anything or change the source website. Details below describe imports, duplicates, reminders and explicit confirmations.

### 🎙️ Voice capture and reading lists

Open **Q → microphone** to dictate into Task, Note, or Scratchpad, then review/edit the transcript before saving. Native browser speech recognition requires microphone permission and browser support. It may process audio through an online browser speech service; offline or entirely local recognition is not guaranteed. No separate speech API key is configured.

### Saved for Later

**Bulk reminder dates:** Select links in the full Saved for Later section → Set selected reminders → choose a date (blank clears) → Review reminder changes → Confirm. Only selected, currently visible links change; reviewed links remain reviewed and do not alert. Workspace Undo restores prior dates. Changed selections/records require a fresh review.

Overview shows a compact summary with review counts, one next-to-review link, and shortcuts to save a link or open the full section. Filters, imports, history, bulk actions and the complete list stay in the dedicated Saved for Later sidebar section.

Save Instagram reels and posts, videos, articles or any HTTP/HTTPS link from the sidebar or Quick Capture → Save link. Add an optional title, a note and tags; filter or favourite items and move them through To review, Reviewing and Reviewed. Reviewed links can be reopened.

Select links (including reviewed items) and export the current visible selection as Markdown or formula-safe CSV. Exports include saved URLs and text, not the original media, and never change records.

Weekly Review shows recorded saves, currently reviewed links from this week and overdue reminder counts, with a shortcut back to the list. Review history records future status changes with timestamps (up to 200 recent events per link); earlier history stays unknown and Undo restores the previous record.

**Needs review** shows unreviewed links with reminder dates due today or overdue, using your local day and existing filters; pinned links remain first. Future reminders and undated links remain in All saved. Platform, status, tag, Needs review, favourites and sort controls are remembered per account on this browser. **Reset view** restores defaults; search text and selections stay temporary. Opening a link from global search or a reminder temporarily reveals it without overwriting your remembered view. These view settings do not sync across devices. Reviewed links appear below unreviewed links in every sort.

Pin important links to keep them above other matches within their review group; unpinning restores the usual favourite/order ranking. Pins are saved with the saved-link record through account sync. Choose Newest first or Oldest first to sort timestamped saves beneath pinned items; legacy records stay undated and follow dated items. Existing records are never assigned fabricated dates.

Select links individually or select visible unreviewed items, then confirm **Mark selected reviewed**. Only the current filtered selection changes; workspace Undo restores previous states. Existing Read Later records remain available and saved links use the normal account sync path. Only links and your text are saved: content opens in its original app or website, and private posts still require access there. Duplicate links are flagged before saving.

**Import links** accepts pasted messages or URLs, previews up to 100 links, skips saved/repeated URLs, and saves only confirmed checked items. Imports use the existing sync and Undo path.

**Create task** previews a task title and optional deadline with the source link attached. Existing tasks with the same link open instead of creating duplicates; saving a task does not mark the link reviewed.

Global search also finds saved-link titles, notes, tags and URLs and opens the matching item. Platform chips filter Instagram, YouTube, LinkedIn, GitHub or Other links using the parsed hostname, with counts and no external content requests. The installed-app manifest includes a Saved for Later shortcut where the operating system/browser supports shortcut menus. Use **7** outside text fields or search **Saved for Later** in the command palette to open it.

Set **Remind me on** when saving or editing to add an optional date to the existing Reminders inbox; clear it to remove the reminder. Reviewed items do not alert. Dates use the local calendar day. Browser alerts require existing notification permission/settings and Routino open; missed dates remain in the inbox without automatic daily browser nudges. Reminder dates sync with the link; browser notification enablement remains device-specific.

Editing supports title, URL, notes, tags and optional article text for a reading-time estimate (200 words/minute). Confirmed deletion removes that saved item; a separate Quick Links shortcut with the same URL stays independent. Public-title lookup and click-to-load Instagram previews are described in their own workflows below.

Overview Quick Links contains shortcuts only. Reviewing or reopening a saved item does not turn it into a shortcut.

**Quick Links → Manage** supports title/URL edits, pinning, moving links up/down, and confirmed removal. Pinned links appear first; saved order and removals persist through workspace sync. Saved for Later uses its own explicitly saved records and controls.

### 🔎 Global workspace search

Loaded expense journals across all available years are searchable by item, notes, category, amount and recorded date. Results include the journal name and open the exact transaction in Expense & Budget, with a clear control to return to the full journal. **Export expenses CSV** downloads all matching expense rows across loaded journals, including results not yet displayed, with journal names/keys, record IDs, recorded dates, full items/categories/notes and separate expense/income columns. Text cells are protected against spreadsheet formulas; source records and Summary totals remain unchanged. Global search reveals more workspace matches in batches of 30, with separate Show more controls for tasks and calendar events. Changing the query or filters, or reopening search, restores the initial batch. Matching expense counts and totals use all filtered journal rows, including matches not yet displayed. They sum recorded expense amounts, exclude income fields and remain separate from Summary-sheet/consolidated spending totals; repeated rows across journals stay separate. Global Filters include inclusive minimum/maximum expense debit amounts in ₹; amount ranges exclude other record types. Signed-in users can explicitly save up to 20 named searches through account preference sync, reopen their query/filters (custom dates stay fixed; This month, Last month and This year resolve using the current local date) and remove them with confirmation. Search history is not collected automatically. Only loaded records are searched; source journals and Summary totals are unchanged.

Use `⌘ K` / `Ctrl K` or the search button to find tasks (including checklist text), calendar events, unlocked notes, subscriptions, and recharge history. Search subscriptions by service, price, currency, status, or renewal date; recharges by date, amount, notes, or payment method. Results open the relevant workspace view. Locked notes and ciphertext are excluded. Search runs locally over loaded account data, without a separate external index. Refine broad queries to narrow capped result lists.

**Advanced workspace search:** Open universal search and choose **Filters** to combine record type, inclusive date range, tag/category, exact status, and attachment/reference presence. Dates use task due dates, event starts, note updates, subscription renewals, or recharge payments. Locked notes remain excluded. Filters do not edit saved records.

### ⌨️ Keyboard shortcuts

Open **Shortcuts** from the sidebar/user menu, or **Preferences → Shortcuts**. Both in-app guides share the same shortcut list.

| Key              | Action                                            |
| ---------------- | ------------------------------------------------- |
| `1`–`6`          | Overview, Calendar, Inbox, Tasks, Notes, Trackers |
| `Q`              | Quick capture a task, note, or scratchpad entry   |
| `F`              | Open focus timer                                  |
| `T`              | Create a task, including repeat options           |
| `E`              | Create a calendar event                           |
| `H`              | Manage habits                                     |
| `⌘ K` / `Ctrl K` | Toggle command palette/search                     |
| `?`              | Toggle shortcut guide                             |
| `Esc`            | Dismiss supported dialogs/popovers                |

Single-key shortcuts apply outside text fields. Use the sidebar for Recycle Bin and the tracker controls for payment reports and renewal actions.

### 🔁 Tasks and repeating schedules

**Daily workload:** Tasks → Today’s workload shows estimated minutes for unfinished tasks due today (plus undated tasks explicitly marked Today), missing estimates, and remaining gaps within your focus hours from loaded calendars. It merges overlapping events, respects buffers and all-day blocks, and labels incomplete coverage; it never books or reschedules work. Estimates are whole-task amounts, without subtracting recorded sessions.

**Project effort:** Tasks → Project groups adds estimates for unfinished tasks, missing estimates and recorded focus across each project's current task records. Completed-task focus stays in the recorded total; estimates are not treated as remaining effort.

**Opportunity stages:** Tasks → Opportunity stages groups opportunity-tagged tasks by application stage, with a due/overdue follow-up filter. Open a role to review it in Tasks; no stage, date or completion changes automatically.

**Focus history:** Focus timer → Completed focus sessions supports title/task-ID search and inclusive local-date filters, with totals and formula-safe CSV export of all matching valid sessions. Session records are unchanged.

**Estimated effort:** Add/Edit task → Estimated effort accepts optional 1–360 whole minutes. Task cards compare the estimate with recorded completed focus sessions across that task's history. In Focus timer → Find focus time in Calendar, select the task and **Use task estimate** to size suggestions; review and approve any booking separately. Estimates never create sessions or change deadlines.

**Weekly focus goal:** Open the focus timer → Weekly focus goal, enter minutes and Save weekly goal. Overview → Weekly review compares completed timer minutes against the goal from Monday through now in your local timezone. Calendar bookings, breaks and stopped timers are excluded. Clear and save the goal field to remove the target. Goals use existing account focus-preference sync.

**Task organisation:** Undated Quick Capture and quick-add entries default to the **Task inbox**; assigning a date moves them out. Existing tasks stay unchanged, and repeating tasks require a deadline. Use up to 20 **custom tags**, project groups, and milestones to search/filter tasks and track progress. Project tasks show a derived `#project` tag. **Select tasks** supports bulk completion, date changes, and categorisation for selected unfinished tasks, with guarded Undo.

**Task attachments** support private PDF, PNG, JPG, DOCX, TXT, and HTTP(S) references. Uploads finish before saving; cancelling preserves the saved task. Attachments remain with their occurrence rather than copying into new repeats, and recovery retention protects referenced files.

**Task deadlines and templates:** Date-only deadlines stay on their local day. **Add Priority** offers Bill payment, Travel preparation, and Project setup templates, plus custom templates for title, category, priority, and checklist. Applied templates get fresh unchecked steps without copied dates/history; templates sync and export with the workspace.

**Natural-language task quick-add** recognizes relative/ISO dates, weekdays, times, priority markers (`!high`, `!normal`, `!low`), categories, and custom hashtags. Preview chips before saving; dismiss a detection to keep its phrase, or use **Restore detections**. Manual choices take priority. Parsing works locally/offline; detected times become task context, not timed alerts. Similar unfinished tasks trigger a warning: **Open existing task** or confirm **Add as a separate task anyway**. No automatic merging occurs.

Create or edit tasks with a due date, priority, checklist, and optional repeat schedule. Repeat supports daily, weekdays, weekly, monthly, and yearly schedules, custom intervals where applicable, and an optional end date.

- **Complete:** keep the occurrence in history and create one next occurrence with a reset checklist. Missed dates are skipped; monthly schedules preserve their original day where possible, such as 31 January → 28 February → 31 March.
- **Edit:** choose **Only this occurrence** or **This and future occurrences**. Future edits preserve existing scheduled dates, checklist progress, and completed history; repeat settings govern newly generated occurrences.
- **Snooze:** move one occurrence to tomorrow, next week, or a chosen date without changing the series template.
- **Skip:** record skipped history separately from completed work and generate the next valid occurrence.
- **Pause / Resume series:** stop generation while paused, then resume the original cadence without filling missed dates. An ended series needs its end date updated before it can resume.

**Activity history** on each task shows its creation date and newly recorded edits, reschedules, snoozes, checklist changes, completion/reopening, and repeat actions. The latest 200 events travel with the task through existing account sync and backups. Past edits are not reconstructed.

A repeating task requires a due date. Turning repeat off stops future generation. These schedules do not create operating-system notifications or external reminders.

### Quick Links and Saved for Later are separate

**Quick Links** holds frequently used shortcuts. Its Add and Manage controls affect shortcuts only. GitHub/docs links do not become reading items just because of their URL or title. LinkedIn shortcuts show a blue LinkedIn icon, including older entries saved with the generic link icon.

**Saved for Later** holds explicitly saved items with review states, collections and reminders. These never appear in Quick Links, including unreviewed or reopened items. Use Save link or Quick Capture → Save link to add them. The same URL can exist independently in each section; saved-link duplicate checks apply only within Saved for Later. Existing records and history are retained without rewriting account data.

### Saved for Later review sessions

Open **Saved for Later → Review session**. Choose **5 items** or **10 minutes**, then **Start review session**. The session uses unreviewed links in the current filtered order at its start. **Open original** opens the source in a new tab; **Complete** marks the item reviewed through existing account sync. **Keep for later** and **Skip** advance without changing the item. A progress counter and end summary show your session activity. Time limits never complete links automatically. Closing or reloading discards only session progress; completed statuses remain saved. Quick Links stays separate.

Saved for Later keeps search, Save link and status tabs visible. Expand **Filters** for tags, platforms, reminders, collections and sorting. **Manage** contains import and collection rename; **Select** reveals bulk reminders, collection moves and exports. Each compact row has **Details & actions** for history, status, task creation, editing and deletion. A running review session temporarily hides the list.

### Quick saved-link reminders

In **Saved for Later**, expand **Set reminder** on a link. Choose **Tomorrow**, **This weekend**, or a custom date and **Save reminder**. Shortcuts save the date immediately through existing account sync. Weekend means Saturday on weekdays, Sunday on Saturday, or next Saturday on Sunday (labelled Next weekend). **Due today** includes today and overdue reminders, excludes completed links, and keeps your other filters. Start a review session from that view to review only matching due links. Expand **Snooze** to postpone a due item without changing its review status or history; **Clear reminder** removes only the date. Completed-link reminders remain paused until explicitly reopened. These are existing in-app reminders, not closed-app push notifications.

### Find and open Quick Links

On **Overview → Quick Links**, search by shortcut name, description or website. Search combines with the existing group selector and is temporary for this browser view. **Manage → Pin** keeps a shortcut above unpinned matches; existing account sync and ordering remain unchanged. Pick a named group, click **Open group**, review every destination and then confirm **Open N tabs**. Group opening includes the entire group even when search hides some matches. Duplicate URLs appear once; unavailable or unsafe links and Saved for Later items are excluded. Nothing opens on cancel. Browsers may block several tabs; the preview keeps individual links available. Groups over ten destinations use individual links instead of a bulk launch.

### Instagram previews in Saved for Later

For a saved Instagram post or reel, choose **Load preview** on its card or inside a review session. A compact isolated frame (up to 360px tall and 420px wide) loads only after that click; **Hide preview** removes it, and moving to another session item resets it. Previewing does not store media or captions, request Instagram credentials or add OAuth scopes. Automatic public-title suggestions are separate and save only when you confirm the form. Only recognised Instagram post/reel paths are supported; tracking parameters are removed from the embed URL. **Open in Instagram** remains available when loaded, including for private, deleted or restricted posts that cannot display. Instagram controls availability and playback; no autoplay permission is requested. Browser blocking and sandbox restrictions may limit the embed. Previewing never changes review status or reminder dates. See [Instagram embedding documentation](https://developers.facebook.com/documentation/instagram-platform/oembed).

### Automatic saved-link title suggestions

Paste a link into **Save for later** or use **Paste copied link**. For signed-in users, Routino requests the public page title after a short pause and fills an untouched title field. Shared titles and anything typed manually are preserved, including a deliberately cleared title; changing the URL clears only an earlier automatic suggestion. Client requests are cancelled when the link changes or the form closes. Saving never waits for a lookup and retains the existing website-name fallback. Instagram and other login-restricted pages may not expose a usable title. The target website receives a server-side request without your cookies or authorization headers; preview frames still load only on click. The lookup is bounded, validates public IPv4 destinations and every redirect, pins connections to validated addresses and rejects IP literals, private networks and nonstandard ports. Titles are plain text; no page scripts run and nothing is saved before confirmation.

Saved for Later cards have visible pencil **Edit** and trash **Delete** icons, with accessible labels. Delete still requires confirmation. The pencil opens a compact dialog for title, URL, notes, tags, reminder date and optional article text. **Save changes** uses existing account sync; **Cancel** or Escape discards the edit. Review status/history, pinning and collection stay intact, and duplicate checks apply only to other saved items, not separate Quick Links.

### Find saved takeaways

**Where:** **Saved for Later → Takeaways**. Existing **Review note** text appears as **Your takeaway** on its card. Search includes these notes; **Read full takeaway** expands longer text. Use the existing **Review note → Save review note** editor to change it.

**Availability:** Full workspace saved links; the public landing demo does not contain personal takeaways. Other filters still apply—choose **All** to include reviewed items, or **Reset view** to clear filters. The Takeaways toggle is temporary; editing uses existing account sync and does not change review status.

### Capture, search and project workflows

**Section search:** Notes searches titles, text, checklists and inline hashtags, excluding locked notes until unlocked. Tasks searches titles, details, projects, milestones and tags. Subscriptions searches providers, plan names, categories, notes and recorded payment notes. Literal, case-insensitive matches show highlighted context, filtered result counts and a Clear control. Searches stay local and never change records or spending totals.

**Repeat schedule preview:** In the task editor, choosing Repeat shows up to five next dates using the existing recurrence engine. The preview respects intervals, weekends, month-end anchors, end dates and paused series. It assumes completion today and then on schedule; only completing a task creates its next occurrence. Editing only one occurrence keeps the saved future series unchanged. Previewing never saves tasks.

**Customise Quick Capture:** Open Quick Capture → Customise Quick Capture to reorder or hide Task, Note, Scratchpad, Focus and Save link, then Save layout. The first visible action opens by default; at least one remains visible. Signed-in preferences use the existing account-sync path, and guest layouts stay local. Hiding an action keeps its data and an active capture draft remains reachable. Focus opens the existing timer only after a separate click. Restore defaults is previewed before saving.

- **Saved for Later → Start review queue:** applies your current filters and order. Open the original site, mark reviewed through existing sync/Undo, or skip temporarily with Next.

- **Overview → Add task:** enter an optional 1–360 minute estimate before Save current task as template. Applying that template fills the estimate alongside its title, category, priority and fresh checklist; dates and history are not copied.

- **Global search (⌘/Ctrl K):** search loaded document filenames, owners and service/claim metadata. Choose record type `document` to narrow results. Private previews reuse authenticated file access; document body text is not indexed. Legacy references without a private path remain managed in the document library.

- **Tasks → Project groups → Project & milestone targets:** edit dates and explicitly Save targets. Clearing a date removes that target. Targets sync as workspace preferences and do not reschedule tasks or create reminders. Renamed projects do not automatically inherit old targets.

- **Saved for Later:** select visible links → Move selected to collection → enter a name → Preview → Confirm. Blank clears the collection; review states, tags and reminder dates are preserved. Filter by Collection, or use workspace Undo. Collection filters are temporary on this screen. Empty collections have no separate record.

- **Saved for Later → Rename or merge collection:** select a source and enter a new or existing destination name. Preview all affected source links, including hidden matches, then confirm. Blank unfiles links. Review status, tags and reminders stay intact; workspace Undo is available.

- **Tasks → Project groups → Upcoming project targets:** browse saved project/milestone targets by date, filter Overdue or Next 7 days (today included), and optionally include completed targets. Missing/renamed sources remain labelled; View project tasks opens the existing project filter. This does not create reminders.

- **Saved for Later:** selected-link CSV exports append Collection after existing columns; Markdown includes Collection (Unfiled for absent values). CSV remains formula-safe.

- **Global search (⌘/Ctrl K):** search loaded gadget product/model, brand, seller or source date metadata; record type Asset narrows results. Opens the existing Gadgets & Assets detail. Serial identifiers, care notes and private document contents are not indexed. Missing or ambiguous sources are not opened automatically.

- **Tasks → Project groups → Rename project safely:** enter a name, Preview, then Confirm. Tasks, recurring templates and project/milestone target dates move together. Existing project destinations and conflicting targets are refused. Due dates, milestone names and activity stay unchanged; the normal Undo toast reverses the rename if affected records are unchanged.

- **Share a saved link:** supporting installed browsers can show Routino as a text/link share target. Received links, including browser history and page-restoration navigation, open **Save for later** for explicit confirmation; nothing saves automatically. The receiver does not fetch the page; once the form opens, the separate public-title lookup may request it. The receiver requires a network connection. Shared text is removed from the URL fragment after reading; it is not stored as a server-side draft. On iPhone, use **Copy link → Quick Capture → Save link → Paste copied link**, or paste manually if clipboard permission is unavailable. Browser support varies; installation does not guarantee a share-sheet entry.

- **Tasks → Task dependencies:** expand to see unfinished tasks with unresolved prerequisites. Open a prerequisite to highlight and expand its existing task card; Edit remains available there. Missing tasks and cycles are labelled; this view does not enforce ordering or change task completion.

- **Attachments on a task, subscription or asset → Document expiry:** choose an optional date and **Save document expiry**. It appears in **Reminders → Type: expiry** through the next 30 days, including the last 30 overdue days. Existing snooze controls apply. Opening it takes you to its source record; the stored file is never deleted on that date. Browser notifications remain separate. Clearing and saving the date removes this reminder only.

- **Quick Links → Add or Manage → Edit → Shortcut group:** choose Work, College, Personal or a custom name, then save. The **Shortcut group** selector filters only shortcuts; pin/order/edit operations retain their existing behavior. Group names sync with shortcut records; the selected filter is temporary and resets between accounts. Saved for Later is unaffected.

- **Cmd/Ctrl+K → Saved searches** offers Overdue tasks, Next week’s tasks and Unread learning links as preview starters. Choose **Save current search** to keep a named view in the existing account-synced saved searches. Relative day/week dates recalculate locally when reopened; no automatic search history is added.

- **Tasks → Today’s workload** keeps the existing estimated-effort/calendar-gap calculation and now lists the tasks behind it, including missing estimates. Edit **Estimated effort (minutes, optional)** in the task editor. Whole-task estimates do not subtract recorded focus or book calendar time.

- **Tasks → Project groups → Project health** shows overdue open tasks, unresolved prerequisites, overdue project/milestone targets and up to three unblocked next actions. Open a project’s task list to make changes; this health view is read-only.

- **Saved for Later → Review note** saves up to 2,000 characters separately from review status. Cancel discards the draft. During a review session, **Session review note** saves only with **Complete**; Skip, Keep and closing discard it. Notes sync with the existing saved link and remain separate from Quick Links.

---

<a id="notes-and-linked-records"></a>

## 📝 Keep notes and linked records

**Where:** **Notes** in the sidebar; **Quick Capture → Note** for a quick draft, or **Create Meeting Note** from an event.

**How:** Create/edit a note, use checklist or template tools, then search, archive or inspect **Version history → Preview → Use this version in editor**. Ordinary notes can link to workspace records. Protected notes require the vault PIN/passphrase; see [data protection](#setup-and-privacy).

**Availability:** The public preview has an editable fictional note that resets. Personal note history, linked records and vault tools are in the full workspace; signed-in database persistence is separate from browser-side encryption. Private uploaded files additionally need configured Blob storage. No Google Keep write integration is provided.

### 📝 Notes and linked records

**Archive notes:** Open a note → Archive note. Use Note view to switch between Active, Archived and All notes; Unarchive restores a note to the active list. Archiving uses existing account sync and Undo, retains content/version history, and does not delete notes. Global search still includes archived ordinary notes and opens them directly; locked-note search protections remain unchanged.

**Version history:** Open a note → Version history → Preview, then explicitly **Use this version in editor** to restore earlier text, checklist and image references. The current draft saves first; normal autosave and Undo apply. New edits retain up to 20 versions within 500 KB per note, with oversized snapshots skipped. Earlier history is not invented. Vault versions contain encrypted payloads and require the current PIN for preview; encrypted versions restore body/checklist/images while retaining the current title. PIN changes re-encrypt recorded vault versions. Changing a note's lock state clears its version history to prevent retaining plaintext in a locked note.

**Vault auto-lock:** Choose Off, 1, 5 (default), or 15 minutes in Notes. Backgrounding also locks an enabled vault after saving the open encrypted note and preserving an encrypted composer draft locally. A preservation failure leaves the draft open with an error. Auto-lock does not change your PIN.

**Note templates & linked records:** Meeting, Journal, and Project templates create separate notes without replacing drafts. **Linked records** connects ordinary notes to tasks, meetings, subscriptions, and gadgets, with **Linked notes** backlinks. Removed records retain labels; encrypted notes exclude link indexing and lose plain-text link metadata when locked.

### Search and note workflows

**Search inside notes:** In Notes, search titles, text and checklists and see highlighted passages with nearby context, including matches below the usual card preview. Searches are literal and case-insensitive. Locked notes are excluded from search results and tag filters until successfully decrypted in an unlocked session; re-locking removes those results. Normal browsing still shows locked cards. Search and excerpts stay in memory and do not change saved note content. The global search palette excludes encrypted notes, including legacy envelopes without a flag; selected previews and record labels stay readable on red.

- **Notes → open an ordinary note → Export note Markdown (text only):** downloads the current title, text and checklist, including unsaved draft text. Vault notes, images and attachments are excluded. Export does not edit the note.

- **Notes → Edit Note → Version history → Preview:** compare the saved version against the current draft. Changed text appears side by side, with title/checklist differences. Cancel leaves the draft intact; Use this version retains the existing save/restore flow. Images are not compared; long text comparisons are bounded.

---

<a id="using-time-audit"></a>

## ⏱️ Use Time Audit and record time away

**Where:** **Time Audit** in the sidebar. **Leaving**, **I’m back** and **Time away** are also available in the workspace header/Quick Capture.

| Workflow                         | How to use it                                                                                                                                                                             | Demo / account requirement                                                                                                              |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Load earlier Google activity     | Select **Load full Google history** once, watch the saved count/earliest date and expand **Calendar progress**. Use **Resume / check changes** after interruption.                        | Not in the landing demo. Requires Google connection, signed-in account and PostgreSQL. No import starts merely by opening a guest demo. |
| Recover a failed read            | Select **Retry loading history**. It reads saved records; it does not enroll an account or start a new import.                                                                            | Requires the saved account archive and database access.                                                                                 |
| Inspect old or matching activity | Choose **All Loaded**, set **Sort events → Oldest first**, search or select a category.                                                                                                   | Real history requires the connected archive; sample workspace events are not proof of full history.                                     |
| Compare months                   | Expand **Monthly activity insights**, choose **Activity month** and use **View events** beside a category.                                                                                | Uses loaded events and your existing categories. Partial history is labelled; future time is excluded and overlaps count separately.    |
| Change classification            | **Customize Rules** opens **Customize Categories & Keywords**. Test a title, edit keywords and choose **Save Rules**; **Undo last rule save** restores the previous rules when available. | Workspace rules work on loaded data; cross-device rules need account sync. Apps Script rules are separate.                              |
| Record an outing manually        | Tap **Leaving**, then **I’m back**. **Time away** or **Review outings** lets you label/correct the record. **Add to calendar → Confirm calendar export** is optional.                     | Signed-in workspace for outing saves; Google only for explicit calendar export. No location tracking.                                   |

### Review classifications and weekly targets

**Where:** **Time Audit → Review & plan your time**. These tools use loaded eligible history. Demo/device mode saves locally; an account syncs corrections and targets through normal workspace storage. They do not edit calendar entries or import history.

1. Open **Uncategorised review** to see Other events. Search to find a title. Choose **Correct category**, select a category, review the prefilled title phrase and impact, then use **Save rule for matching events**. Matching loaded and future events will follow the saved rule. For a one-off exception, use **Save one-event correction** under **Only this event instead**. Only that provider/calendar/event changes in Time Audit; recurring occurrences are separate. To undo, choose **Review all events**, find it and select **Use rules again**.
2. For a reusable match, enter **Rule keyword for matching events**, review **Rule impact preview**, and choose **Save rule for matching events**. For larger edits use **Customize Rules**: its impact preview shows changed event titles, old/new categories and elapsed time before **Save Rules**. Corrections override keyword rules. Counts cover loaded history through now, not unseen calendar events.
3. Open **Weekly category targets**. Choose **Target category**, **At least** (for a goal) or **At most** (for a limit), enter **Weekly hours**, then **Save weekly target**. Select the same category to edit its target, or use its Remove target button. Progress covers local Monday through now, clips events at the week boundary and counts overlapping events separately. Partial history can undercount activity. Targets do not book time or mark tasks done.
4. Check the save status below the tools. Offline or failed account sync keeps changes on this device; resolve pending saves in **Sync Center** before expecting them on another device.

Returning to Time Audit can reuse its account-scoped in-memory archive. Unchanged content skips page downloads; changed archives reload safely. Reloading the browser starts a fresh database read. This is separate from incremental Google sync.

### Explain, undo and compare activity

**Where:** **Time Audit → Review & plan your time**.

1. Open **Uncategorised review → Review all events**, find an event, then expand **Explain match**. It identifies the first matching keyword, a one-event correction, or fallback. A correction bypasses keyword rules for that event.
2. Open **Correction history** to see up to 100 newly recorded correction saves, resets and undo entries. Choose **Undo this correction** to restore the previous override or rule-based classification. Undo is disabled after a newer change to that event or an earlier undo. Old corrections have no invented timestamps; deleting or editing a calendar entry is never part of undo.
3. Read the **coverage confidence** label above the tools. Unknown/partial coverage means missing events can affect totals. **Google archive fully loaded** refers only to saved Google activity; supplemental calendars can still be partial. A read error keeps the warning visible until recovery. Monthly and custom-range insights share this confidence state.
4. Expand **Weekly activity recap**. It compares Monday-to-now with the same local weekdays and time last week, showing loaded totals, uncategorised time, the three largest category differences and target progress. Current rules and corrections apply to both periods. Partial history can explain differences; this is not a claim that your habits improved or worsened. No notification or scheduled report is created.

Explanations, recap and coverage work on demo/loaded events without saving. New correction history uses the same local workspace/account sync as corrections; a connected account is required for cross-device history.

### Manual time away

Use **Leaving** in the workspace header or Quick Capture when heading out, then **I’m back** on return. **Time away** opens account-synced history and lets you add an optional label or correct departure/return dates and times, including overnight outings. You can also find history under **Time Audit → Review outings**. The dialog keeps its heading and privacy note visible while dated outing cards scroll; duration badges and exact departure/return times make longer histories easier to scan. Outings stay separate from calendar totals. **Add to calendar → Confirm calendar export** creates one Google primary-calendar copy after account sync; retries reuse the same event. Later outing edits stay local to the record: use **View calendar copy** to correct Google separately. No location access or extra OAuth scopes are used. Offline captures use the existing pending-save queue.

### Custom date ranges and comparisons

**Where:** **Time Audit → Custom ranges & comparisons**. **Filter event log** accepts Period A’s From/To dates; **Apply custom range** updates the existing log and category totals. **Compare periods** adds Period B; choose **Compare selected periods** to see category totals and daily averages. **View period A events / View period B events** opens the underlying range. Select another normal date preset to leave the custom range.

**Availability:** Uses currently loaded events only, including sample workspace events; real history needs its archive/connection. Dates are local and inclusive, invalid/reversed/future periods are rejected, and activity is clipped to each range through now. Different period lengths and partial coverage are labelled. This does not fetch extra calendar data or change saved events or categories.

### History, rules and calculation details

- **Time Audit:** reopen the view to reuse its in-memory archive for this account. Unchanged content skips repeated page downloads; changed archives reload, and a browser reload starts a fresh database read. Google sync remains incremental.

- Expand **Monthly activity insights** for recorded/previous/difference summary tiles and category share bars; choose a month and use **View events** beside a category. Calendar time is split at local month boundaries, excludes future time and counts overlaps separately; partial history is labelled.

**Calendar history coverage:** The history card shows saved-event count, earliest loaded date and a status badge. Expand **Calendar progress** for per-calendar sync state, checkpoints and excluded-event rules.

**Calendar history recovery:** Saved history appears progressively during archive reads. Failed or stalled reads offer **Retry loading history**, which reads saved data without enrolling or starting an import.

**Full Time Audit history:** Open Time Audit → **Load full Google history** once. Routino pages through accessible Google calendars without a one-year cutoff and saves activity records in separate PostgreSQL tables (the idempotent schema is in `migrations/20261208_calendar_history.sql`). Keep the view open for the initial backfill; **Resume / check changes** continues the persisted checkpoint after interruption. Coverage remains explicitly partial until every included calendar returns a final sync token. The archive count and earliest date exclude holiday/birthday calendars, all-day reminders and existing excluded titles. Choose **All Loaded → Oldest first** to inspect early records, or search and use the existing category/date filters. More rows can be loaded without exporting a CSV. Outing controls remain separate.

Subsequent visits load saved records from the database and check incremental Google changes, including edits and deletions to old events and upcoming events, rather than rescanning full calendars. Expired Google tokens require a resumable reconciliation, with old cached records labelled incomplete until it finishes. A lease and optimistic cursor guard prevent competing browser/cron workers from duplicating records or advancing stale checkpoints. Only activity metadata is archived; private attendees and event descriptions are not copied. OAuth refresh credentials for the same connected account are encrypted at rest using `CALENDAR_HISTORY_KEY` (or the existing auth secret), never returned to the browser. After deployment, `CRON_SECRET` protects the daily `/api/cron/calendar-history` job; while Time Audit is open, batches and five-minute checks run in the background. Rotate the encryption secret only with a plan to reconnect enrolled accounts. The existing Apps Script/Sheets export is optional and does not determine archive coverage. Repository code uses a 90-day export; a user's independently edited live Apps Script may differ.

**Time Audit rules:** Customize Categories & Keywords → **Save Rules** saves categories, colours and keywords to your signed-in account. Other devices using the same account load them through normal workspace refresh. Offline changes stay in the local sync queue until reconnection; check the category sync status or Sync Center. Existing local rules are adopted when the account has no saved rules, with the original local copy retained. An open editor preserves its draft and asks you to reopen if newer rules arrive before saving. These settings apply to the dashboard; Apps Script rules remain separately configured. Time Audit CSV exports treat formula-like event titles and calendar/category names as literal text.

**Bulk rule preview:** In **Time Audit → Review & plan your time → Bulk rule preview**, choose **Batch category**, enter one phrase per line, and choose **Add to batch preview**. Repeat for another category, inspect **Rule impact preview**, then **Save batch rules** once. Up to 100 phrases can be staged. Drafts are not saved until that action; closing or reloading the page can discard drafts. Existing category priority and one-event corrections remain unchanged. Preview works with loaded/demo events; database confirmation needs a connected account. Saved batches use the existing rule Undo.

**Optional whole-word matching:** Open **Rule conflict review**, choose **Matching category** and **Keyword to inspect**, then **Preview whole-word matching** and **Save matching change**. For example, `insta` can match “Insta scrolling” without matching “installation”. Existing rules keep substring matching unless explicitly changed; keywords of three characters or fewer keep their existing whole-word default. Boundaries use the existing Latin-letter/digit matcher. Exact-case titles such as INSTAA remain separate. Preview covers loaded history, not an unseen complete archive.

**Keyword preview:** In **Time Audit → Customize Rules**, enter an event title under **Test an event title** to see its category and matching keyword using your current draft rules. The first matching category wins. Testing does not create events or save edits.

To add a keyword, type it and click the compact **+** button or press Enter. **Save Rules** also includes text still in the keyword fields, so an unfinished entry is not silently discarded. Duplicate keywords within a category are ignored regardless of case. Closing Customize Rules or choosing **Cancel** prompts **Keep editing** or **Discard changes** when categories, colours or keywords have unsaved edits, including text still in keyword fields. Unchanged rules close immediately; preview-only searches do not trigger the warning.

**Shared keywords** in Customize Rules lists exact keywords used in multiple categories, in priority order, using your draft rules. It preserves intentional duplicates. **Undo last rule save** in Time Audit restores the previous saved category list, colours and keywords through account sync. One previous version is retained; unchanged saves keep it, and Undo consumes it. Undo is unavailable during a sync conflict until that conflict is resolved.

**Find a category or keyword** filters Customize Rules by category names and keywords, ignoring case. Matching categories retain every keyword and their original priority; **Save Rules** includes hidden categories and pending keyword fields. **Clear search** reveals the full list. Search resets on reopening and does not count as an unsaved rule edit.

**Changes to save** above the editor buttons summarises keyword additions/removals, renamed categories and colour changes against the rules loaded when the editor opened. It includes pending keyword fields and hidden categories; duplicates already in the same category do not count as additions. Preview searches do not count as rule changes.

After **Save Rules**, a dismissible **Changes saved** message includes **Undo** when a previous version is available. Pending sync or conflicts are labelled explicitly. Undo shows **Previous rules restored**; dismissing the message leaves **Undo last rule save** available while a previous version remains.

---

<a id="habits-and-typing"></a>

## 🌱 Build habits and review typing practice

**Where:** **Overview → Habits & targets**. On the Typing card, choose **Practice tools**; **Manage** opens habit management.

**How:** Use **Check in / Practised today**, inspect **Calendar** or **Weekly goal**, then open **Progress** and choose a source. **Import** previews JSON/CSV before **Confirm import**. For Edclub, **Edclub sync** opens a separate click-and-confirm setup flow; it is not automatic background scraping.

**Availability:** Public demo habit toggles are fictional. Full history/goals/imports use workspace records and account sync when signed in. Typing-site sessions are not connected simply by signing into Routino: import a file or explicitly confirm the Edclub browser preview. Haircut/days-since counters remain separate from daily check-ins.

Progress compares Monday-through-today against the same weekdays last week, separately per source. Missing metrics show a dash; lifetime website snapshots do not become dated sessions or WPM averages.

### 🌱 Habits and routines

**Specific weekdays:** Edit a habit → Flexible target → Specific weekdays, choose one or more days, then Save Changes. Off-days and pauses are excluded from scheduled streaks and progress; existing check-ins remain in history. New check-ins are disabled on off-days, while existing check-ins can still be removed. Daily and times-per-week targets keep their existing behavior.

Habits support optional Monday–Sunday targets of 1–7 days per week, inclusive pause periods, and dated completion notes. Paused days retain existing history but do not earn streak credit; fully paused weeks preserve weekly streak continuity. Notes never create completions. Resume tracking from the habit card or edit pause dates in the habit editor.

Daily habits retain their completion history and streaks. Optional elapsed-day counters use a saved start date or last completion date and refresh at local midnight and when the tab resumes. Elapsed days do not fabricate daily completions or increase the streak; tick each day to extend a daily streak.

**Edit habit → Completion history** lets you select or correct past dates, navigate calendar months, and preview the recalculated consecutive-day streak before saving. Future completion dates are disabled. Cancel closes the editor without applying draft history.

### Practice tools

On the Typing habit, open **Practice tools**:

1. **Calendar**: choose a month and day, then Add or Remove the selected check-in. Imported metrics and dated notes remain intact.
2. **Weekly goal**: choose 1–7 days and save. Existing pauses apply; previous history stays intact.
3. **Progress**: review WPM, accuracy and recorded practice time separately by website, across all imported records or the selected calendar month. Missing metrics stay unavailable; averages state their record counts.
4. **Import**: select source and timestamp timezone, choose JSON/CSV, inspect new records, days, duplicates and rejected rows, then Confirm import. Discarding saves nothing. Keybr JSON is supported directly; speed converts from characters/minute to WPM and time from milliseconds to seconds. Other imports accept `date` (YYYY-MM-DD) or `timestamp` (ISO with offset / epoch milliseconds), plus optional `wpm`, `accuracy` (0–100), `durationSeconds`. Explicit dates are preserved; timestamp days use the selected timezone. No website is automatically connected or scraped. Limits: 10 MB, 10,000 input rows and 10,000 saved records per habit.

Typing **Progress** uses source tabs for Keybr, Monkeytype and Edclub, with large metric cards, a daily WPM chart and an accessible day selector. Missing values stay unavailable. Dated website snapshots show reported figures separately from imported session averages and month filters; they never create sessions or practice days. Coverage notes identify metric counts and partial imports.

### Edclub one-click browser sync (preview)

Open **Typing → Practice tools → Edclub sync** for setup and confirmation. Download `/downloads/routino-edclub-sync.zip`, unzip, and use **Load unpacked** in Chrome’s Extensions page with Developer mode enabled. The extracted folder must contain `manifest.json`. The same unpacked files are in `extensions/edclub-sync`; regenerate the download with `npm run package:edclub-extension` after changing them.

After practice, open `https://www.edclub.com/student/stats`, select **Typing**, **Typing - Dvorak**, or **Typing Right Hand**, and click the extension. Select Local Routino preview (`localhost:3000`) while developing; Published Routino requires this receiver page to be deployed first. Click **Read this Edclub page**, inspect the preview, then **Open Routino preview**. Confirm your signed-in account, target Typing habit, reported figures and new dates before **Confirm Edclub update**. Repeat for each layout. Existing practice dates, sessions, and unrelated records remain intact. A stale workspace or changed account rejects the save; refresh and review again.

This version has no background or automatic sync. It reads only rendered English-labelled stats after an explicit click, using `activeTab` and `scripting`, with no persistent host access, cookies, passwords or private APIs. Summaries never become fabricated sessions. Only visible recent date groups containing WPM attempts are candidates for a check-in; video/objective-only rows do not qualify. Coverage is partial, website layouts may change, and missing/ambiguous data is rejected. Confirmed imports update the observation time shown on Progress’s Edclub snapshot. No full-history import or live connection is claimed.

The preview payload is placed in a URL fragment (not a query parameter), parsed and removed immediately on the receiver page, and held only in memory until confirmed. Reloading requires sending it again. Sign-in and saving use Routino’s existing same-origin session, account matching and optimistic revision protection. The extension does not send data directly to a database or hold account credentials.

### Recorded typing milestones

**Where:** **Typing → Practice tools → Progress → Recorded milestones**. Choose a source, then expand the section to see earned practice-day thresholds, the next target and that source’s best dated WPM record. Unique check-ins are counted across sources; the milestone date is the corresponding saved check-in day. WPM bests cover imported sessions only, not all website history or lifetime snapshots.

**Availability:** Full workspace using saved dates and imports. Future/invalid dates are excluded and viewing a milestone never creates a check-in. There is no claim that different websites or test settings are comparable.

### Check-ins, counters and weekly progress

- **Typing → Practice tools → Progress:** choose a source to compare recorded days, minutes and WPM with the same weekdays last week. Habit check-ins are counted separately across sources; missing metrics show a dash and lifetime snapshots are excluded.

**Habit manager:** The dialog scrolls as one panel on smaller screens, keeping Archive, Restore and footer controls reachable without overlapping rows.

- **Habits → Weekly Insights → Long-term habit trends:** choose 30 or 90 days, inspect recorded check-ins and export CSV. Recorded schedule changes provide context from their effective day; earlier schedules and creation dates remain unknown. Weekly targets are not daily completion scores; days-since counters are excluded.

- **Habits manager:** Archive hides a habit from daily check-ins, routine/desk-sheet views and current weekly goals. Switch Habit view to Archived habits to inspect/edit retained history or Restore. No dates, notes, pauses or streak records are removed; existing sync and workspace Undo apply. Monthly recorded totals keep archived history.

- **Habits → edit a target or pause → Save Changes:** schedule changes are recorded from that local day onward. **Weekly Insights → Long-term habit trends → Schedule changes** shows retained changes. Earlier dates remain unknown and use current settings only as context; CSV labels the schedule basis. Same-day changes retain the latest state, up to 100 dated settings; no old check-ins are rewritten.

Typing habits show **total practice days** first, **This week** (Monday through today), and a smaller current streak. Use **Check in** to record today; **Practised today** reverses today’s check-in through the existing habit sync. Counts derive from unique valid saved dates through today; history and other habits stay unchanged. This presentation applies to habits named Typing (case-insensitive), except explicit days-since counters.

Days-since habits such as Haircut show elapsed calendar days and the last recorded date. Use **Got a haircut today** to reset the counter or **Correct date** to fix it. They stay outside daily completion totals; previous completion history is preserved.

---

<a id="managing-trackers"></a>

## 💳 Manage trackers and Finance

**Where:** **Trackers** in the sidebar, then its tab/compact selector; **Finance** is a separate sidebar section.

| Workflow                   | How to use it                                                                                                                                              | Demo / account requirement                                                                                                           |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Review journals/budgets    | **Trackers → Expense & Budget** → choose a journal/year; inspect summaries, search or export matching rows. **Log Expense** adds a separate manual record. | Real sheets need the configured tracker source and permitted account. A demo figure is fictional.                                    |
| Track subscriptions        | **Trackers → Subscriptions** → add/edit a plan, record payments, inspect **Total expense**, forecasts, evidence or renewal decisions.                      | Editable account tracker records; connected journals/receipt search need their respective sources. Nothing cancels provider billing. |
| Track recharges            | **Trackers → Airtel Recharge** → review/import confirmed payments and explicitly save plan validity/benefits. Family records stay separate.                | Manual/account records plus optional journal imports; no automatic Airtel connection or purchase.                                    |
| Manage purchases/documents | **Trackers → Gadgets & Assets → Manage asset** for documents, warranty, service, claims or maintenance.                                                    | Real asset rows use configured sources; private uploads/previews need signed-in account and private Blob storage.                    |
| Review investments         | **Finance → Overview**, **My holdings**, **Mother’s holdings**, **Allocation**, **History** or **Health**. Use **Refresh Finance** when needed.            | Owner-only configured workbook, read-only. No guest/private portfolio or trading connection.                                         |

Sheet-backed trackers and Finance use a link-readable Google Visualization source. App owner checks do not make the underlying sheet private: read the [spreadsheet privacy boundary](#setup-and-privacy) before connecting one.

### Subscription Manager

Add, edit, search, and filter subscriptions, with active plans first. Plans needing attention appear under **Needs review** and can be marked **Completed** without losing payment history. Completed plans are excluded from active spending projections.

**Recurring spending forecasts:** Subscriptions previews 3, 6, or 12 months using active recurring prices/dates, partial months, and separate currencies. Unknown cycles, bundles, one-time/future purchases, price changes, refunds, and shared settlements are not inferred. Forecasts do not mark payments paid.

**Subscription follow-up:** Log cancellation requests, confirmations, final charges, and refunds without changing plan status/totals. Track domain/certificate/licence expiries and review possible service overlaps. Nothing automatically cancels or merges plans.

**Subscription planning:** Use the **Renewal decision queue** for overdue/next-30-day reviews, or edit a plan to choose **Keep**, **Cancel before renewal**, or **Decide later**. Cancellation intent appears in renewal alerts; billing continues until you cancel with the provider. Account-synced **Monthly subscription budgets** separate INR/USD/EUR/GBP and show the remaining or over-budget amount, a utilization bar, and near-limit (90%), at-limit, and over-limit labels. Estimates use active saved plan rates, not actual payments. Zero limits remain valid; annual/quarterly plans use monthly equivalents.

Individual subscription cards put the saved price, renewal date and edit/renew controls at the top. The renewal review groups recent payments and supporting evidence, with the existing choice/reason controls below. Payment histories, shared expenses, follow-ups and documents remain available below the review under **Records & supporting details**, with consistent full-width disclosure rows and keyboard focus.

Subscription review panels use compact headers and bounded lists. Renewal decisions still record intention only; overlap suggestions do not merge or cancel services. Budget limits remain currency-specific, and payment imports require preview and explicit approval.

**Payment reconciliation:** Preview a local CSV (`name,date,amount,currency,reference`; reference optional), match existing plans, and approve. Supports 500 rows / 500 KB, ISO dates, and positive two-decimal amounts. Only unique exact name/currency matches are suggested; duplicates are skipped and unmatched selections block approval. Imports preserve existing payments and plan settings without creating plans or charging bundles separately.

**Shared expenses:** Record payer, date, total, and shares that add up exactly. Mark reimbursements to update balances; edits/removal require confirmation. These tracker-synced records do not change spending totals or send payment requests.

The **Total expense** dialog separates recorded payments from monthly/yearly projections, keeps currencies separate, and counts shared bundles once. Journal imports detect named service payments; their start date is the first recorded payment, not a verified signup date. Monthly cadence is inferred only from repeated payments. Duplicate invoice/journal representations are counted once.

**Price history:** creating a subscription records its current rate; changing amount, currency, or billing cycle appends a dated rate. Existing records establish their previous rate when first changed, without assuming a historical effective date. The latest 500 entries remain with the subscription. Compare rate changes in the expanded history and actual paid spending in Monthly report. Rates do not create payment receipts or alter past expenses. Direct rate comparisons use matching currencies and billing cycles; annual-equivalent comparisons can compare different recurring billing cycles within the same currency. Bundled/nonrecurring rates stay separate, and free previous rates have no percentage baseline.

**Planning and usage:** monthly/annual equivalents and category totals keep currencies separate. The upcoming-payment timeline covers three calendar months and labels projections and access expiries. Comparable recorded price increases are highlighted. **Used recently** records the date you confirm usage; it does not monitor provider activity. Status changes saved through Edit append dated history, without reconstructing earlier pauses.

Optional trial-end and cancellation deadlines guide **Add Google Calendar alert** and **Add review task**. Choose 1, 3, or 7 days before the deadline (default 3). A passed Calendar alert time moves to 15 minutes from now with a notice. Saved reminder dates prevent ordinary repeated clicks for the same date; changing a deadline or lead time does not automatically update an already-created reminder. Provider cancellation still requires your action.

**Bills, invoices & documents** accepts private PDF, PNG, JPG, DOCX, and TXT uploads up to 3 MB per file, plus external document links. Files use the configured private Vercel Blob store; account-scoped authenticated downloads are delivered as attachments. The subscription saves the file reference, name, upload date, and size through the existing tracker revision flow. Check tracker sync status after upload; drafts remain local if that save fails. Storage usage counts toward your provider plan. Database and JSON snapshots contain file references; successful encrypted external backups also create separate copies of uploaded file contents. No bill parsing, malware scanning, or automatic payment is performed.

Uploaded documents have no inactivity expiry or last-opened requirement. Saved asset references protect their files from the manual unused-file cleanup regardless of upload age. The 75-day threshold applies only to unreferenced uploads, and deletion requires explicit confirmation. Continued availability depends on maintaining the storage account; external links are controlled by their source. Workspace snapshots contain file references. Successful encrypted external backups also create verified encrypted copies of uploaded files under a separate Blob prefix, without a TTL. Downloads can use these copies if the original is missing. These copies use the same Blob provider; they are not a backup with a separate provider. External links are not fetched or copied.

Private PDFs and images support in-app **Preview**. PDFs render locally with an on-demand PDF.js worker and Previous/Next controls, including browsers without an embedded PDF viewer. File contents stay behind the authenticated document route. Attachment names can be edited; confirmed removal detaches the reference without deleting the private file. Older backups retain their references. External links and other file types open or download instead of rendering in the preview.

### Airtel Recharge

**Airtel family recharges:** Keep each member’s phone, plan, observations, and payment history separate from your ledger. Screenshot prices/data/countdowns are observations, not payments or guessed dates. Exact confirmed dates drive countdowns. Profiles are editable/archiveable and use tracker sync, backups, and guarded Undo; family history excludes personal journal imports.

The dedicated tracker separates main plans from data top-ups and keeps payment dates distinct from activation/validity dates. Saved plans can include allowances and benefits you actually use. Included subscriptions link to the recharge payment; one-time upgrades remain separate from recurring charges. Failed attempts and other-number transactions are excluded from spending totals.

The saved Airtel plan card separates remaining validity, plan start/end and payment date. Allowance chips and included-benefit tiles retain the distinction between confirmed use and available benefits. **Edit plan** opens the existing editor.

**Import Airtel transactions** previews pasted history or CSV/JSON before saving selected successful payments. Enter your number to exclude others. Duplicates, previously removed imports, failed payments, and unsupported statuses are excluded. Choose main plan or data top-up for each payment; importing history does not replace the current plan.

The Airtel import panel groups preparation and preview, with **Supported fields & formats** available on demand. Gmail receipt panels group service/date filters and keep original-message review and explicit payment confirmation. Opening either panel does not import a payment.

CSV starts with `date` and supports `number,amount,status,kind,method,time,notes`; JSON accepts an array with the same keys. Dates accept ISO or day/month/year. Same-date, same-amount, same-status records are conservatively treated as duplicates; distinct payments can be entered manually.

Renewal records the confirmed payment and validity, archives the previous plan, and explicitly confirms included benefits. Linked subscriptions and the plan update together through the revision-checked save path. Restoring a payment does not activate an old plan. **Routino does not purchase recharges or automatically fetch future Airtel transactions.**

### Reports and reminders

**What-if forecast:** Subscriptions → Spending forecast → What-if scenario compares keeping active plans, excluding future renewals, or changing amounts/cycles in temporary copies. Choose Preview scenario to see the difference per currency. Original renewal dates remain anchors. No provider is contacted and no subscription, payment or status is saved. Reset scenario, or close and reopen, to discard it.

**Journal summaries:** Tracker Hub discovers year-labelled tabs such as `2027 Expense Journal`, `2027 Summary`, and `2027 Fam Pay Expense Journal` from the configured link-readable spreadsheet. New years appear in journal tabs and summaries on the next successful sync, using the existing journal column layout (the legacy 2023 layout remains supported). Historical sources are retained; failed refreshes keep earlier successful data labelled stale. Summaries offer monthly/category drill-down and separate full-journal reconciliation. Income, counts, and balances describe the full journal; FamPay stays separate. Unavailable summaries are labelled rather than shown as zero.

**Manual expenses and readings:** **Log Expense** and **Save Reading** store additions separately in the account tracker workspace, using local drafts and revision-checked database sync. Spreadsheet rows and Summary pivots stay unchanged. Manual expenses appear in the selected current-year journal and monthly totals; the budget labels Summary-plus-manual totals explicitly. Check tracker sync status after saving. JSON export/import and database snapshots include these records. The old temporary in-memory write endpoint no longer reports a successful save.

**Gmail receipt review:** Search likely receipts from Airtel Recharge or Subscriptions using sender, subject, date, and snippet only. Review the original and confirm your successful payment before adding or linking it. Duplicate checks preserve totals; amount/date suggestions need review. Email never determines plan validity or renewal dates, and messages/attachments remain unchanged.

**Reminders inbox:** Review deadlines, renewals, domain/certificate/licence expiries, warranties, and maintenance through the next 30 days. Filter and open source records. Browser alerts require support/permission and an open app; closed-app delivery is not promised.

**Reminder snooze & source links:** Snooze an occurrence for an hour, until tomorrow at 9 AM, or a week without changing its source date. Account-synced snoozes suppress matching alerts; changed deadlines form new occurrences. Missing sources are never replaced with different records.

- **Payments calendar:** recorded and projected subscription dates plus recharge/bundle expiry. Projections are labelled, month-end/leap-year dates follow the original anchor, and shared bundle expiries use one recharge entry without assuming its next price.
- **Monthly report:** the dialog keeps its header visible while the report scrolls. Choose Month for the recorded subscription/recharge comparison, per currency. **How payments are counted** explains exclusions. Search across recorded months below; **Date & amount filters** expands additional filters, and CSV export uses matching rows. Percentages appear only with a nonzero previous baseline; missing records are not proof of zero spending.
- **Search all payment history:** filter across months by text/service, date, currency, and amount. **Export rows as CSV** exports all filtered rows, including other pages, with quoted fields and spreadsheet-formula protection.
- **Expiry reminders:** upcoming seven days and up to 30 days overdue. Expired bundles need review; the app does not assume a paid renewal.

The notification bell links to relevant mail, calendar, overdue-task, expiry, and backup items. Dismissing a notification does not complete a task or renew a plan. Alerts appear in-app, with optional browser reminders as described above. No email or background push delivery is configured.

### Gadgets, documents, and asset care

The private attachment panel also appears on each **Gadgets & Assets** card. Asset bill references save separately in the account tracker workspace without changing the source spreadsheet’s purchase records. Product, model, order date, and seller identify the asset, so moving a spreadsheet row does not detach its bills. Changing those identifying values requires relinking; identical records with the same identifying values share attachments.

Each asset has a **Warranty** panel for a confirmed expiry date and a review task 30 days before expiry (or today when that reminder date has passed). Check the invoice/provider terms; the app does not infer warranty duration. Existing reminder tasks remain when an expiry date changes. **Service history** records repairs and maintenance with dates, providers, INR costs, notes, and private receipts; entries can be edited or removed with confirmation. These optional records use the existing account tracker revision flow.

**Asset detail & planning:** **View details** opens a private asset page with documents, warranty, care history, and linked notes; copy its link for another signed-in device. Optional straight-line/declining-balance estimates preserve purchase prices. Identifier masking hides values on screen but is not encryption.

**Documents & asset care:** Gadgets & Assets provides a searchable **Document library** and **Manage asset** tabs for Documents, Warranty, Service history, Claims, and Maintenance. Private previews/uploads remain available, tab changes preserve drafts, and the modal adapts to desktop/mobile.

**Warranty claims & checklist** stores contacts, references, status, notes, and evidence. **Maintenance schedules** support one-time or repeating intervals (1–3,650 days), completion history, and overdue highlighting. Completing a repeat advances from its actual completion date. Removal requires confirmation; records sync/back up without rewriting purchase history or automatically creating alerts/events.

### Finance — read-only portfolio

Open **Finance** from the sidebar, `/dashboard?tab=finance`, or **Open Finance** in the command palette. **Overview** keeps My investments and Mother’s investments separate; Show combined value is an optional holdings-only total. **My holdings** and **Mother’s holdings** offer name/symbol/category search, exact units and source-row links. **Allocation** compares Current Networth asset values against existing Ideal Allocation targets. Liabilities stay separate from asset percentages; the reported sheet total is labelled as the sheet’s calculation. No costs, profit/loss or XIRR are invented.

Set server-only `FINANCE_SPREADSHEET_ID` and `FINANCE_OWNER_EMAIL` (falls back to `TRACKERS_OWNER_EMAIL`). The configured workbook needs the existing tabs `Stocks`, `MF`, `Mummy MF ` (including its trailing space), `Ideal Allocation`, `Current Networth`, `Monthly Budget`, and `Snapshot`, with their existing header/column layout. The adapter reads those bounded ranges through Google Visualization and never reads `MF & Stocks` for totals. Like the existing tracker adapter, it requires a link-readable workbook; this feature does not change sharing or add OAuth scopes. It returns no sheet data or URL to guests or other accounts. A private-sheet OAuth reader is not implemented.

The active Finance view checks for updates each minute while visible and on returning to the window. **Refresh Finance** fetches current sheet values immediately; Google’s imported NAVs/quotes may lag. “Updated” is a retrieval timestamp, not a market-price timestamp. Values are cached server-side for up to 60 seconds per account/source; a manual refresh bypasses that cache. Missing quotes/invalid units or mismatched amounts produce an incomplete portfolio with an explicitly labelled known subtotal. Allocation percentages are withheld when asset coverage is incomplete. A failed refresh preserves the last successful active-view snapshot with an error; changing accounts or leaving the view clears that in-memory snapshot. No portfolio data is added to workspace records or browser local storage. All edits stay in Google Sheets via **Open spreadsheet**.

Finance also shows separate Stocks and Mutual funds totals for your personal portfolio. Tap either card to open only those holdings; Mother’s holdings stay separate. Missing quotes keep the affected total incomplete.

This first Finance version covers current holdings and allocation. Insurance records and Summary charts remain in Google Sheets; they are not imported as investment values.

**FIRE target** in Finance Overview reads Monthly Budget’s Total and labelled FIRE number (28x) value, with monthly and annual spending. Annual spending is monthly × 12; the target stays the sheet’s value. Missing values show Unavailable. This estimate does not model inflation, tax or returns and does not include Mother’s holdings in a progress calculation. Use View budget to edit in Sheets.

### Finance review tools

1. **Overview → FIRE target → Budget breakdown** shows planned spending categories and whether their subtotal matches the recorded monthly total.
2. **Try a FIRE scenario** lets you enter temporary monthly spending and a positive multiplier. The preview is spending × 12 × multiplier; **Reset to sheet values** discards changes. It does not save, change the sheet target or predict inflation, taxes or returns.
3. **Health** lists unusable holdings and source-total reconciliation, with links to the affected sheet rows. Quote timestamps are unavailable, so a usable value is not a freshness guarantee.
4. **Allocation** shows percentage-point gaps against your saved targets. Missing category values withhold percentages and gaps; no trades are suggested or placed.
5. **History** lists recorded Snapshot category values newest first, with category filtering and source-row links. Different dates are kept separate; records are not added together into a portfolio history or performance calculation. Unrecognised dates remain labelled and sort last. Refreshing does not write snapshots.

All tools are read-only. Scenario inputs live only in the current view, and no portfolio values enter browser storage or workspace sync.

### Finance insights and display controls

- **Overview → Largest holdings** lists the five largest positions for the selected owner. Percentages use that owner’s complete reconciled portfolio; incomplete data withholds shares.
- **History → Compare recorded snapshots**: select an earlier and later row for the same category and item. The difference is a nominal recorded-value change, not investment return; deposits, withdrawals and price changes are not separated.
- **Overview → FIRE target → Try a category budget scenario**: edit planned categories and the multiplier temporarily. This totals the categories, rather than silently using a differing sheet Total. **Reset category scenario** restores source figures.
- **Health → Source health** lists each tab and its read time for the last complete snapshot. When refresh fails, previous timestamps stay explicitly labelled as previous successful reads. These are retrieval times, not market quote times.
- **Hide amounts / Show amounts** masks amounts, units and scenario inputs only within Finance, keeping controls and layout in place. Scenarios are disabled while hidden and recover their temporary values when revealed. This is a visual display control, not encryption or access control; links still open the actual spreadsheet. The preference is not persisted or synced.

### Finance search and review

- **Cmd/Ctrl+K** searches loaded holding names, symbols and categories after opening Finance once in the signed-in visit. Choose a result to open and highlight its row in the correct owner’s portfolio. The dashboard keeps only an account-scoped names/symbols index in memory; amounts are excluded. Signing out or changing accounts clears the index, and access denial clears it too. Record type **holding** narrows search; date and expense amount filters exclude these undated holding records.
- **History → Compare recorded allocation** requires two complete same-date sets for the current asset list. Duplicate rows, mixed dates, unknown assets or missing amounts withhold a comparison. Current workbook history may not yet have complete dates. Percentages are recorded category mixes, not investment returns.
- **Refresh changes** appears after a second successful read during the current Finance visit. Expand it to compare holding values, prices and units with the previous successful read. Added/removed identities stay separate; quote changes, edits and contributions are not treated as gains or losses. Failed refreshes preserve the last successful comparison; leaving Finance clears the baseline.
- **Budget breakdown** includes category shares based on the complete category subtotal; missing amounts withhold shares. A differing sheet Total stays labelled separately.
- **Compact overview** collapses family, FIRE and wider-sheet cards while keeping portfolio totals and investment-type cards visible. **Expand overview** restores the details, including temporary input state. This layout choice is local to the view and is not saved or synced.

### Payment, journal and review details

**Renewal payment evidence:** Manually marked renewals show a review count when no Gmail receipt or verified journal reference is linked. Review exact service/date/amount matches from loaded personal INR journals, then explicitly confirm a reference-only link. Stale or already-used sources are blocked. Gmail receipt review can attach a receipt to the existing payment. Links preserve payments, totals and spreadsheet rows; missing evidence does not mean unpaid. Unavailable journal sources are flagged for rechecking.

**Renewal decisions:** Active monthly, quarterly and annual plans bring their saved price, three latest dated payments, price comparisons and existing reminder controls into one card. Choose Keep, Cancel before renewal or Decide later through the existing workspace save path. Choices from a different renewal date are flagged for review. These are planning records: cancellation still requires provider action, and past payments and plan status stay unchanged.

**Recorded monthly price changes:** Monthly subscription cards compare the latest recorded charge with the previous distinct amount across recorded months, including services such as Apple Music. They show the amount/percentage change and when the new charge was first recorded. Ambiguous months and currency/billing-cycle changes are excluded. Comparisons do not rewrite records. For an active monthly plan, **Use latest payment as plan price** previews the monthly/yearly equivalents before explicit confirmation updates its saved rate and price history. One unambiguous recorded monthly payment can qualify; matching rates, mixed charges, other currencies/cycles and inactive plans do not offer the action. Changed plans/payments block stale previews. Existing payments, renewal dates, documents and unrelated plans stay unchanged; check sync status after confirming. This does not change provider billing.

Journal **Export CSV** downloads the currently filtered rows, preserves hashtags, Unicode and line breaks, and treats formula-like text as literal spreadsheet text. Saved journal records and numeric amounts are unchanged.

- **Trackers → Expense & Budget → Journal summaries → Compare journal years:** select two journals and the same month. Category amounts come from loaded ledger debits, not Summary pivots; missing rows and unavailable sources are labelled.

- **Trackers → Expense & Budget → Possible duplicate expenses:** inspect rows with matching valid dates, item names and debit amounts. Review opens the identified journal row. Repeated purchases or overlapping journals can be legitimate; nothing is automatically removed or excluded from totals. The compact header shows the candidate-group count; expand it for a scrollable list and original-row review buttons.

- **Subscriptions → Upcoming payments & usage review → Payment evidence gaps:** review up to 12 recent recurring periods with no payment recorded. Only known active recurring plans with a start/payment baseline are assessed. Changed billing cycles are excluded, paused periods are skipped and dates follow the recorded current renewal day. Gaps are candidates for manual review, never an unpaid-bill claim. Early payments and incomplete history can require manual checking.

- **Overview → Today queue** combines due/overdue tasks, open application follow-ups, saved-link reminders and loaded renewals. Open a row to use the existing editor or section. Completed/skipped work and reviewed links stay out. Follow-up and task deadlines for one task appear once. Snoozing notifications does not remove due work. Expand the compact count header to see today/overdue labels and a scrollable list; the empty state refers only to loaded records.

- **Subscriptions → Before your next renewal** accepts an optional decision reason and shows Decision history. Recorded changes append choice, reason, renewal date and timestamp; unrelated edits do not create events. Older choices are not assigned invented dates/reasons. History is bounded to 200 entries and blocks a further decision rather than deleting old entries. Decisions remain planning-only and do not cancel billing, change status or create payments. Existing tracker Undo applies to these changes.

---

<a id="troubleshooting-sync"></a>

## 🔄 Troubleshoot sync and recover data

**Where:** Header sync indicator → **Open Sync Center**, or **Sync Center** inside **Workspace tools** on compact screens. Deeper backup settings are under **Preferences → Database & Sync**.

| What you see                             | What to do                                                                                                                                                                                               | Requirement / boundary                                                                                                           |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Checking updates or a failed source read | Open the sync indicator for check times/queues, then **Sync Center → Data freshness**. Retry the affected source; failed reads retain loaded data.                                                       | A source read is different from a workspace save; preview data is not a successful personal-account sync.                        |
| Offline or pending edits                 | Keep the page open, inspect the pending queue and reconnect with the same account. Use **Retry sync** when available. Export local data before clearing storage/reloading after a storage-write warning. | Offline use needs a previously loaded workspace; connected APIs still need network/authentication.                               |
| Revision conflict                        | Review local/cloud differences and preserved recovery copies before choosing a resolution. Avoid replacing newer edits blindly.                                                                          | Account-scoped recovery; a stale preview must be refreshed.                                                                      |
| Calendar archive read error              | **Time Audit → Retry loading history** reads saved pages; **Resume / check changes** continues the existing sync checkpoint.                                                                             | Requires Google/archive setup for real history. It does not change calendar events.                                              |
| Missing/deleted workspace record         | Inspect **Undo history** or **Recycle Bin**. Review a backup change preview before confirming a larger restore.                                                                                          | Undo is temporary/session-scoped; Recycle Bin/snapshots need Neon. External Google events/uploads have separate recovery limits. |
| Backup or uploaded-file health warning   | Open **Check saved data**, **Data health** or backup settings, verify availability and keep a private export.                                                                                            | Missing/unreadable is not proof of deletion. Blob backups require configured credentials/key and successful execution.           |

The public demo needs no sync. Cross-device persistence requires the same signed-in account and configured durable storage; browser/file fallback alone does not provide it. Source refresh timestamps are retrieval times, not guarantees of complete coverage or current market quotes.

### Optional browser reminders

**Quiet hours & private text:** Preferences → Browser reminders → Quiet hours & private notification text. Save local start/end times and optionally hide record names in browser alerts. The range may cross midnight; equal times mean quiet all day. Quiet items are not marked delivered and only still-eligible reminders can appear later while the app is open. In-app reminders and source dates remain unchanged. Settings are scoped to this account on this browser and do not enable notification permission.

Enable **Preferences → General → Browser reminders** to request notification permission. The preference is account-scoped on this browser; other devices need their own permission. Task due/overdue and renewal alerts require an open Routino tab and loaded workspace data. Date-only tasks are due that day; timed tasks wait until their due time. Alerts are deduplicated per item/day, with at most one delivery per minute after startup. Browser/OS settings may suppress delivery, and titles may appear on the lock screen. No background push service is configured.

### 🗑️ Recycle Bin and Undo

**Database quota recovery:** In **Sync Center → Save confirmation & recovery**, a recognised database quota failure pauses automatic core-workspace and tracker retries for the affected account. Local queues are retained. **Export pending changes** downloads that account’s pending core patch and tracker snapshot without clearing either queue. The file can contain private data; it is a recovery copy, not a cloud backup or automatic restore file. An empty queue alone does not confirm database sync. After quota is restored, choose **Retry sync**. If the initial workspace read failed, account verification must be restored first; another retry may be needed to flush the core queue. Conflicting revisions still require the existing conflict workflow. Other provider-specific syncs are unchanged. If browser storage is unavailable, the pause can only last in the current page session and new edits cannot be guaranteed durable. Demo mode uses local storage and has no personal database confirmation.

**Sync & recovery:** **Sync Center → Preserved recovery copies** lets you search, inspect, and download local conflict drafts/caches. Compare and restore one supported record with explicit confirmation; pending edits or stale previews block restoration. A safety snapshot preserves the prior state and unrelated records. Selective recovery requires Neon Postgres and does not restore missing uploads or external calendar events.

**Undo history:** Keep up to 20 supported actions for 30 minutes in the current account session. Record guards skip newer edits; reload clears callbacks. Deleted records remain in Recycle Bin, and Google Calendar uses its separate Undo path.

**Restore change preview:** Preferences → Database & Sync compares backup additions, removals, edits, ordering, and unchanged counts before restoration. Encrypted note content stays hidden. Restore requires confirmation and an unchanged account/workspace version. Local JSON imports preview only supported fields present in the file; previewing never writes records.

Open **Recycle Bin** from the desktop/mobile sidebar at `/dashboard?tab=recycle-bin`, or through **Database & Sync**. It retains deleted tasks, notes, habits, custom events, quick links, subscriptions, and recharge records until restored.

On Neon Postgres, an additive database trigger captures deletions in the same write transaction. Earlier deletions cannot be reconstructed retroactively. Restore checks the exact workspace version, refuses existing IDs, and preserves unrelated records. Sync or export pending edits first. Journal-only records are restored by removing their hidden-record marker. No permanent-purge action is provided.

The bin is included in database and external snapshots. Ordinary local workspace exports contain active records only. Other storage providers retain their existing save behavior but do not provide this database bin.

Task completion/deletion, recurring-task actions, subscription completion/deletion, and recharge removal offer a **15-second Undo toast**. Undo affects only the action's records, checks the signed-in account, and refuses to overwrite subsequent changes. Undoing recurring-task completion removes its generated next occurrence only if unchanged. An already-restored ID may remain in historical bin entries; restore will not overwrite it. Undo is temporary and does not replace backups.

### 🔐 Sync, backups, and health

**Actionable health findings:** Sync Center → Check saved data → Open affected record navigates to the exact loaded task, ordinary note, subscription or asset when a source is identified. Missing or ambiguous sources stay unopened with a message; duplicate-ID findings require manual review. This remains a read-only check and never repairs or deletes data automatically.

### 📲 Installable app and offline workspace

**Everyday use:** Supported installed-app shortcuts open Quick Capture (`/dashboard?action=capture`), Tasks (`/dashboard?tab=tasks`), and Focus Timer (`/dashboard?action=focus`). Opening a shortcut does not create records or start a timer. The shell works offline; connected services need a connection.

The production app provides `/manifest.webmanifest`, PNG icons, and a service worker for supported browser installation. Use the same production URL and signed-in account as your browser workspace. Installation availability and window appearance depend on the browser and operating system; iOS installation uses Safari’s Add to Home Screen flow. A separate origin such as localhost has separate device storage.

Visit online first and check **Sync Center → App shell ready offline**. The worker caches the dashboard shell and its required static assets; root and dashboard navigations can fall back to that shell offline. Required chunks retry; a missing required chunk blocks the new worker so the prior worker remains available. Optional asset failures are tolerated. API/authentication responses are excluded from caching. A waiting worker offers **Update & reload**.

Tasks, notes, habits, and generated ambient sounds can use the locally saved workspace while offline. Locked notes still require their passphrase. Core edits queue under the last verified account and retry after authenticated reconnect; database sync does not require a successful Google Calendar/Gmail request. Google/Outlook APIs, speech services, and external links may remain unavailable offline. Tracker conflict/revision handling remains separate. Local storage can be cleared or evicted by the browser, so keep backups. Failed core workspace or tracker storage writes show a persistent warning; keep the page open, export a backup, and verify cloud sync before reloading. Storage estimates alone do not guarantee that localStorage writes will succeed.

**Sync Center** in the header shows pending core sections, last successful save, storage estimates, offline-shell readiness, Retry sync, and a shortcut to backup preferences. A cached shell is not proof that every record has synced; verify the pending queue and account save status.

### Saved workspace and conflicts

The header’s **Sync Center → Data health** shows database reachability, latest account update, database/external backup age, and pending core/tracker saves. Health checks run when the panel opens or **Check now** is selected. Local pending counts refresh while open; status is informational and does not replace backup verification.

**Workspace reliability:** Account-scoped caches, record-level updates, and database revisions preserve unrelated changes. Stale saves open local/cloud comparison with recovery copies. Legacy data stays with its recorded owner; unknown-owner caches and original copies are retained. Older tabs must refresh before saving.

**Device sync activity** shows an account-scoped browser ID/nickname, last seen, successful saves, and pending-edit reports while visible/online. Reports older than five minutes are stale. This is not a security-session list; local recovery copies are not uploaded to other devices.

The **Sync Center** button announces its dialog state to assistive technology. Use Escape to close the dialog. In the restore drill, **Choose backup file** opens the file picker from the keyboard. Data health is a named region for screen reader navigation.
**Sync troubleshooting guide** summarizes the current sign-in, quota, save-error and tracker status, then explains the existing steps for pending local changes, conflicts, quota pauses and stale device reports. The guide itself does not trigger sync or change records. Keep browser storage intact while a local queue is pending; a local backup restore drill is only a file check and preview, not proof of database restoration.

**Data health:** Sync Center performs a read-only check of saved records and up to 50 private file references. Suggestions never change records; failed storage checks mean unconfirmed availability, not deletion.

**Backup coverage & document bundles:** Verify attachment copies in **Sync Center**, then export up to 25 items / 20 MB as a private `.tar.gz` with files, contexts, SHA-256 hashes, and availability. External links are listed without fetching. Counts cover checked pages; stale inventories are rejected and source records remain unchanged.

**Document retention:** Preferences → General reviews unreferenced uploads older than 75 days. Live records, Recycle Bin, and backup references protect files. Cleanup requires permanent-deletion confirmation and a fresh reference check; unavailable storage blocks cleanup. No background purge runs.

Core workspace records refresh every 30 seconds and on browser focus. Pending edits are merged before refresh; older reads cannot replace newer edits. Empty saved arrays remain empty rather than being reseeded with demos.

Core saves patch submitted fields, preserving unrelated records. Invalid input and temporary storage failures have distinct responses; only successful saves advance the reported revision. Habit history merges preserve explicit unchecks, deletions and ordering. Neon task saves merge touched IDs atomically, including concurrent additions. Tracker saves validate records and reject stale revisions. Account-scoped local drafts support retries; conflicting tracker changes require review with download/reload options. Browser or filesystem fallback alone cannot sync across devices.

**Preferences → Database & Sync → Sync health** shows connectivity, pending edits, save/conflict status, last database update, and backup timestamps. Retry pending saves respects conflicts. Server checks run when opened or requested; local draft counts do not trigger storage calls.

### Database snapshots

Neon captures the first pre-change state each UTC day. Database backup controls provide manual snapshots, counts, download, and restore. Restores require the unchanged workspace version and atomically create a safety copy first. Current and snapshot Recycle Bin entries are retained, with current entries winning duplicate IDs. Save or export pending drafts before restoring.

Snapshots are in a separate table in the **same Neon database**. Other storage providers do not provide this history. Keep an external copy for protection against database loss. Scheduled snapshots retain up to 30 days.

### Encrypted external backups

Optional **private Vercel Blob** copies provide storage outside Neon. The job compresses and encrypts saved workspace data with AES-256-GCM, writes one immutable snapshot per account per UTC day, then reads it back to verify it. Snapshots have a 2 MB size limit and 30-day retention. A same-day manual run verifies the existing copy rather than replacing it. Workspace snapshots are verified before attachment catch-up; the scheduled job prioritises snapshots across accounts, bounds Blob operations by its time budget and reports incomplete or deferred work. Expired snapshots are cleaned even when the daily copy already exists.

Configure Blob credentials and `WORKSPACE_BACKUP_KEY`. Keep a secure copy of the key outside Vercel: replacing it makes older snapshots unreadable. Encrypted notes also retain their separate passphrase requirement. Authenticated recovery downloads can be imported through workspace restore. Backup failures do not alter live data or database snapshots; unsynced browser drafts are not included.

The notification bell and Sync health flag missing/unreadable backups and snapshots older than **48 hours**. Automatic checks are cached per account/browser for six hours, with a 15-minute retry delay after failures. Manual health checks update the cache. A recent backup does not guarantee future scheduled jobs will succeed. Blob usage shares your plan's allowances; this setup does not guarantee free storage.

Treat all recovery exports as private. Back up before changing infrastructure, database credentials, or encryption secrets.

### Read failures, pending changes and recovery details

**Background refreshes:** Google and Outlook combine overlapping tab-return checks with a one-second cooldown. Reads time out after 20 seconds and retain loaded data for the next retry; explicit refreshes still work and preserve inbox pagination. Drive metadata reads also have bounded timeouts. Workspace and tracker GET responses include `Server-Timing` phases for authentication, database reads and total handling time.

**Backup freshness:** Sync Center shows the last portable workspace export requested for this account on this browser, whether those exported fields changed, and a 7 / 14 / 30-day reminder or Off. Export directly from Sync Center or Preferences. Only a timestamp and SHA-256 fingerprint are stored for comparison; download initiation cannot confirm that a file was saved to disk. Spreadsheet data, uploaded file contents and database snapshots are separate. Reminders appear inside Sync Center, with no automatic downloads or notifications.

The header sync indicator appears on phone, tablet and desktop: a green dot accompanies successful workspace checks, a pulsing dot marks checking/saving, amber indicates offline or pending/error states, and grey indicates local-only or waiting status. Its text explains the current state; colour alone does not indicate status.

Click the sync indicator to see workspace and tracker check times, connection state and this device’s pending-change status. **Open Sync Center** opens the existing detailed sync controls. Opening the panel rereads the local queue without triggering a save or an extra sync request.

Click or tap outside the panel to dismiss it, or press Escape to close it and return keyboard focus to the sync indicator. Outside clicks keep their normal action.

- **Reminders:** search name, date, type or details; select visible reminders → choose a time → Preview bulk snooze → Confirm. Changing filters or source data invalidates the preview. Only selected visible occurrences are deferred; source deadlines remain unchanged. Existing individual Resume actions remain available.

- **Sync Center → Pending change preview:** inspect Add/Edit/Delete records in the local core queue. Unknown earlier states say Save, protected-note titles are masked, and tracker queues remain separate. Refresh local preview rereads this device without sending changes.

- **Sync Center → Data freshness** shows observed Gmail, Calendar, Outlook, Trackers and Finance reads during the visit, separately from the last workspace save. Partial/failed reads do not advance last-success time. Unknown means no verified successful read was observed. Finance loads only when opened, and no source is fetched merely to populate the panel. Times describe retrieval, not market quote age or complete calendar/mail coverage.

Google error responses preserve the last loaded connected account/data; freshness reports the failed attempt without replacing successful-source timestamps.

Workspace background checks use account-bound conditional responses: unchanged Postgres workspaces return 304 without downloading the saved JSONB document. Tracker checks select only tracker fields instead of downloading the typing archive. Focus and visibility bursts share an in-flight read. Stalled workspace/tracker reads time out after 20 seconds, preserve loaded data and report a recoverable sync error. Save queues, revision conflicts and initial full loading retain their existing behavior.

---

<a id="setup-and-privacy"></a>

## 🔌 Connect services, protect data and self-host

**Where:** Deployment environment settings and [`.env.example`](../.env.example), then Routino’s sign-in/integration controls. Follow [Run locally](../README.md#run-locally) for the minimal startup commands.

**Availability:** Optional connections are not required for the public demo. Real account saves, calendars/mail, trackers, archives and uploads have different requirements; configure only what you use.

<a id="google-oauth-setup"></a>

### Google OAuth setup

1. Create your own Google OAuth web client, enable Gmail API, Google Calendar API and Google Drive API, and configure the consent screen/test users.
2. Register `http://localhost:3000/api/auth/callback/google` for local development and `https://<your-production-domain>/api/auth/callback/google` for that deployment.
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env.local`/the target environment. For preview-only use, leave them blank rather than keeping the template’s fake credentials.
4. Set a strong `NEXTAUTH_SECRET` generated with `openssl rand -base64 32`; if `AUTH_SECRET` is also configured, use the same value. Keep secrets stable and consistent across instances of one environment; use separate preview/production credentials.
5. Sign in and approve the requested permissions. Verify real account/source state in **Sync Center** rather than assuming a successful landing preview connected services.

For Outlook, register `/api/outlook/callback` on the appropriate domain in Microsoft Entra, set its variables below and grant the delegated scopes in the integration table. Google authentication and Microsoft mail/calendar connection are separate.

**Storage setup:** Remove placeholder Redis/KV credentials before preview-only development. Choose Neon (`DATABASE_URL`) or a configured supported Redis/KV backend for durable workspace saves. The local `.data/` fallback is not cross-device storage and is unsuitable as serverless durable storage. PostgreSQL-specific history/recovery features still need Neon even if core workspace storage uses another backend.

**Privacy and secrets:** Connect your own OAuth applications and database. Never commit credentials, private records, spreadsheet IDs, recovery exports or `.env.local`. Only protected notes use browser-side encryption; ordinary workspace records use authenticated storage. See [Security policy](../SECURITY.md) for reporting and hosting responsibilities.

### 🔌 Integrations and access

| Integration            | Access                                                                                                          | Behavior                                                                                                                       |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Google Calendar        | Read events; `calendar.events` for focus scheduling, focus edit/delete, renewal review events, and colorization | Explicit scheduling actions write to the primary calendar. Color changes require a version-checked preview and explicit Apply. |
| Gmail                  | Read-only message access                                                                                        | No sending, archiving, labelling, or deleting mail.                                                                            |
| Google Drive           | `drive.metadata.readonly`                                                                                       | File metadata and links only.                                                                                                  |
| Microsoft Outlook      | Delegated `User.Read`, `Mail.Read`, `Calendars.Read`                                                            | Read-only profile, mail, and calendar access via Microsoft Graph.                                                              |
| Google Sheets trackers | Optional link-readable Visualization endpoint                                                                   | Not a private OAuth Sheets API connection.                                                                                     |
| Google Sites           | None                                                                                                            | Not integrated.                                                                                                                |

Google tokens remain on the Auth.js server and are omitted from the browser-visible session. Stored Outlook credentials use AES-256-GCM with a key derived from the Auth.js secret. Keep that secret strong, private, and consistent across instances of an environment. Workspace records are account-scoped; avoid shared demo accounts for personal data.

<a id="environment-variables"></a>

### ⚙️ Environment variables

See [.env.example](../.env.example) for the template. Replace or remove placeholder storage credentials before running.

| Variable                                                             | Purpose                                                                                                                                                    |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                           | Google OAuth credentials.                                                                                                                                  |
| `AUTH_SECRET` / `NEXTAUTH_SECRET`                                    | Auth.js session protection and Outlook token encryption. Keep configured aliases consistent.                                                               |
| `NEXTAUTH_URL`                                                       | Canonical URL for the environment.                                                                                                                         |
| `DATABASE_URL`                                                       | Neon Postgres; enables database backup history and Recycle Bin.                                                                                            |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`                 | Optional Redis-compatible workspace storage.                                                                                                               |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN`                               | Alternative Vercel KV credentials.                                                                                                                         |
| `AZURE_AD_CLIENT_ID`, `AZURE_AD_CLIENT_SECRET`, `AZURE_AD_TENANT_ID` | Optional Outlook OAuth configuration.                                                                                                                      |
| `OUTLOOK_REDIRECT_URI`                                               | Outlook callback matching the app registration and environment.                                                                                            |
| `TRACKERS_SPREADSHEET_ID`                                            | Optional link-readable tracker sheet; never use confidential data with this adapter.                                                                       |
| `TRACKERS_OWNER_EMAIL`                                               | Exact account permitted to access the configured tracker source; missing/mismatched values fail closed.                                                    |
| `CRON_SECRET`                                                        | Server-side authentication for scheduled workspace backups and calendar-history jobs.                                                                      |
| `CALENDAR_HISTORY_KEY`                                               | Optional stable encryption secret for enrolled calendar background credentials; falls back to the auth secret. Reconnect enrolled accounts after rotation. |
| `FINANCE_SPREADSHEET_ID`, `FINANCE_OWNER_EMAIL`                      | Optional read-only Finance workbook and allowed owner; owner falls back to `TRACKERS_OWNER_EMAIL`.                                                         |
| `BLOB_READ_WRITE_TOKEN`                                              | Optional private Vercel Blob backup credentials. Supported OIDC setups can use `BLOB_STORE_ID` instead.                                                    |
| `WORKSPACE_BACKUP_KEY`                                               | Dedicated 32-byte base64 key for external backup encryption. Generate with `openssl rand -base64 32`.                                                      |

Only intentionally public branding/service settings use `NEXT_PUBLIC_`. Never use that prefix for secrets, tokens, database credentials, or private source identifiers.

<a id="deploy-to-vercel"></a>

### ☁️ Deploy to Vercel

1. Import your repository and configure environment-specific OAuth credentials and callback URLs.
2. Attach durable storage and set the server-side variables above. Prefer separate preview/production databases and credentials.
3. For Neon recovery features, ensure the database role can install the required additive tables, functions, and deletion trigger.
4. Optionally connect a **private** Blob store and set its credentials plus the backup encryption key.
5. Set `CRON_SECRET` and deploy [vercel.json](../vercel.json). Its daily backup job runs at `0 21 * * *` UTC, or **02:30 IST the following day**. The daily calendar-history job runs at `0 0 * * *` UTC (**05:30 IST**). Scheduled features require the deployed code and configured secrets.
6. Verify sign-in, account isolation, save/reload persistence, a second-device read, integration access, and recovery with disposable records before relying on the deployment. Check backup health and scheduled execution after deployment.

This guide describes application behavior and configuration; it does not certify an individual deployment's environment or successful backup schedule.

### Access and privacy notes

> **Privacy for self-hosters:** Connect your own OAuth applications and database. Never commit credentials, personal records, private spreadsheet IDs, or recovery exports. The optional Google Sheets adapter uses Google Visualization and requires a link-readable spreadsheet. Anyone with its URL may be able to read it; do not use confidential sheets. A private OAuth Sheets API adapter is not enabled.

**Mobile polish and privacy:** Compact workspace tools use two columns so labels and the New badge have room without overlapping. Forms use compact placeholder hints while keeping normal mobile input text readable. The expanded notes editor follows the available viewport height on phones and tablets. Signing out clears the offline account selection without deleting saved records; it does not revoke provider permissions. API and authentication responses carry private, no-store cache headers. See the [security and mobile review](security-mobile-review.md) for verified coverage and remaining checks.

**How data behaves:** A **workspace** is your saved collection of tasks, notes, routines, and settings. **Sync** saves and refreshes those records across signed-in devices; **backups** retain recoverable copies. Neither turns a forecast into a payment. Gmail/Outlook previews do not send mail, and recharge/subscription tracking does not purchase or cancel services. Protected notes are encrypted in the browser and require your passphrase; ordinary notes are also supported.

---

<a id="development-reference"></a>

## 🧪 Verification and development reference

**Where:** Repository scripts, [Contributing](../CONTRIBUTING.md), [Security](../SECURITY.md) and the linked review documents below.

**Availability:** These commands are for a local checkout or configured deployment, not buttons in the public demo. Read the write-capable verification table before running integration scripts against private storage. Use fictional data in screenshots, issues and PRs.

### 🧪 Verification and development

```bash
npm run dev                  # local development
npm run verify               # lint, type, format, unit, audit, build, and PWA checks
npm run test:mobile          # six-profile browser regression suite
node scripts/test-trackers.cjs # focused tracker regression checks
node scripts/test-workspace-features.cjs # search, history, and reminder checks
node scripts/test-review-fixes.cjs # timing, action identity, and habit counter regressions
TZ=America/Los_Angeles npm test # alternate-timezone unit suite only
node scripts/test-task-duplicates.cjs # similar unfinished tasks and duplicate confirmation keys
node scripts/test-task-quick-parse.cjs # natural-language dates, times, priorities, categories, and title cleanup
node scripts/test-calendar-navigation.cjs # date jumps, leap days, year boundaries, and DST
node scripts/test-calendar-colors.cjs # default category mappings and legacy auto-write prevention
node scripts/test-calendar-color-manager.cjs # previews, exclusions, stale versions, selective Apply, and Undo
node scripts/test-calendar-search.cjs # loaded-history search, categories, dates, and timezone boundaries
node scripts/test-workspace-resume.cjs # saved-position validation, launch precedence, and account isolation
node scripts/test-workspace-resume-lifecycle.cjs # restore cancellation, timers, and hide-time saves
node scripts/test-management-features.cjs # habit history and private document validation
```

If the environment blocks Turbopack's local process, use `npx next build --webpack` for production-build verification.

`npm run verify` builds the production app and starts it temporarily on port
3100 for PWA checks. It fails if that port is already in use. PWA checks cover
manifest/icon output, precached assets, root/dashboard offline fallback, and
API cache exclusion; they do not simulate installation on every operating
system. Service workers are registered only in production mode. The command
does not run browser profiles or the hosted Gitleaks history scan.

These integration checks require configured private storage and perform writes:

| Script                                           | Checks                                                                                                                                                                                                           |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node scripts/verify-workspace-features.cjs`     | Round-trip task activity, price history and decisions through a disposable database account, check backup metadata and preserve the owner workspace.                                                             |
| `node scripts/verify-tracker-database.cjs`       | Independent reads, stale-write rejection, concurrent task saves, and owner-data preservation using a temporary test account.                                                                                     |
| `node scripts/verify-recycle-bin.cjs`            | Transactional deletion capture, task/recharge/journal recovery, encrypted notes, stale restore rejection, and account isolation with disposable records.                                                         |
| `node scripts/verify-external-backup.cjs`        | Creates or verifies the owner's daily Blob copy, checks isolation, and confirms the source workspace is unchanged. Can load ignored `.env.backup.local`.                                                         |
| `node scripts/verify-subscription-documents.cjs` | Uploads and independently reads a disposable private Blob document, then removes only that test upload. Existing user files are unchanged.                                                                       |
| `node scripts/verify-asset-records.cjs`          | Saves warranty, repair, and receipt metadata under a disposable account; independently checks persistence, stale-write rejection, and unrelated-field preservation; removes only its test account and snapshots. |
| `node scripts/verify-calendar-color-state.cjs`   | Uses a disposable account to check independent color revisions, concurrent/stale-save rejection, and preservation of core/tracker data; cleans up only that account and its snapshots.                           |

The migration utility `scripts/migrate-tracker-records.cjs` uses a pre-migration backup and compare-and-swap guard for private tracker imports. Keep private exports in ignored `.data/`; never commit them.

### 🗂️ Project structure

```text
app/                  Next.js pages, server actions, and API routes
components/           Dashboard UI, modals, and views
lib/                  Auth, storage, service integrations, and utilities
scripts/              Regression checks, storage verification, and Apps Script
types/               Shared TypeScript models
public/               Static assets
```

Please use fictional data in screenshots, issues, and pull requests. See [CONTRIBUTING.md](../CONTRIBUTING.md) and [SECURITY.md](../SECURITY.md). Routino is distributed under the [MIT License](../LICENSE).

Pull-request and main-branch CI runs TypeScript, the local regression suites in two timezones, a production build, and the production PWA check. The responsive browser suite also scans public landing states with axe for WCAG A/AA violations; automated checks complement manual keyboard and assistive-technology review. Live provider scheduling and actual permanent file deletion are not performed by CI.

### Checks and interface reference

**Automated security checks:** GitHub Actions scans Git history for exposed credentials and audits production/development dependencies on pull requests, `main` pushes, and a weekly schedule. High/critical dependency advisories or detected secrets fail the checks. Dependabot proposes npm and GitHub Actions updates weekly, grouping minor/patch updates and leaving major upgrades separate for review. See [Security](../SECURITY.md) for coverage and merge-protection setup.

**Mobile layout checks:** CI runs Playwright against iPhone 15 browser/home-screen dimensions, iPad Pro portrait/landscape, a small phone, and desktop. Checks cover main-screen overflow, navigation, and key dialog boundaries and reachable controls using anonymous preview data. Failed screenshots and traces are retained for seven days. See [running and extending the layout checks](mobile-layout-tests.md); physical Safari keyboard and home-screen testing are still needed.

The public landing page introduces the implemented morning check-in, application progress, reviews, tasks, focus, notes, payment planning, documents and recovery tools. The landing page uses a centered hero with a labelled fictional overview matching the dashboard layout, an asymmetric dark, crimson and white feature-card grid and pill-shaped actions. Headings pair Plus Jakarta Sans with Playfair Display italic accents; dashboard typography is unchanged. Its audio and electricity demos and fictional product preview remain available without signing in; descriptions distinguish planning records from actions taken with external services.

The responsive interface includes desktop/mobile navigation, accessible dialogs, print layouts, and consistent crimson hover and keyboard-focus states. Preview records are fictional.

---

[← Back to README](../README.md) · [Contributing](../CONTRIBUTING.md) · [MIT License](../LICENSE)

**Investment Journal:** Trackers → Investment Journal reads education summary amounts and school/university yearly fee rows from the connected sheet. Source notes flag inconsistent totals; summary and detailed university totals remain separate. Blank scholarship cells can be derived from base minus net tuition and are labelled in source notes. **Calculations from the sheet** expands the source’s written phase-by-phase arithmetic, university fees and other charges. These explanations are not added again to totals and can differ from the updated table. Family & Supporter Contributions is no longer displayed.

### Review repeated titles, rules and saved views

In **Time Audit → Review & plan your time → Uncategorised review**, choose **Group repeated titles**. Each row represents identical titles after case and outer-whitespace normalisation. Choose **Correct category**, review the keyword and impact, then **Save rule for matching events** to classify matching loaded and future titles. Existing one-event corrections retain priority. **Show individual events** returns to occurrence review.

Rule impact previews show **Rule conflicts** for shared keywords and **Titles matching multiple categories** for competing keywords in loaded history. The first matching category still wins; these warnings do not reorder rules. Use **Customize Rules** to adjust keywords or priority. After a rule save, **Undo last rule save** restores the previous rule snapshot once, provided the saved state has not changed. It uses existing workspace/account sync.

Set the event log's date preset, category, search and sort, then expand **Saved Time Audit views**, enter a name and choose **Save current audit view**. Click a saved name to restore its filters; **Remove** deletes only the saved shortcut. Relative presets roll forward; custom dates and selected months remain fixed. Recaps and review queues retain their separate scope. Up to 20 views are stored in workspace preferences, locally in guest mode and through account sync when connected. Missing categories reopen as All Categories.

Under **Weekly category targets**, minimum targets show the daily average needed; maximum targets show the average allowance over remaining calendar days including today. These are based on loaded elapsed activity, may undercount partial history, and do not schedule time. All these tools work with loaded demo events; real calendar history requires a connected account. No source calendar entries are changed.

### Josh Talks activity

Open **Time Audit → Customize Rules** and find **Josh Talks**. Its initial keywords are `joshtalks`, `josh talks`, `josh talk` and `josh-talks`. Edit the keywords or colour and choose **Save Rules** to persist them through the existing workspace/account sync. Existing categories, priority and one-event corrections are preserved. If an earlier category also matches a title, it still wins; inspect the rule impact preview before saving. The category is available with loaded demo or connected-account events. Calendar entries are unchanged.

### Named project activity

Open **Time Audit → Customize Rules → Projects**. This editable category recognises Chaptapp React Native, Flutter - Expense Tracker, Real-Time Stock Market App, Subscription-Management-App React Native, LMS SaaS App, Full Stack Systems Architecture WebApp, Sweet Bite, GO - CLI, Feasto App, Real Estate App, Zonomo Designing, Drivora, Expo ecommerce app and mfapi fetch. Specific project phrases run before general category keywords; existing categories keep their relative order and one-event corrections still take priority. Generic `project`, `GO` or `app` alone are not added as keywords.

Edit phrases or colour and choose **Save Rules** to persist through workspace sync. Existing edited Projects categories are preserved. Inspect the impact preview before saving; source calendar entries are unchanged. Works with loaded demo or connected calendar events.

### Uppercase INSTAA only

**Time Audit → Customize Rules → INSTAA** is marked **Exact title, case-sensitive**. Only `INSTAA` (ignoring outer spaces) uses this category; `Instaa`, `instaa` and longer titles keep their existing rules. Exact-title and normal-keyword rules are listed separately in shared-keyword checks. A title can still match both modes, with category priority and one-event corrections deciding the result. Choose **Save Rules** to persist through existing workspace/account sync. Calendar titles remain unchanged.

### ISAC activity

Find **ISAC** in **Time Audit → Customize Rules**. The initial `isac` keyword uses normal case-insensitive matching, so `ISAC`, `Isac` and `isac session` match. Earlier matching categories and one-event corrections retain priority. Edit its keywords/colour and choose **Save Rules** to persist through existing workspace/account sync. Existing custom ISAC definitions are preserved and source events are unchanged.

### MF360 activity

Find **MF360** in **Time Audit → Customize Rules**. Its `mf360` keyword matches case-insensitively, including `MF360 task` and `Building MF360 project`. The new category starts before broader rules; existing Study / Work keywords and all other categories are preserved. One-event corrections still win. Edit the keyword/colour and choose **Save Rules** to persist through workspace/account sync. Existing edited MF360 categories are preserved. Calendar entries remain unchanged.

### Keep customised rules in your account database

While signed into a database-enabled workspace, choose **Customize Rules → Save Rules** to save categories, keywords, colours, matching modes and the previous-rules undo snapshot in your account workspace preferences. New default categories shown locally are included when you save. Corrections, targets and saved views use the same workspace sync through their own Save actions. Merely typing into an open editor does not save a draft to the database.

Check **Category settings**: synced confirms the workspace save flow; **Saved locally — account sync pending** or **Sync conflict** means database persistence is not yet confirmed. Open **Sync Center** and retry or resolve the conflict. Guest/offline use retains device storage and cannot confirm a database save. Stale local rule changes are rejected rather than silently overwriting a newer saved version.

### Lower-transfer database sync

Use the same Save actions and **Sync Center** controls as before. Routine dashboard reads load core workspace fields; tracker history continues through the separate tracker sync. Unchanged tracker checks return no record payload, and small saves read only fields needed to validate and merge that change. Full backup/export paths retain complete data. Save acknowledgments and conflict handling are unchanged.

These optimisations reduce future transfer; they do not reset a provider quota already used. A quota failure still leaves local changes pending rather than reporting a confirmed database save. Do not clear browser storage while changes are pending. This work does not enable the previously removed quick-review/background-save feature.
