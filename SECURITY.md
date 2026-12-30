# Security Policy

## Supported Versions

Security fixes are made on the latest version in the `main` branch.

## Report a Vulnerability

Please report suspected vulnerabilities privately through [GitHub Security Advisories](https://github.com/Itssanthoshhere/Routino-Daily-Dashboard/security/advisories/new). Do not include credentials, tokens, or private user data in a public issue.

Include the affected route or component, impact, and steps to reproduce using synthetic data. Do not access or retain another person's account data while investigating.

## Data and Integration Notes

- OAuth client secrets and database credentials belong in server-side environment variables. Never add them to source control or `NEXT_PUBLIC_*` variables.
- Google Calendar and Gmail requests use the signed-in user's OAuth session. Drive access is metadata-only.
- Google Calendar auto-colorization updates event colors only after the signed-in user explicitly runs it.
- Routino task, habit, link, and preference data is stored per account in the configured database. Loading a workspace must not add demo data to or remove records from that account.
- Protected notes are encrypted in the browser with Web Crypto before persistence; ordinary notes are not end-to-end encrypted. Losing the vault passphrase prevents decryption of protected notes.
- The optional Sheets tracker route requires the signed-in email to match `TRACKERS_OWNER_EMAIL`, and its in-memory cache is account-scoped. The current adapter still uses Google Visualization and requires a link-readable sheet. Anyone with that spreadsheet URL may read it; do not use it for confidential information. A private OAuth Sheets adapter is not yet enabled.
- Outlook access and refresh tokens are encrypted at rest with AES-256-GCM before storage. Configure a strong, stable Auth.js secret and restrict database access; changing the secret makes previously encrypted tokens unreadable.
- API responses containing workspace or tracker data use `Cache-Control: private, no-store`.
- Save for Later title suggestions validate public HTTP(S) destinations and recheck redirects. With Upstash/Vercel Redis configured, an atomic shared 20-per-minute account limit applies across instances; Redis errors skip only the optional title suggestion. Without Redis configuration, a bounded process-local best-effort limit preserves existing behavior and is not global.
- Quota safeguards preserve pending changes in account-scoped browser storage and pause automatic retries after recognized database quota failures. Browser storage can still be cleared, denied or lost with a device; export important pending work before clearing or replacing that device.

## Public previews and release checks

- The **Security** GitHub Actions workflow runs on pull requests, pushes to `main`, weekly, and manually. **Secret scan** checks fetched Git history with pinned Gitleaks and redacted output. **Dependency audit** checks the lockfile's production and development dependencies and fails on high or critical npm advisories. Neither job needs application credentials. Repository administrators must require both checks in branch protection/rulesets to prevent merges when they fail.
- Treat scanner findings as a prompt to investigate. Revoke or rotate real exposed credentials before removing them; deleting a file does not undo exposure. Keep false-positive exceptions narrow and reviewed. Pattern scanning does not inspect screenshots or video content and cannot guarantee the absence of secrets.
- `.github/dependabot.yml` schedules npm and GitHub Actions version updates for Mondays at 09:00 Asia/Kolkata. Minor/patch npm updates are grouped separately for production and development dependencies; major upgrades remain separate. Open version-update PRs are capped at five for npm and two for Actions. PRs require review and passing checks; no auto-merge is configured. Enable **Dependency graph**, **Dependabot alerts**, and **Dependabot security updates** in repository settings for advisory-triggered fix PRs; the YAML alone does not enable those settings. The Gitleaks image digest embedded in a shell command still requires manual maintenance.

- Logged-out tracker previews use fictional seed records; live spreadsheet access requires the configured owner account. Never put private records in seed files, public assets, or `NEXT_PUBLIC_*` settings.
- Privacy mode hides the current workspace visually and removes its controls from focus/accessibility navigation while keeping children mounted. It is not an authentication or encryption boundary: records remain in browser memory and background sync continues. Use protected notes or sign out for access control. Other tabs, downloads, and operating-system notifications remain outside this visual shield; reload resets it.
- Signing out does not revoke access granted at Google or Microsoft. Disconnect linked providers and revoke permissions in the provider's account settings when needed. Account-scoped browser caches remain on the device for offline use; use a trusted device.
- Review screenshots and recordings before publishing. Removing an asset from the current tree does not remove Git history, cached copies, or older deployments.
- See [the security and mobile review](docs/security-mobile-review.md) for the scope and remaining deployment checks.

- See [security guarantees and limits](docs/security-guarantees.md) for the safeguard-to-test map.
