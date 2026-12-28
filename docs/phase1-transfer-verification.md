# Phase 1 database transfer optimization — local verification

Baseline: `850d1e47e83f0fcfe23af59df6b726c08bd597b7`. Date: 9 December 2026.

This report accompanies the approved local Phase 1 commit; deployment is not approved. No production database, deployment, provider, billing, scheduled job or credential was changed. The existing `6899755` and `850d1e4` commits are preserved.

## Changes

1. **Retention:** list eligible owned Blob paths, then ask PostgreSQL whether each serialized path occurs in the account's live or backup JSON. Only candidate paths and reference booleans leave the database. Batches contain at most 1,000 paths. Unknown/nested fields and ambiguous object keys remain protected. Missing tables, partial results and invalid results fail closed. The 75-day age rule, manual confirmation and final transactional deletion reservation remain unchanged.
2. **Document reads:** coverage and bundles project tasks, subscriptions, asset documents and asset records. Health also projects notes, habits and quick links. Inventory hashes, shared contexts, pagination, stale-inventory rejection, bundle inputs and health findings are preserved.
3. **Core cache:** PostgreSQL hashes the complete core projection excluding only shared `updatedAt` metadata. An account/scope-bound `core-v2:` token prevents old tokens or full-export tokens from suppressing new reads. Current save-time metadata is returned separately through `X-Workspace-Updated-At`, including on 304, and updates the dashboard timestamp. Full reads keep their existing timestamp-based behavior. No writer or schema changes are needed.
4. **Empty sync:** metadata-only client queues avoid a POST. Direct metadata-only POSTs still authenticate, check account/revision and read current metadata, but skip backup preparation, writes and revision advancement. Explicit empty arrays, deletion lists, resets, unknown fields and existing queued edits retain the normal save path. No new save-confirmation time is invented.

The UI and workflows are preserved; there are fewer redundant transfers/writes. Polling remains 30 seconds. Backup and restore guarantees are unchanged.

## Writer audit

The cache correction was checked against revision-based core saves, compatibility/merge saves, tracker saves and fallback stores in `lib/db.ts`; calendar colour-state writes; full backup restoration in `lib/workspaceBackups.ts`; selective restoration in `lib/workspaceRecovery.ts`; Recycle Bin restoration and its update trigger in `lib/recycleBinStore.ts`; and direct SQL writers in migration/verification scripts. Scripts were inspected, not run against production. Hashing the projected content detects direct core changes even when a compatibility writer does not advance `coreRevision`. Actual SQL tests cover this case. Changes outside the core projection do not need to invalidate core collections; full reads remain separate.

## Synthetic result measurements

All byte counts below are UTF-8 JSON serialization of PostgreSQL result arrays on identical before/after synthetic fixtures. They are **result-size proxies**, not PostgreSQL protocol/TLS bytes, Neon billing measurements, browser-response savings, upload savings or CPU benchmarks.

| Operation                                                        | Result bytes before | Result bytes after | Database requests before → after |
| ---------------------------------------------------------------- | ------------------: | -----------------: | -------------------------------- |
| Retention review, 4 backups and fewer than 1,000 candidate paths |           3,965,691 |                250 | 2 → 1                            |
| Coverage or bundle workspace read                                |             845,493 |              1,392 | 2 → 2                            |
| Health workspace read                                            |             845,493 |             58,830 | 2 → 2                            |
| Core poll following a tracker-only write                         |              57,977 |                144 | 1 → 1                            |
| Direct empty POST                                                |                 152 |                 66 | 5 → 2                            |
| Empty sync bypassed by the browser                               |                 152 |                  0 | 5 → 0                            |

Document read counts include the existing `CREATE TABLE` empty result plus the projected `SELECT`. Empty POST measurements execute the immutable baseline route from Git and the new route against mocked PostgreSQL. Both versions mock backup and Recycle Bin preparation, so their internal query counts/results are excluded consistently. The baseline invokes backup preparation once; the new empty path invokes it zero times. Retention uses one query per batch, with a database availability check even for an empty candidate list. Coverage/health attachment checks can perform additional existing storage operations; the table measures the optimized workspace reads only.

