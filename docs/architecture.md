# Routino architecture

## Main boundaries

| Area         | Location                                                                      | Responsibility                                                    |
| ------------ | ----------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Application  | `app/dashboard/`, `components/`                                               | Workspace UI, local edits and explicit user actions               |
| API          | `app/api/`                                                                    | Session checks, account-scoped requests and provider integrations |
| Persistence  | `lib/db.ts`, `lib/workspaceBackups.ts`                                        | Workspace storage, revision checks and recovery snapshots         |
| Sync         | `lib/adaptiveSync.ts`, `lib/workspaceDelta.ts`, `lib/workspaceDeltaClient.ts` | Poll coordination, checkpoints and applying ordered changes       |
| Recovery     | `lib/workspaceRecovery.ts`, `lib/documentLifecycle.ts`                        | Selective recovery and conservative document retention            |
| Integrations | `lib/google.ts`, `lib/outlook.ts`, `lib/financeSource.ts`                     | Provider-specific access and projections                          |

## Data flow

1. The browser renders the account's local workspace and retains pending edits
   in account-scoped storage.
2. Authenticated API routes check the expected account before reading or
   writing. Core and tracker synchronization use separate projections.
3. PostgreSQL-backed delta sync checks a version and transfers changed
   records where stable unique IDs are available. Initial reads, manual
   refreshes and unsupported cases can use snapshots.
4. Revision checks and recovery paths protect pending edits during conflicts.
   A successful network request alone is not proof that every local change
   has been saved.
5. Internal snapshots and optional encrypted external backups have separate
   scheduling and retention rules. Document deletion checks references and
   reserves paths before removing stored blobs.

See [security guarantees](security-guarantees.md) for limits, [sync benchmarks](sync-benchmarks.md)
for synthetic measurements and [SECURITY.md](../SECURITY.md) for reporting.
Versioned JSON boundaries and their synthetic tests are documented in
[contracts](../contracts/README.md).

## Review boundaries

Changes to storage formats, checkpoint behavior, authentication or recovery
need focused regression tests. Exercise offline and account-switch cases
with synthetic fixtures. Avoid production database reads during routine
verification.
