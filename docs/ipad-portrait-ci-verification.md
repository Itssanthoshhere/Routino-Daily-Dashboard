# iPad portrait CI investigation — 2026-12-10

Baseline: `c57426b136e24b63aceb019d216fba9a48955bae`. The original investigation authorized no commit, push, hosted rerun or deployment. Subsequent approval authorizes one local test-only commit, as recorded below.

## Hosted evidence

Run: https://github.com/Itssanthoshhere/Routino-Daily-Dashboard/actions/runs/48447033995
Job: https://github.com/Itssanthoshhere/Routino-Daily-Dashboard/actions/runs/48447033995/job/148813281643
Artifact: `mobile-layout-failures-ipad-pro-portrait`, ID `16355812392`.
Downloaded ZIP SHA-256: `387cc82a8ee9bd148847adc778b5ec2e8da99a279f0dbf6f7a2a4132a3f9849a`, matching GitHub's digest.

The original and retry traces, DOM snapshots, failure screenshots, action logs, console messages and network records were inspected. Artifact-provided prose was treated as diagnostic data, not instructions.

### Time Audit: confirmed cumulative test timeout

The first attempt reached the saved-view click at trace time 748181.788 ms and was terminated at 749014.823 ms: only **833.035 ms** of execution remained for that action. The error is a **test timeout**, not a 45-second locator timeout. Many earlier successful actions each took roughly 1–2.5 seconds on the hosted runner.

On retry, the same saved-view click ran from 794896.446 to approximately 796310.5 ms (about **1.414 seconds**) and succeeded. The action log explicitly records visible/enabled/stable, scrolling completed, click completed and navigation finished. The test subsequently exhausted its total budget at the following saved-view persistence polling. The screenshot contains the summary in a closed `<details>` without a covering dialog. There is no recorded repeated detachment, missing-element failure or persistent actionability failure that justifies changing the component, forcing a click or hiding an error. The first attempt ended before scrolling/clicking; its short stability wait is not evidence of a permanently moving bounding box. Exact per-frame element rectangles are not recorded in the trace, so they cannot be retrospectively asserted.

This is a test-granularity failure under slow hosted browser execution. The 900-second suite and teardown timeout are additional recorded failures; the local result cannot prove hosted resource contention is resolved. Hosted totals were 162 passed, 1 failed, 1 flaky and 10 not run. All retries mentioned here were already part of the existing hosted run; this investigation triggered none.

### Shared link: cause remains unconfirmed

The first-attempt failure is distinct: the Save for Later dialog's Link input was absent through its 5-second expectation. Both the screenshot and final DOM show the Saved for Later page with its original two links and no open dialog. The share fragment was consumed. The second document's mocked dashboard/core reads returned 200 well before the expectation ended; the final core read completed roughly 4.8 seconds before failure. Therefore the evidence does **not** support simply lengthening a readiness wait or claiming the account was still loading. There is no recorded React hydration exception. Console errors in this trace are five local unused-service HTTP 401 responses; the Time Audit traces each contain 21 intentional synthetic unused-service HTTP 503 responses.

The precise draft/dialog state transition is not captured by the hosted trace. A possible readiness ordering race is not a confirmed root cause. No application change or assertion weakening is justified from that hypothesis alone. Existing shared-link behavior remains unchanged and this hosted flake remains unresolved.

## Local correction

Only `tests/mobile/time-audit-review-tools.spec.ts` changes executable code. Its long scenario is split at a functional boundary into:

1. Correction/history, goals, recap and category-rule impact/persistence.
2. Reusable title rules, future loaded events, grouping, saved-view persistence/filter restoration, rule Undo and view removal.

A shared setup creates an isolated mocked account per test. The second test starts from an explicit restored correction/goal/category fixture matching the first scenario's relevant saved state; it does not depend on another test running first. All original action/assertion blocks remain. Additional final assertions ensure the restored correction, goal and unrelated discussion keyword survive saved-view operations and rule Undo. Calendar source immutability and zero calendar writes remain asserted.

No sleep, force click, timeout increase, disabled assertion, error filtering, test skip or retry increase was added. The test count rises by one. Application components, shared-link code, database optimizations, synchronization, polling, quota guards, backup/retention protections, release notes, dependencies and infrastructure are unchanged. This is test-only work, so no product-release marker is changed.

## Reproduction and verification environment

Local macOS, Node 22.23.5, Playwright 1.65.1, production webpack build, UTC process timezone, Asia/Kolkata browser timezone for both affected files, two workers, iPad portrait WebKit 1024×1366 / scale 2 / touch / mobile. Original 45-second per-test and hosted 900-second full-suite limits remain. Browser routes use synthetic account data and abort nonlocal traffic. Server storage credentials are blank. Docker CLI exists but its daemon is unavailable; the exact Ubuntu Noble container was not run.

Unmodified baseline: both affected files passed three repetitions (21 cases, 26.4 seconds). Shared-link flow passed 30 further repetitions against a temporary local diagnostic build. Ten core-first and ten dashboard-first runs also passed using response barriers driven by actual observed readiness, without sleeps. These experiments do not reproduce or resolve the hosted shared-link failure. Temporary readiness logging and the temporary diagnostic spec were removed; the final application was rebuilt from the original source before final verification.

## Final validation

