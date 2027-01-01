# Local CI failure corrections

Baseline: `a3ec29120027ab50132f0bb96bb7ed44c01af49a`. Date: 10 December 2026.

These corrections accompany the approved local commit; pushing and deployment remain unapproved. No push, deployment, promotion, rollback, production database access or saved-record modification is part of this work.

## Missing baseline history

GitHub's core job uses the default depth-one checkout. The former `scripts/test-phase1-empty-transfer.cjs` executed `git show 850d1e4:app/api/user-data/route.ts`, assuming a parent object that CI does not have. A local `git clone --depth=1 --no-local` of the baseline reproduced the missing object and test exit 1 under Node 22.

The test now reads a **verbatim historical route fixture** and checks its pinned SHA-256 before executing it with the original synthetic data and storage mocks. The fixture is not current source or a hand-written approximation:

- Historical commit: `850d1e47e83f0fcfe23af59df6b726c08bd597b7`
- Original path: `app/api/user-data/route.ts`
- Git blob: `9ba7ad43cdddad05d500a6405c5bffa8908b37d8`
- SHA-256: `e35f85a8c6137ed5d2d5b43cdf7d94e6ef582f73336b115141b388a1be237ffe`
- Fixture: `scripts/fixtures/phase1-baseline-user-data-route.ts.fixture`

The existing comparison assertions remain and now also pin the exact serialized result byte counts. On identical inputs, both timezones still produce:

| Empty POST measurement                    | Historical route | Current route |
| ----------------------------------------- | ---------------: | ------------: |
| Serialized mocked PostgreSQL result bytes |              150 |            66 |
| Explicit database requests                |                4 |             2 |
| Backup preparation calls                  |                1 |             0 |

Browser empty-sync bypass remains zero requests/bytes. These are synthetic JSON query-result proxies, not billed protocol/TLS bytes. Both versions consistently exclude mocked backup/Recycle Bin setup queries. The current database save implementation is unchanged.

The corrected comparison passed in the same depth-one checkout while the historical commit object remained absent. A one-byte fixture modification failed the hash assertion before measurement. Full unit suites also passed in that shallow checkout. CI checkout depth and workflow configuration need no changes; broader history would add an unnecessary dependency instead of making the measurement self-contained.

## Hydration mismatch

### Reproduction and exact content

With **Node 22, `CI=true`, `TZ=UTC` on the server, and `Asia/Kolkata` in the browser**, both original tests failed on desktop and small-phone against both development and production builds (4 failures per build mode). The original runtime-error assertions were left unchanged.

Development diagnostics identified `Home` in `app/dashboard/page.tsx`, the Overview weekday heading (baseline lines 2696–2697):

```text
+ Thursday   (browser)
- Wednesday  (server)
```

The adjacent long date and week labels also depended directly on independent `new Date()` calls. A UTC server was still on 9 December while the Kolkata browser was on 10 December. The production equivalent reported React #418.

New opposite-timezone and month/year-boundary traces exposed another instance in `Home`'s tracker summary: **November 2026 versus December 2026**, and a different budget-source label when the client entered 2027. These came from a separate unsnapshotted current-month/year calculation, not saved-record changes.

### Correction

The server layout serializes one initial calendar day through `CalendarDayProvider`. `useLocalDay` initializes local noon on that exact day in both environments. Its existing effect then reads the actual browser clock and retains the existing local-midnight, focus and visibility refreshes. The page remains statically prerendered; there is no SSR disablement, `suppressHydrationWarning`, exception filtering or error-assertion removal.

Overview weekday/long-date, week range/day columns, habit mini-calendar, tracker-summary dates and the initial monthly review use that day. After hydration they use the browser's local calendar. After hydration, monthly totals still use the current instant when records change, rather than the date hook’s mount-time snapshot. The monthly selection remains fixed after the user chooses a month, including after focus refresh. No date changes are written to records. No network polling interval is changed.

## Validation

### Development diagnostics

- Original two tests: **4/4 passed** on desktop and small-phone after the correction.
- Added year/month-boundary tests: **2/2 passed** in development on desktop after correcting the tracker-summary date source.
- Diagnostic logs and browser traces remain under `/private/tmp/routino-ci-*`; they are temporary local evidence, not repository/runtime assets.

### Unit suites and checkout assumptions

- Node **22.23.5**.
- Depth-one checkout, historical baseline object absent: **104 test scripts completed successfully in UTC** and **104 in America/Los_Angeles**. The opt-in disposable PostgreSQL harness skips without its socket setting, as before.
- Original Phase 1 byte/request comparisons and all assertion guards are preserved. No real database credentials or requests are used.

### TypeScript and production build

- `npm run lint`: passed under Node 22.
- `TZ=UTC npm run build -- --webpack`: passed under Node 22 with production storage environment values disabled.
- `/dashboard` remains statically prerendered.

### PWA

- Manifest, PNG dimensions, 16 cached shell/assets, offline navigation fallback and exclusion of private APIs from caching: passed against the isolated local production build.

### Browser regression

