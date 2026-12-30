# Sync benchmarks

Run `npm run benchmark:sync` after `npm ci`. The command runs the existing
empty-save and core-cache regression harnesses against synthetic workspaces
and prints JSON. No database credentials or network access are required.
A failed assertion fails the command.

The report labels result bytes as UTF-8 JSON serialization of mocked database
result arrays. These values do not measure PostgreSQL protocol traffic, Neon
billing, browser transfer or production latency. Elapsed time covers the entire
test process and is useful for debugging the harness only.

The empty-save baseline is the hash-pinned historical route in
`scripts/fixtures/phase1-baseline-user-data-route.ts.fixture`. The comparison
also checks the current route and the client bypass. Mocked backup and recycle
initialization are excluded from both query counts. The core-cache scenario
checks a tracker-only change against a core projection. Other transfer
regressions remain in the individual `scripts/test-*-transfer.cjs` tests.

For actual usage, inspect provider billing and application metrics separately.
Never run a production database read just to populate this report.