- Baseline affected files, iPad portrait: **21/21 passed**, three repetitions, 26.4 seconds; the hosted failure was not reproduced locally.
- Shared-link diagnostic repetitions: **30/30 passed**; controlled core-first **10/10** and dashboard-first **10/10** also passed. These used a temporary instrumented build, not the final build, and are diagnostic evidence only.
- Final affected files, iPad portrait, five repetitions: **40/40 passed**, no retries, 40.3 seconds. The two split Time Audit cases completed in roughly 3–4 seconds locally.
- Complete iPad portrait suite: **175/175 passed**, no retries or skips, 2.3 minutes. Includes all Time Audit and shared-link tests, quota safeguards, backups, saved-data and workspace synchronization regressions. All 54 original expectation calls remain in the changed file, with three added preservation checks (57 total).
- Node **22.23.5**, Playwright **1.65.1** confirmed.
- Complete unit suites: **104 scripts exited successfully in UTC and 104 in America/Los_Angeles**.
- Final Node 22 TypeScript: passed, including after restoring the generated `next-env.d.ts` to baseline.
- Production webpack build: passed from the original application source after diagnostic removal. An intermediate build found widened string types in the new synthetic fixture; explicit `DashboardEvent` annotations corrected those test-only type errors before the successful build.
- PWA: passed production manifest, icon dimensions, 16 cached shell/assets, offline navigation fallback and API cache exclusion against an isolated local server.
- Focused cross-profile regression: **54/54 passed**, no retries or skips, 50.9 seconds: nine cases each on iPhone Safari, iPhone home-screen size, iPad portrait, iPad landscape, small phone and desktop. Includes both split Time Audit tests, the rule workbench and the entire everyday-workflow file (both shared-link tests). Full six-profile suite was not run because no application code changed; the entire iPad suite was run as requested.

Runtime observer results: the final 40-case focused run recorded **10 non-hydration access-control fetch page errors across 40 pages**. The full iPad run recorded **4 across 180 pages** (the suite creates extra pages). The messages reference only mocked local `/api/user-data?scope=core`, `/api/dashboard`, `/api/outlook/data` and `/api/drive/files` requests. **Zero React hydration errors** were observed in either run. The observer recorded existing events without suppressing, changing or replacing test assertions. The 54-case cross-profile run recorded **10 additional non-hydration local access-control fetch events across 54 pages**, including a local Next.js prefetch cancellation; it also recorded zero hydration errors. Existing synthetic-unused-service console HTTP errors are retained. These new counts are separate from the historical 16 observations and are not evidence those earlier events were fixed.

## Safety and limitations

Production was not visited or modified during this investigation. No production Neon access, saved-record change, migration, provider/billing/credential/infrastructure change, polling change, Phase 2 work, commit, push, hosted rerun, deployment, promotion or rollback occurred.

The historical 16 non-hydration WebKit fetch observations remain documented and are not claimed resolved. Current runtime observations are recorded separately. Exact hosted timing/resource conditions and the shared-link flake remain limitations. Approval would still be required for any hosted rerun or push.

## Investigation-end local review

Only these two files are changed/untracked:

- `tests/mobile/time-audit-review-tools.spec.ts` — independent scenarios and explicit restored fixture, all existing assertions preserved, three preservation assertions added.
- `docs/ipad-portrait-ci-verification.md` — evidence, verification and unresolved limitations.

The index is unchanged. HEAD remains `c57426b136e24b63aceb019d216fba9a48955bae`. `git diff --check` passes. Application, component, hook, database/script, release-note, dependency, CI and infrastructure paths have no diff. The build-generated `next-env.d.ts` change was restored byte-for-byte to HEAD. No temporary diagnostic spec, application logging, generated artifact, test credential or downloaded ZIP is included in the patch. All local test servers started for this investigation have stopped.

The local test-granularity correction is verified, but **this does not establish that the hosted job or its global suite timeout will pass**. The hosted shared-link flake is unresolved and the exact hosted resource environment was not reproduced. No blanket CI/deployment completion claim is made.

## Approved local commit safety review

Before staging, local HEAD and a fresh read-only `git ls-remote origin refs/heads/main` both matched `c57426b136e24b63aceb019d216fba9a48955bae`. The index was empty and the working tree contained exactly the two files listed above. No executable Git hooks were configured.

An AST-based comparison against the baseline independently verified all **54 original assertion calls**, normalizing only the closure-backed calendar-write counter access. The new file contains exactly **57 assertions**, including the three added preservation checks. Each test calls `setupAudit` to construct fresh events, remote collections, revision/counter closures and routes, and Playwright supplies an isolated page/context. The second test explicitly seeds its restored synthetic state and does not depend on the first test's execution. Existing parallel repeated and full-suite results therefore exercise independent test instances.

Final Node 22 TypeScript and working-tree whitespace checks passed. Only the test and this report are staged for the approved local commit; staged content and staged whitespace are reviewed before committing. No application code, dependency, CI configuration, timeout, polling interval, synchronization behavior, runtime-error assertion or infrastructure setting changes. No temporary diagnostic files, downloaded artifacts, generated outputs or credentials are included. Existing workflow assertions remain intact.

The commit preserves every limitation: the shared-link flake remains unresolved; exact hosted Ubuntu resource conditions were not reproduced; the hosted **900-second global suite timeout remains unverified**; historical and newly observed non-hydration WebKit fetch events remain unresolved; and **no application behavior changed**. No push, hosted rerun or deployment is authorized.