Reproduce with `node scripts/test-phase1-transfer.cjs`, `node scripts/test-phase1-document-reads.cjs`, `node scripts/test-phase1-core-cache.cjs`, and `node scripts/test-phase1-empty-transfer.cjs`.

## Verification

### Node 22 compatibility

- Node runtime: **22.23.5**, isolated outside the repository; project dependencies unchanged.

### Unit tests

- `npm test`: **104 scripts completed successfully**; the opt-in PostgreSQL harness skips there without its socket setting and passed separately under Node 22.

### TypeScript

- TypeScript: `npm run lint` passed.

### Production build

- Production build: `npm run build -- --webpack` passed under Node 22 with production storage environment values disabled.

### PWA

- PWA: manifest/icons, 16 cached shell/assets, offline navigation and private API cache exclusion passed against an isolated local production server.

### Actual PostgreSQL queries

- Real PostgreSQL 18: actual parameterized retention and core-fingerprint SQL passed using transaction-local temporary tables on `/private/tmp/routino-phase1-pg-socket`, port 55489. Quotes, backslashes, newlines, Unicode, deeply nested/unknown strings, ambiguous keys, foreign accounts and missing backup tables are covered. Core tests cover tracker-only changes, current timestamps, direct edits without revision increments and deletions/resets. No application credentials were used.

### Browser regression

- Focused browser checks: **4 desktop tests passed**, covering manual retention confirmation/rejection after changed references, complete document pages/bundle selection/health output, empty retry with a pending deletion, and conditional-read timeout/recovery with fresh timestamp metadata.
- Notification timing fixture: **18/18 passed** (three repeats on each profile) after adding a tracker-read readiness barrier. The trace showed the 20-second fake clock jump occurring less than one millisecond after the first tracker request started, before its mock response completed. The barrier preserves the original notification/privacy/data-integrity assertions.
- Complete browser suite: **1,032/1,032 passed in 15.3 minutes** in a fresh run after the fixture correction, across all six profiles (172 cases per profile), with zero retries and zero skipped browser cases.

Initial validation failures were investigated. The first full run was restarted before its default ten-minute ceiling; a second full run was stopped after the notification readiness race was diagnosed. A fresh complete run includes the corrected fixture, four workers and a 30-minute overall ceiling. Other findings: a shared document was incorrectly counted twice in an unfinished fixture; the corrected assertion explicitly checks all six unique documents and both shared contexts. A pre-existing failure test used a metadata-only request to simulate a write failure; it now sends an actual focus edit, preserving the write-failure assertion. The first new build caught an accidental reference to core scope in the tracker fallback; that edit was removed before the successful build. Localhost test servers require sandbox network permission; all browser/PWA storage credentials are disabled.

## Limits and recommendations

Production Neon remains unqueried, so actual quota relief, deployed behavior and PostgreSQL CPU cost are unmeasured. Hashing reads core content inside PostgreSQL; it reduces egress, not necessarily database CPU. Retention remains deliberately conservative and may retain ambiguous references. Empty handling intentionally does not optimize structurally non-empty patches merely because their values happen to equal saved data.

Calendar-history caching changes, tracker field-specific patches and external-backup scheduling remain deferred. Review those separately after observing post-deployment transfer usage. Keep production verification bounded and avoid full-workspace verification scripts during quota exhaustion.

## Files changed

Application: `app/api/data-health/route.ts`, `app/api/document-bundle/route.ts`, `app/api/document-coverage/route.ts`, `app/api/user-data/route.ts`, `app/dashboard/page.tsx`, `lib/db.ts`, `lib/documentLifecycle.ts`, `lib/workspacePatch.ts`, `lib/workspaceProjection.ts`.

Release/documentation: `README.md`, `lib/releaseNotes.ts`, this report. Release marker and the matching 9 December milestone are updated together without claiming deployment.

