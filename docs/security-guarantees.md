# Security guarantees and limits

This is a source-level guide for reviewers. It does not replace deployment
verification or a penetration test. Report vulnerabilities privately through
[SECURITY.md](../SECURITY.md).

| Boundary          | Safeguard                                                                                                                                                                                                      | Evidence                                                                                |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Account data      | Authenticated routes scope workspace operations to the signed-in account. Expected-account checks protect against stale sessions.                                                                              | `node scripts/test-sync-recovery.cjs`, `node scripts/test-workspace-delta.cjs`          |
| OAuth             | Provider tokens remain server-side in the Auth.js JWT session; the session callback does not return them to the browser. Google scopes and provider consent still grant access to the configured integrations. | Review `lib/auth.ts` and provider routes                                                |
| Protected notes   | Protected notes use browser encryption. Ordinary notes and workspace data do not have the same end-to-end protection. Losing the passphrase can prevent recovery.                                              | See `SECURITY.md` and the vault implementation                                          |
| Documents         | Retention checks consider live and backup references. Deletion reserves paths before removing blobs and fails closed when references cannot be verified.                                                       | `node scripts/test-document-retention.cjs`                                              |
| Backups           | External snapshots use authenticated AES-256-GCM encryption with account-associated data and size limits. Recovery still depends on retaining the encryption key and usable backups.                           | `node scripts/test-external-backup-transfer.cjs`, `node scripts/test-sync-recovery.cjs` |
| Link previews     | Public HTTP targets are validated and DNS addresses pinned; redirects are checked again. Availability depends on shared rate-limit storage in production.                                                      | `node scripts/test-link-title.cjs`                                                      |
| Quota and offline | Recognized quota failures pause automatic work. Pending local changes remain subject to device storage availability and explicit recovery.                                                                     | `node scripts/test-quota-safeguards.cjs`, `node scripts/test-sync-recovery.cjs`         |

## Operational limits

Use strong, stable server-side secrets, restrict database and blob access, and
keep independent backups. Browser caches and exported files can contain private
data. Signing out does not revoke provider access or erase all local caches.
See [SECURITY.md](../SECURITY.md) for additional integration and scanner limits.

These tests use controlled fixtures. They do not establish production
configuration, provider availability, actual transfer billing or successful
restoration of an individual user's backup. Test recovery with synthetic data
before relying on it.
