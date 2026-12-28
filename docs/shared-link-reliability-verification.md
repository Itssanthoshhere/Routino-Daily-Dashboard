# Focused shared-link reliability — local verification, 2026-12-10

Baseline: `eefdfd28a842c0346d2a7311819f5ea768928d79`. This work is local and uncommitted. No push, hosted rerun, deployment, promotion or rollback is authorized.

## Scope and hosted evidence limits

The existing successful hosted run 48497848549 had two shared-link first-attempt failures (both iPad WebKit profiles) and one reviewed-link DOM-detachment failure (landscape). Every configured retry passed. The shared-link locator found no accessible Link field in the named dialog within five seconds. That does not by itself establish whether the dialog was closed, unmounted or superseded.

That run retained **zero artifacts** because the workflow uploads screenshots/traces only when a job fails. The first-attempt files named in its logs are not downloadable artifacts. An older retained trace from identical relevant application source shows the share fragment disappearing before an accessible dialog opened, completed mocked account reads and no core workspace POST during the failure. Successful retries assert cancellation immutability and exactly one explicitly confirmed saved record. None of this establishes the exact event ordering in the two latest hosted failures.

## Deterministic reproduction before application changes

A fresh Node 22 production webpack build used the unmodified baseline application. New tests use local synthetic accounts, response barriers and native browser events. Routes abort nonlocal requests; production storage credentials are blank. There are no sleeps, forced clicks, timeout increases or error suppression.

The initial test-harness run used an incorrect exact notes-label selector and failed for that reason. It is **not application reproduction evidence**. The selector was corrected to the existing unique notes placeholder before the following baseline measurements.

The seven initial lifecycle cases ran on both iPad profiles with zero retries: **8 passed and 6 failed**. The three failing cases were then repeated twice per profile: **all 12 failed again**. Application/component/hook/library paths had no diff from the baseline throughout these runs.

| Case                                              | Baseline evidence                                                                                                 | Confirmed cause                                                                                                                                            |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Successive shares                                 | Both profiles retained the first URL when the second URL was expected; failed on all three executions per profile | The receiver changed `initial` props, but `SavedLinkForm` reads them only when mounted. The dialog key distinguished accounts, not share intents.          |
| Earlier dialog close during a newer pending share | Both profiles produced an empty Link field instead of the second URL; failed on all three executions per profile  | An earlier dialog's close callback cleared the parent draft without checking which intent it belonged to. The pending flag could then reopen a blank form. |
| Reload during account-loading handoff             | Both profiles had no accessible dialog after reload; failed on all three executions per profile                   | The fragment was removed before dialog initialization, leaving only component-memory draft state, which reload destroyed.                                  |

The controlled earlier-close case delivers a new popstate share and a real close of the previous native dialog in one event turn, before React commits the replacement. This deliberately tests stale lifecycle delivery; it is not a forced click or a suppressed error.

Ordinary early arrival, an observed account-driven presentation remount, same-document navigation during loading and mismatched-account gating **passed on the baseline**. Account remounting alone therefore did not reproduce the hosted flake. The deterministic failures demonstrate real lifecycle defects; they do **not** prove that the latest hosted flakes followed the same schedule.

Baseline logs/traces are retained outside the repository under `/private/tmp/routino-share-baseline-valid*` and `/private/tmp/routino-share-baseline-repeat*`.

## Changes

### Reviewed-link test readiness

`tests/mobile/daily-workflow-tools.spec.ts` now waits for the actual Quick Links widget to be visible and its Search Quick Links textbox to be enabled after reload. That enabled state is already driven by hydration and account/workspace readiness in the application. All original zero-count, saved-data, review/reopen and scrolling assertions/actions remain unchanged; two positive readiness assertions were added. An AST comparison against HEAD verifies all 35 original assertion calls remain, with 37 total after the two additions.

### Shared-link handoff

`app/dashboard/page.tsx` gives every received share a distinct intent identity. It retains the fragment until the intended account-matched native dialog has mounted and called `showModal()`, then acknowledges only a still-connected, open instance. Pending intent data survives account-initialization remounts. Fragment cleanup compares the exact fragment, so acknowledging an earlier intent cannot strip a newer one.