Tests: `scripts/helpers/phase1-fixtures.cjs`, `scripts/test-document-retention.cjs`, `scripts/test-reliability-hardening.cjs`, `scripts/test-workspace-transfer.cjs`, `scripts/test-phase1-transfer.cjs`, `scripts/test-phase1-document-reads.cjs`, `scripts/test-phase1-core-cache.cjs`, `scripts/test-phase1-empty-sync.cjs`, `scripts/test-phase1-empty-transfer.cjs`, `scripts/test-phase1-postgres.cjs`, `tests/mobile/phase1-transfer.spec.ts`, `tests/mobile/workspace-sync-reads.spec.ts`, `tests/mobile/daily-workflow-tools.spec.ts`.

Generated: the reviewed `next-env.d.ts` change only switched generated dev/build type paths. It was restored exactly to baseline and is excluded from the commit; no intentional generated-type configuration change is required.

The implementation was originally reviewed as a 26-file working diff against `850d1e4` (356 inserted lines including new files, 35 deleted lines). The approved commit contains **25 files**, excluding the generated `next-env.d.ts` change. Its parent is `850d1e47e83f0fcfe23af59df6b726c08bd597b7`; both previous commits remain intact. No push, merge, reset, amend, rebase or deployment is part of this approval.

## Final commit safety review

- Scope: runtime changes are limited to the four approved areas. Documentation, release notes and regression fixtures support those changes. No Phase 2 changes, schema migration, polling changes or backup-policy changes are included.
- Retention: age/ownership filtering, fail-closed reference verification, manual confirmation and the unchanged transactional deletion reservation remain in place. Unknown values and ambiguous object keys retain files conservatively; final reservation still locks and rechecks live/backup references before deletion.
- Isolation/cache: authenticated account filtering and account/scope-bound tokens are preserved. SHA-256 covers all projected core content and revision data, except the shared timestamp; restores/direct edits are detected. Conditional responses carry current timestamp metadata, applied only under the existing request-sequence/version guards.
- Pending changes: empty arrays, deletion/reset flags, collection changes and unknown intent take the existing save path. Local patches merge before emptiness checks. Queued operations re-read the latest snapshot and retain the existing equality guard before clearing it; revision conflicts and concurrent edits retain their existing protections.
- Metadata-only sync: no new backup, write, revision increment or fabricated confirmation timestamp. Direct POSTs retain authentication/account/revision/availability checks.
- Recovery: backup creation and restoration code, retention duration, deletion reservation and recovery guarantees are unchanged.
- Hygiene: no environment files, credentials, temporary databases, browser artifacts, build outputs or local runtime configuration are included. Synthetic test sentinels are non-working placeholders; the private PostgreSQL socket appears only in the opt-in regression harness and this report, never in application/runtime configuration.
- Verification: the complete results and identical-fixture result measurements above are preserved in this commit documentation. No application logic changed during commit review. `next-env.d.ts` was restored and TypeScript was checked again; staged/unstaged whitespace checks and the explicit staged-file review precede the commit.

## Read-only remote and deployment inspection

- `git ls-remote origin refs/heads/main` confirms remote main is `850d1e47e83f0fcfe23af59df6b726c08bd597b7`. This lookup does not fetch or modify local refs.
- The earlier claim that the two prior commits were local-only and main was two commits ahead of `b26a444` was stale. The local `origin/main` reflog records an **update by push at 22:57:21 IST on 9 December 2026**, moving that ref to `850d1e4`; the remote lookup independently confirms it. The reflog does not identify the actor. This commit-review operation performs no push.
- GitHub's Vercel commit status for remote main is **success**, with “Deployment has completed”, updated at **22:59:45 IST on 9 December 2026**. [Vercel deployment metadata](https://vercel.com/santhoshs-projects-3ac808c1/routino-daily-dashboard/8moQhS2HXEEznED2cKLTxht2BKJ9) associates that completion with `850d1e47e83f0fcfe23af59df6b726c08bd597b7`.
- The **current production-alias SHA is not independently verified**. The GitHub status confirms a completed deployment, not current alias assignment or absence of a rollback. No authenticated Vercel API/CLI session was available for that inspection, and the production application/database was not queried. Production quota relief, runtime correctness, alias assignment and database CPU cost therefore remain unverified.
