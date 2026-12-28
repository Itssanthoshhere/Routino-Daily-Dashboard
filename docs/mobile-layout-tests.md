# Automated responsive layout checks

The `Checks` GitHub Actions workflow runs `npm run test:mobile` against the production build on pull requests and pushes to `main`.

## Coverage

| Configuration              | Engine   | Viewport                                                          |
| -------------------------- | -------- | ----------------------------------------------------------------- |
| iPhone 15 browser          | WebKit   | Playwright's iPhone 15 browser viewport (393×659 at introduction) |
| iPhone 15 home-screen size | WebKit   | 393×852                                                           |
| iPad Pro portrait          | WebKit   | 1024×1366                                                         |
| iPad Pro landscape         | WebKit   | 1366×1024                                                         |
| Small phone                | Chromium | 320×568                                                           |
| Desktop regression         | Chromium | 1440×900                                                          |

Each configuration checks Overview, Calendar, Time Audit, Trackers, Inbox, Tasks, Notes, and Recycle Bin for page-level horizontal overflow. It also checks navigation and Task editor, Habit editor, Focus timer, Quick capture, and Customize Rules dialogs. Dialog bounds and close controls must fit the viewport, and the last enabled control must be reachable by scrolling. Quick capture is additionally checked at a shortened 420px viewport height.

The initial WebKit run caught inherited page spacing shifting the rules overlay below the viewport. Both fixed overlays in Time Audit now suppress that inherited margin; the rules regression keeps this case covered. The rules editor also exposes a named dialog for assistive technology and semantic testing.

`tests/mobile/privacy.spec.ts` additionally checks privacy activation from the toolbar, explicit reveal, Escape protection, hidden/inert workspace controls, shortcut activation while editing, unchanged drafts, and shortened-viewport access to Reveal. It verifies the preserved field can be clicked/tapped to continue editing. Automatic text-cursor restoration is best effort and is not guaranteed; tap/click the field after Reveal if needed. The toolbar test also caught the compact tools panel appearing underneath the sync indicator; its stacking order now keeps its controls clickable. Tests use synthetic unsaved text and the same anonymous, write-blocked network setup.

The suite uses isolated, anonymous browser contexts, a dedicated local server at `127.0.0.1:3198`, synthetic authentication secrets, and a fresh empty browser state. It blocks external requests and browser requests that could write records. It never signs in or saves a real workspace. The server refuses to reuse an already running instance. No production URL override is supported.

`tests/mobile/subscription-budget.spec.ts` renders the real budget component with synthetic plans, per-currency limits and production CSS. It checks remaining, over-limit, near-limit and zero-limit states across the same devices, verifies no horizontal overflow, and confirms rendering does not change its input records or call Save. Every request is blocked in this fixture; it does not exercise account persistence.

## Run locally

```sh
npm ci
npx playwright install chromium webkit
npm run build -- --webpack
npm run test:mobile
```

On Linux, use `npx playwright install --with-deps chromium webkit` to install required browser libraries. To run only one configuration:

```sh
npm run test:mobile -- --project=iphone-15-safari
```

Tests are in `tests/mobile/layout.spec.ts`; configuration is in `playwright.config.ts`. Keep selectors semantic and use synthetic records. Add new important dialogs to the regression suite when implementing them.

## Investigate failures

Open the **Checks** workflow run and download `mobile-layout-failures`. The artifact retains the HTML report, failed screenshots, and traces for seven days. Locally, use `npx playwright show-report`; generated reports and test results are ignored by Git. Tests retry once in CI, and a persistent failure fails the existing Checks job.

Inspect whether the failure is a genuine clipped control/overflow or a changed accessible label/readiness condition. Do not relax viewport assertions just to hide a regression. Long forms can scroll; the suite checks that their controls remain reachable rather than requiring every field to be visible simultaneously.

## Limits

WebKit emulation is not a physical iPhone/iPad or the exact installed Safari release. Home-screen size checks do not emulate the complete iOS PWA lifecycle. A shorter viewport is not an actual software keyboard. Safe-area insets, keyboard focus/zoom, text scaling, orientation transitions, offline resume, and signed-in/populated account states still need separate checks. These are geometric regression tests, not screenshot pixel-baseline comparisons or a full accessibility audit. They do not cover every tracker subview or dialog.

