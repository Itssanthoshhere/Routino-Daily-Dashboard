# Sync benchmarks

Run `npm run benchmark:sync` after `npm ci`. The command uses synthetic data,
mocked database calls and the production delta, calendar-history and backup
encryption functions. It never connects to Neon or a provider. Assertions
ensure each scenario returns the intended snapshot, unchanged result or patch.

The report covers:

- Initial core workspace snapshot, including the checkpoint returned with it.
- Unchanged core polling request, response and mocked database result.
- One-record edit, including the client checkpoint upload and server response.
- Unchanged and one-event-changed calendar history against a full synthetic
  history snapshot.
- Plain JSON and encrypted, compressed external backup size.
- Aggregate unchanged core polling for one, two, four and eight active
  devices, using two checks per minute for each device.
- P50 and P95 execution time for the actual workspace-delta route with mocked
  authentication and an immediate mocked database.
- Existing empty-save and tracker-only core-transfer regression measurements.

## Read the numbers carefully

All generated records and histories are synthetic. Request and response sizes
are UTF-8 JSON serialization sizes. Database result sizes serialize mocked SQL
rows. These are useful for comparing the same scenario in this harness. They
are not PostgreSQL protocol traffic, HTTP compression, TLS bytes, Neon billed
transfer or production usage. Snapshot comparisons use equivalent synthetic
records and do not account for every header or transport detail.

The multiple-device estimate assumes every active device independently makes
an unchanged core check every 30 seconds. It excludes tracker checks, device
activity reports, same-device browser tab coordination, retries and idle or
background behavior. Use it to see how request counts scale under that stated
assumption, not as a forecast of an account's bill.

Latency values include local request parsing, auth stubs, serialization and
JavaScript route work. Database and network time are absent, so they do not
represent real sync responsiveness. The external backup size is based on one
highly compressible synthetic workspace, excludes attachments and can differ
greatly from user data.

The benchmark reuses the historical empty-transfer fixture comparison in
`scripts/test-phase1-empty-transfer.cjs` and tracker-only core measurement in
`scripts/test-phase1-core-cache.cjs`. Run the individual transfer and recovery
tests for additional cases. Never query production Neon to populate this
report. Check provider usage separately when production measurements are
available.
