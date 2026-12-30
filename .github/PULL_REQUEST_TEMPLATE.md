## Problem and impact

Describe the user or maintainer problem and its impact. Link a related issue when available.

## Reproduction and root cause

For a bug fix, include steps or a test that reproduces the problem on the affected revision, then explain the confirmed cause. If the failure is intermittent or cannot be reproduced, say what evidence supports the diagnosis and what remains uncertain. For other changes, mark this section not applicable.

## Changes made

Summarize the implementation and any behavior that changes.

## Tests and before/after evidence

List the regression tests added or updated and commands run. For bug fixes, provide the failing-before and passing-after evidence when practical. Include first-attempt failures, retries, skipped checks, and checks not run.

## Data integrity and sync

Describe account isolation, pending edits, deletions, conflict handling, offline behavior, backup and recovery effects when relevant. For database or sync changes, include comparable transfer measurements and explain the measurement method and limits. Confirm how pending changes are preserved.

## Security implications

Describe authentication, authorization, privacy, secret handling and external-service effects when relevant. State if the change introduces a new trust boundary or dependency.

## Screenshots or recordings

Include screenshots or a short recording for visible UI changes when they help reviewers assess behavior. Remove personal data and credentials. Mark not applicable for changes without a meaningful visual effect.

## Known limitations and recovery

List unresolved issues and operational limitations. If the change affects production behavior or stored data, explain how to recover or roll back.

## Verification checklist

- [ ] Ran `npm run verify`, or recorded which checks could not run and why.
- [ ] Ran `npm run test:mobile` for UI or responsive changes, or marked it not applicable.
- [ ] Tests and checks match the change and their results are recorded above.
- [ ] Reviewed the diff for unrelated files, generated artifacts and secrets.
- [ ] Updated relevant documentation.
- [ ] Marked non-applicable sections and explained any skipped verification.