Each incoming intent mounts its own form, so successive shares initialize the intended URL/title/notes. Parent callbacks verify both current account and intent before clearing or saving. Once delivered, a share is bound to that account; a verified-account change cannot carry the initialized draft into another account. Pending remains pending until initialization is acknowledged. Cancel/confirmation finish only the matching intent and perform matching fragment cleanup.

`components/SavedLinkDialog.tsx` reports initialization after native `showModal()`. Close events from disconnected instances are ignored, while the existing open-element guard remains. Normal cancel and explicit submit behavior stays intact.

An initialized draft stays mounted through ordinary background reads; the readiness gate applies to the incoming handoff rather than hiding an already initialized form during refresh. User edits remain intact. No database/read/write implementation, polling interval, synchronization semantics, quota behavior, retention or backup logic changes. No draft is persisted in a new browser storage mechanism.

### Regression coverage and product documentation

`tests/mobile/shared-link-lifecycle.spec.ts` contains ten isolated synthetic cases: early arrival with cancel/confirm-once; actual account-driven subtree remount; successive shares; earlier close before replacement commit; reload during loading; same-document navigation during loading; mismatched account; a removed earlier dialog's close event; background checks preserving edits; and verified-account transition after initialization.

README and release marker/highlights/timeline/reading guide describe the resulting behavior without claiming deployment. Historical milestones remain present. Release `2026.12.10.2` describes only this local candidate until deployment is separately approved.

## Additional local full-run finding

The first full iPad portrait run of the initial correction finished with **183 passed and 2 failed**, zero retries: the pending share did not open in the remount case or at initial arrival in the account-transition case. Its traces showed the share fragment **still present**, no initialized dialog, and successful mocked core/dashboard reads. These failures are recorded under `/private/tmp/routino-share-initial-full-ipad-pro-portrait*`; the full sequence stopped at that profile for investigation.

The account-readiness ref could change while React batched readiness flags back to their prior values. An effect depending only on those unchanged values could miss the accepted read and leave a pending share unopened. Accepted account reads now increment a share-UI readiness notification, and the opening/acknowledgment effects depend on it. This changes no request, query, polling interval, synchronization decision or stored data; it makes the existing share gate react to accepted reads even when its other state values batch unchanged. Final validation below uses this correction. This finding is not a claim about the unobserved exact hosted schedule.

## Validation

- Initial correction's repeated targeted iPad tests: **132 passed, zero retries/skips**, three repetitions of the lifecycle, everyday-workflow and daily-workflow files, 1.3 minutes. The additional full-run finding below was discovered afterward and is not hidden by this earlier success.
- Final readiness-corrected lifecycle stress run: **200 passed, zero retries/skips**, ten repetitions of all ten lifecycle cases on both iPad profiles, 2.0 minutes. Runtime capture recorded zero page errors in these 200 pages.
- Final source, originally flaky shared-link and reviewed-link cases: **20 passed, zero retries/skips**, five repetitions per test per iPad profile, 29.2 seconds.
- Node **22.23.5**, Playwright **1.65.1**, production webpack build, UTC host timezone and configured browser timezones.
- Final production build: passed.
- Final TypeScript: passed, including after restoring generated `next-env.d.ts` to the baseline.
- PWA: passed manifest, icon dimensions, 16 cached shell/assets, offline navigation fallback and API cache exclusion against isolated localhost storage-disabled server.
- Both complete timezone unit suites: **104 scripts passed in UTC and 104 in America/Los_Angeles**, with process exit code zero for each final run. The first runs failed the existing long-release-note reading-guide assertion; the required guide was added, that assertion was preserved and both complete suites reran successfully. An earlier test-only NodeList TypeScript target error was corrected using `Array.from`, without changing test behavior.
- Complete six-profile browser regression: **1,110/1,110 passed on their first attempts**, **185 per profile**, zero retries, failures, flaky classifications, skips or unexecuted cases. Each profile process exited zero. Includes all existing workflows, shared-link confirmation/cancellation, Quick Links, account isolation, hydration, quota, pending-save and backup/retention regressions.