- Original CI tests plus new calendar boundary tests: **24/24 passed** against the UTC production build, across all six profiles, with no retries and traces enabled.
- The new regression retains every page error and every console error. It verifies server HTML still includes the dashboard, browser-local weekday/date/week columns, month selection after focus, newly completed records arriving after mount, and zero workspace/tracker writes. It uses valid synthetic API responses; external font CSS is served as CSS rather than malformed JSON.
- Complete suite: **1,044/1,044 passed in 16.4 minutes**, 174 tests on each of the six profiles, with **zero retries and zero skipped browser tests**. The production server ran in UTC under Node 22 with `CI=true`; a 30-minute overall ceiling accommodated all six profiles in one run.
- A temporary observer added page-error and console-error listeners to browser contexts during the complete run. It preserved original methods/events/assertions and recorded errors without suppressing them. Its one-test proof passed and confirmed page observation. The final run observed **1,074 pages with zero React hydration errors**. Its raw log retains 4,217 console-error records from the mocked-network suite and **16 non-hydration page-error events**: all sixteen are WebKit fetch access-control messages for local mocked endpoints (`calendar/history`, `tracker-workspace`, `sync-health`, `trackers/sync`, `user-data`, `drive/files`). They are not claimed as resolved or suppressed; the targeted original tests and boundary tests passed their unchanged/strict error assertions. The observer and raw log are outside the repository.

Preliminary complete-browser runs were stopped before completion to include the final monthly-review current-instant preservation and release-timeline chronology corrections. No hydration errors had been observed at their inspected checkpoints. The boundary regression also checks a completion received after mount without a focus refresh. The authoritative complete run uses a frozen source snapshot and includes these final corrections.

The first unit pass caught the new long release milestone missing its short reading guide; a matching guide was added without weakening the release tests. Early new boundary fixtures also had an invalid font MIME type and an incomplete sync-health response; those mocks were corrected rather than ignoring their errors.

## Behavior preservation and scope

The Phase 1 database/cache/document/retention/quota implementation files are unchanged from `a3ec291`. Existing Time Audit rule preview/save/Undo, pending queue export/retry, backup/recovery and cross-device workflows remain covered by their original tests. Changes are limited to a deterministic historical test fixture, consistent calendar rendering, regression tests and required release/documentation updates. No dependencies, infrastructure, schema, provider, billing, credentials or CI workflow configuration changed. Phase 2 remains deferred.

## Exact modified files

- `app/layout.tsx`
- `app/dashboard/page.tsx`
- `components/CalendarDayProvider.tsx`
- `components/HabitTracker.tsx`
- `components/MonthlyReview.tsx`
- `hooks/useLocalDay.ts`
- `scripts/test-phase1-empty-transfer.cjs`
- `scripts/fixtures/phase1-baseline-user-data-route.ts.fixture`
- `scripts/fixtures/phase1-baseline.md`
- `tests/mobile/calendar-hydration.spec.ts`
- `lib/releaseNotes.ts`
- `lib/releaseDetails.ts`
- `README.md`
- `docs/ci-hydration-verification.md`

The build-generated `next-env.d.ts` path change was restored byte-for-byte to `a3ec291` before the final TypeScript check. No generated browser/build artifacts or temporary diagnostic tools belong in the patch.

## Remaining limitations

Validation ran locally on macOS with Node 22 and CI-equivalent UTC/shallow-history conditions, not inside GitHub's Ubuntu runner. The shallow reproduction reused the workspace installation through a `node_modules` symlink; it did not run a fresh Ubuntu `npm ci`. Package and lockfiles are unchanged. Hosted CI has not been rerun; only a local commit is approved and no push is authorized. Production Neon remains untouched; quota-dependent production workflows are not tested here. The 16 non-hydration WebKit fetch events above remain recorded diagnostic observations from synthetic network tests; no broader fetch/workflow changes were made.

At completion of local verification, HEAD was `a3ec29120027ab50132f0bb96bb7ed44c01af49a`, all **14 changed/new files were unstaged**, and the index was unchanged. A hash snapshot confirmed all 13 code/test/release files were unchanged from before the final build through completion of the full browser run; only this report was finalized afterward. `git diff --check` passes. The Phase 1 database, cache, retention, deletion, quota and tracker-sync implementation files have no diff from the baseline. No push or deployment is part of this approval.

## Local commit safety review

The approved commit has parent `a3ec29120027ab50132f0bb96bb7ed44c01af49a`. A read-only `git ls-remote origin refs/heads/main` confirmed remote main was still that baseline before staging. The working diff matched the exact 14-file list above; all 13 tested code/test/release hashes matched the frozen snapshot. The report alone was updated to record this approval and review.

The historical fixture's SHA-256, original Git blob identity and byte-for-byte equality were independently rechecked. `next-env.d.ts` still matches the baseline and is excluded. No environment files, credentials, temporary observers, diagnostic logs, generated outputs, dependency changes or infrastructure files are included. The protected Phase 1 database/cache/retention/deletion/quota/backup/recovery and tracker-sync files are unchanged. There are no active Git hooks that could perform an external action during the commit.

The staged file/content review, staged and working `git diff --check`, and final Node 22 TypeScript verification precede the local commit. The verification evidence and all limitations above remain part of the commit documentation. No existing commits are rewritten, and no push, production request, saved-record change, deployment or Phase 2 work is authorized here.
