# Security and mobile review · 1 December 2026

## Scope and evidence

The inventory covered 349 tracked files (approximately 41,164 text lines before these changes). Automated secret-pattern scans covered tracked text and 1,385 historical Git blobs. They found no high-confidence private-key/token patterns; the literal-secret match in `scripts/test-save-review-fixes.cjs` is an isolated synthetic test fixture. This is pattern-based coverage, not proof that every possible secret is absent or a human line-by-line audit of every file.

Targeted source review covered API authentication, owner-only spreadsheet access, account-scoped caches, document ownership/path validation, Outlook OAuth callbacks and encrypted token persistence, provider pagination hosts, service-worker caching, offline account selection, and sign-out behavior. No live account records were edited during verification.

## Changes

- Updated the vulnerable transitive `cross-spawn` dependency to 7.1.2. The final full npm audit reported zero known advisories at review time.
- Added private, no-store response headers across API and authentication paths, including error responses.
- Added explicit offline account-marker cleanup when submitting sign-out. Existing account-scoped records are preserved. Corrected the claim that sign-out destroys provider tokens.
- Removed an unused legacy tracker screenshot containing personal-looking records and an unused walkthrough recording from `public/`. A local review copy was retained outside the repository. Neither asset is required by the current application.
- Standardized input/textarea placeholder hints at 12px with normal weight and readable contrast, retaining the existing 16px mobile input baseline. Shortened the command-search hint.
- Replaced the notes editor's fixed minimum viewport height with dynamic viewport bounds so it can fit shorter screens.
- Corrected documentation: only protected notes have browser-side end-to-end encryption; ordinary notes are supported too.

## Validation

- TypeScript check, existing complete test suite, production webpack build, dependency audit, and whitespace check passed.
- Anonymous production preview displayed fictional records rather than private calendar, inbox, notes, or spreadsheet content.
- Browser viewport checks found no page-level horizontal overflow in Calendar, Time Audit, Trackers, Inbox, Tasks, Notes, and Recycle Bin at 393×852 (iPhone 15), 1024×1366 (iPad Pro portrait), and 320×568. Overview was also checked at phone size and 1366×1024 desktop/tablet landscape size.
- Placeholder computed styles on the phone preview were 12px; normal input text remained 16px.
- These checks do not cover every dialog, populated account state, Safari keyboard interaction, or every device. Real iPhone/iPad home-screen testing remains useful, particularly with the keyboard open and enlarged text settings.

## Remaining privacy and deployment boundaries

- Deleting public media now does not erase historical Git blobs, GitHub caches, copies downloaded by visitors, or old deployments. History rewriting and deletion of prior deployments were not performed. Review historical media before redistributing the repository.
- The current optional spreadsheet adapter requires a link-readable sheet. App-level owner checks cannot make that underlying sheet private. Confidential sheets require a private OAuth Sheets adapter or a different import path.
- Account caches remain on the device for offline use. Sign out before sharing a trusted device; clearing browser site data removes local copies but can discard unsynced edits.
- Production hosting secrets, OAuth console redirect/consent configuration, database access controls, storage permissions, and access logs require deployment-side verification. They cannot be certified from source scans. Anything prefixed `NEXT_PUBLIC_` is public configuration.
- No security review guarantees a vulnerability-free production service. Repeat dependency and secret scans before release, review new public assets, and report findings privately through the security policy.
