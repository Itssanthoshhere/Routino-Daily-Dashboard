# Regression evidence

For a bug fix, capture a minimal synthetic reproduction and record the expected
behavior. When practical, run the same test against the affected revision and
the fix. Record the revision, command, observed failure and passing result in
the PR. Keep the regression test with the fix.

If a historical revision cannot be run safely or the failure is intermittent,
state what was observed and what remains uncertain. Do not claim a reproduced
failure from a passing test alone. Avoid production accounts, credentials and
real workspace data in evidence.

## Choose checks by impact

- Sync and account changes need tests for account switches, pending edits,
  deletions and stale responses. Run `node scripts/test-workspace-delta.cjs`
  and `node scripts/test-sync-recovery.cjs` when relevant.
- Backup and retention changes need failed-read and recovery coverage.
  Run the corresponding backup and document-retention tests.
- UI changes should include an affected browser profile and a screenshot
  when appearance matters. Record retries and first-attempt failures.
- Run `npm run verify:core` for the shared core checks. Production builds,
  PWA checks and browser profiles remain separate CI jobs.

Report checks not run and why. Synthetic transfer measurements and their
limitations are described in [sync benchmarks](sync-benchmarks.md).