`tests/mobile/subscription-rate-review.spec.ts` seeds only a fresh anonymous guest cache with synthetic subscriptions. It checks the real preview dialog, mobile bounds, cancel without changes, explicit confirmation, preserved payments/unrelated records, and browser-local reload persistence. Write requests and external requests are blocked; these tests do not sign in or verify cloud persistence. Pure regressions cover stale/tampered reviews and rate-history preservation.

`tests/mobile/subscription-renewal-decision.spec.ts` checks renewal choices in disposable guest storage across phone, iPad and desktop layouts, preserving historical payments and unrelated plans, reload persistence and explicit storage-failure feedback. It blocks external and write requests and does not verify cloud sync or provider cancellation.

`tests/mobile/renewal-payment-evidence.spec.ts` uses synthetic guest records and a fully intercepted spreadsheet response. It checks journal-link previews, Cancel, explicit confirmation, preserved payment counts/data, reload persistence, storage-failure feedback and the Gmail-review shortcut across all six layouts. External and write requests remain blocked; these tests do not access Gmail or verify real account sync.

`tests/mobile/backup-freshness.spec.ts` checks actual JSON downloads, Sync Center/Preferences marker parity, changed-data detection, reminder persistence and storage-failure feedback in isolated guest browsers across all six layouts. External and write requests are blocked. Download events verify browser initiation, not that a user kept a file on disk.

The compact workspace-tools regression checks that all five header actions keep 44px touch targets, fit their labels and do not overlap at phone and tablet widths. Desktop controls keep their existing layout.

`tests/mobile/note-search.spec.ts` uses synthetic notes and a fully intercepted workspace response, including an AES-GCM envelope without the optional encryption flag, to check deep text/checklist excerpts, highlights, unchanged saved notes, and unlock/search/re-lock privacy across phone, tablet and desktop layouts. Requests to external services and all write requests are blocked.

The note-search suite also verifies selected global-search preview/type colors, contained long results, and exclusion of legacy encrypted-note titles and ciphertext from the command palette.

`tests/mobile/daily-review.spec.ts` fixes the browser date/timezone and uses synthetic tasks, timer sessions, a UTC event and subscription cache with a fully intercepted workspace response. It verifies summary content, record preservation, layout bounds and links to existing sections across six layouts. External and write requests are blocked. Pure tests cover local-day boundaries, overnight events, deduplication and renewal decisions.

`tests/mobile/quick-capture-layout.spec.ts` uses a synthetic workspace and intercepted GET/POST responses to verify layout approval, reload restoration, preserved tasks/notes, hidden-draft access, explicit Focus launch, storage errors, stale editors and guest-only restoration. Other write requests and external requests are blocked. This tests the sync integration with a mock backend, not real cross-device database delivery.

Task-linked focus coverage uses isolated synthetic account records and a virtual clock. It checks one-time session saves, task completion, local-day card totals, separately started continuation/break timers, excluded break minutes, and storage-failure recovery. Account writes are mocked; this does not verify real cross-device delivery.

Weekly review coverage uses synthetic tasks, timer sessions, habits and subscriptions, a fixed local timezone, intercepted reads and blocked writes. It checks pause-aware calculations, local week rollover, read-only source preservation, responsive layout and navigation to existing tools. These tests do not confirm real account sync or provider billing.

Section-search checks use synthetic tasks and subscriptions with writes blocked. They cover project/hashtag context, literal payment-note matches, status-filter counts, Clear controls, viewport fit and unchanged records. Existing Notes search checks continue covering locked-note exclusions and safe text highlighting.

Repeat preview tests edit synthetic drafts with all writes blocked. They verify weekday skips, month-end anchors, bounded end dates, single-occurrence guidance, paused/invalid states, responsive wrapping and unchanged saved tasks after Cancel. Unit checks compare simulated dates with actual recurrence generation without creating workspace records.
