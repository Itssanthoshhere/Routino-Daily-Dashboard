# Regression evidence

For bug fixes, capture a minimal synthetic reproduction and record the expected
behavior. When practical, run the same test against the affected revision and
the fix. Record the revision, exact command, observed failure and passing result
in the pull request. Keep the regression test with the fix.

If a historical revision cannot be run safely or the failure is intermittent,
state what was observed and what remains uncertain. Do not claim a reproduced
failure from a passing test alone. Record first-attempt failures, retries,
skips and tests that did not run. Avoid production accounts, credentials and
real workspace data in evidence.

## Data and synchronization changes

For sync, database or backup changes, use the same synthetic fixture and
measurement method before and after. State the request count and transfer
measurement, and clarify whether byte counts represent mocked result data,
HTTP payloads or provider-billed transfer. Do not present synthetic values as
production Neon measurements.

Cover the relevant data-integrity cases, including account switches, pending
edits, deletions, stale responses, offline recovery, backups and restore. State
which cases were tested and whether pending local changes are preserved. Avoid
running broad reads or mutation tests against production to collect evidence.

## Choose checks by impact

- Sync and account changes need tests for account switches, pending edits,
  deletions and stale responses. Run `node scripts/test-workspace-delta.cjs`
  and `node scripts/test-sync-recovery.cjs` when relevant.
- Backup and retention changes need failed-read and recovery coverage.
  Run the corresponding backup and document-retention tests.
- UI changes should include an affected browser profile and a screenshot
  when appearance matters. Record retries and first-attempt failures.
- Run `npm run verify` for the shared local lint, type, formatting, two-timezone
  unit, dependency audit, production-build and PWA checks. Run
  `npm run test:mobile` separately for the six browser profiles. The hosted
  Gitleaks history scan still runs in GitHub Actions.

Report checks not run and why. Synthetic transfer measurements and their
limitations are described in [sync benchmarks](sync-benchmarks.md).