| Profile                 | Passed | Wall time including local runner/server setup | Recorded page errors |
| ----------------------- | -----: | --------------------------------------------: | -------------------: |
| iPad portrait           |    185 |                                        156.5s |                    4 |
| iPad landscape          |    185 |                                        171.5s |                    3 |
| iPhone Safari           |    185 |                                        163.9s |                    3 |
| iPhone home-screen size |    185 |                                        153.5s |                    5 |
| Small phone             |    185 |                                        104.7s |                    0 |
| Desktop                 |    185 |                                        117.2s |                    0 |

The final complete run observed **1,140 pages** and **zero React hydration errors**. All **15** recorded page-error events were non-hydration WebKit access-control fetch messages against localhost: four each for `/api/user-data?scope=core`, `/api/dashboard` and `/api/outlook/data`, two for `/api/drive/files`, and one local RSC prefetch. These remain **unresolved diagnostic observations**, not silently filtered or declared harmless. No other page-error categories were recorded. The final 200-case lifecycle stress run recorded zero page errors; the 20 originally flaky-case repetitions recorded four local `/api/drive/files` access-control events. Earlier candidate runs recorded one such event during the 132-case targeted run and three during the initial full iPad failure run; those results are retained separately. Historical 16 and previously documented later WebKit observations are not claimed resolved.

Each full profile runs separately with the existing 45-second per-test and 600-second default suite limit, two workers and zero retries. No timeout configuration changes or larger timeout overrides are used. The seven tested code/test/documentation source hashes were frozen before the full run.

## Remaining uncertainty and safety

The precise cause of the previously observed hosted flakes remains unproven. This local correction addresses the demonstrated lifecycle failures; it is not a claim that the hosted run has been reproduced or that a future hosted job will be flake-free. Exact Ubuntu Noble/WebKit runner resource conditions are not reproduced on local macOS. No hosted CI rerun occurs in this work.

Historical 16 non-hydration WebKit fetch observations and previously documented newer observations remain unresolved. Current runtime capture preserves additional non-hydration events separately; no assertion filtering or suppression is used. Synthetic unused-service HTTP errors remain observable.

There is no production Neon access or production record change, no database-dependent production test, migration, Phase 2 work, polling/schema/provider/billing/credential/infrastructure modification, unrelated refactor, commit, push, deployment, promotion or rollback. Production database-dependent verification and real Neon transfer measurements remain pending quota availability.

## Final local safety review

HEAD remains `eefdfd28a842c0346d2a7311819f5ea768928d79`. The index is unchanged; all work remains unstaged. The seven executable/test/release/README file hashes match the frozen snapshot from immediately before the final full browser run; this report alone was finalized afterward. The generated `next-env.d.ts` change was restored byte-for-byte to HEAD. `git diff --check` passes. No temporary diagnostic script, trace, screenshot, downloaded artifact, build output, environment file or credential is included in the patch.

Exactly these eight files comprise the candidate:

- `app/dashboard/page.tsx`
- `components/SavedLinkDialog.tsx`
- `tests/mobile/daily-workflow-tools.spec.ts`
- `tests/mobile/shared-link-lifecycle.spec.ts`
- `lib/releaseNotes.ts`
- `lib/releaseDetails.ts`
- `README.md`
- `docs/shared-link-reliability-verification.md`

API, database, synchronization/polling implementation, quota/backup/retention libraries, dependencies, CI configuration and timeout settings have no diff. The only accepted-read callback additions notify the share UI; they do not change requests or synchronization decisions. Existing reviewed-link assertions are preserved verbatim by AST comparison (35 original plus two new readiness checks). No runtime-error checks are removed or weakened. All task-started local servers have stopped after final validation.

No commit, push, hosted rerun or production action was performed. The candidate is ready for review, **not deployed**. A new hosted Ubuntu run, its 900-second per-profile budget with 185 tests, the exact earlier hosted flake schedule and real installed-device share-sheet delivery remain unverified. Local deterministic success does not establish that every hosted flake is resolved.
