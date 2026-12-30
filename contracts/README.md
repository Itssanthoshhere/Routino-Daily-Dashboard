# Versioned Routino contracts

`routino-data.v1.schema.json` describes the current stable JSON boundaries for
workspace sync, backup and restore, shared-link handoffs, account-scoped
requests, and pending local saves. The JSON Schema uses draft 7 and is checked
by `scripts/test-routino-contracts.cjs` with synthetic data and mocked server
dependencies.

When a compatible change adds an optional field, update this schema and its
contract test in the same change. A change that removes or changes the meaning
of a required field needs a new versioned schema and an explicit compatibility
plan. Do not treat internal database rows or arbitrary workspace record fields
as public contract fields.

The contract tests verify representative snapshots, unchanged checks, deltas
and ordered deletion behavior. They also check backup encryption and export
shapes, restore account guards, shared-link redirect fragments and offline
pending-save exports. Test fixtures are synthetic and do not connect to
production services.
