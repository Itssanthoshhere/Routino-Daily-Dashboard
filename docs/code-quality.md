# Code quality

Run `npm run lint` for ESLint and `npm run typecheck` for TypeScript. The ESLint
configuration uses the Next.js Core Web Vitals and TypeScript rules, with
Prettier handling formatting.

Run `npm run format:check:changed` to check files changed since the merge base
with `origin/main`. CI checks changes against the pull request base or the
previous push. Set `FORMAT_BASE_SHA` to check against another available commit.

Use `npx prettier --write path/to/file` for an individual file. The commands
`npm run format` and `npm run format:check` operate on the whole repository.
VS Code and Cursor workspace settings enable Prettier on save. Install the
recommended Prettier and ESLint extensions when prompted.
The repository has been formatted with Prettier. Generated outputs, lockfiles,
and immutable historical fixtures are excluded.

The committed `eslint-suppressions.json` records existing errors by file and
rule. New errors fail lint. As existing errors are fixed, run
`npx eslint . --prune-suppressions` to remove unused entries. Existing warnings
remain visible in lint output. Avoid regenerating the baseline to hide new
issues.

ESLint 9 is pinned for compatibility with the current Next.js plugin peer
requirements. Upgrade when those plugins support ESLint 10.

Run `npm run verify` for local CI checks: lint, type, changed-format and unit
checks in both configured timezones, a high/critical dependency audit, the
Webpack production build, and PWA verification against a temporary production
server on port 3100. It does not run browser profiles or the hosted Gitleaks
history scan. Run `npm run test:mobile` separately for all six browser
profiles. Set `FORMAT_BASE_SHA` when checking against a specific available Git
base.
