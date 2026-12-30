# Contributing to Routino

Thank you for your interest in contributing to **Routino**! We welcome contributions, bug reports, feature ideas, and improvements from the community.

## 🧭 Code of Conduct

Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md) in all interactions within this project.

---

## 🛠️ Getting Started Locally

### Prerequisites

- **Node.js** >= 22.13.0
- **npm** >= 9.0.0 (or pnpm / yarn)
- A modern web browser with Web Audio API support

### 1. Fork & Clone

```bash
git clone https://github.com/YOUR_USERNAME/Routino-Daily-Dashboard.git
cd Routino-Daily-Dashboard
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Setup Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Routino runs out of the box in **Preview Mode** without any Google credentials configured.

_(Optional)_ To test live Google Calendar and Gmail integration:

1. Follow the [Google OAuth setup in the User Guide](docs/user-guide.md#google-oauth-setup)
2. Add your `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to `.env.local`
3. Generate a secret for `NEXTAUTH_SECRET`: `openssl rand -base64 32`

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🏗️ Architecture & Philosophy

- **Zero External Audio Assets**: Ambient sounds (rain, waves, brown/white noise) and completion chimes use Web Audio API synthesis for speed and zero network latency.
- **Privacy by Default**: OAuth tokens are stored in secure HTTP-only cookies and are never exposed to client-side scripts.
- **Graceful Fallbacks**: When unauthenticated or when keys are missing, the app continues to operate using local browser storage and illustrative sample routines.
- **Type Safety**: All TypeScript checks (`npx tsc --noEmit`) and production builds (`npm run build`) must pass cleanly before opening a pull request.

---

## 🌿 Contribution Workflow

1. **Create a branch**:
   ```bash
   git checkout -b feature/your-feature-name
   # or
   git checkout -b fix/issue-description
   ```
2. **Make your changes**: Keep commits focused and descriptive.
3. **Run the local CI checks**:
   ```bash
   npm run verify
   ```
   This runs lint, TypeScript, changed-file formatting, unit tests in the
   default and Los Angeles timezones, the dependency audit, a production build,
   and the PWA checks. It uses port 3100 for the temporary production preview.
   Run `npm run test:mobile` separately for the longer six-profile browser
   suite. GitHub Actions also runs the pinned Gitleaks history scan; that check
   remains hosted because it uses the workflow's Docker image and fetched Git
   history.
4. **Push and open a Pull Request**:
   Push to your fork and submit a PR to `main` with a clear explanation of your changes.

---

## 💬 Questions or Help?

If you run into any issues or have questions, feel free to open a [GitHub Discussion](https://github.com/Itssanthoshhere/Routino-Daily-Dashboard/discussions) or create an [Issue](https://github.com/Itssanthoshhere/Routino-Daily-Dashboard/issues).

### Rerunning checks when no run was created

Checks supports manual runs from Actions → Checks → Run workflow. Select the feature branch, then run Security against the same branch. Use the latest commit SHA when reviewing results; an older green run does not validate newer changes. Manual runs execute the same TypeScript, regression, build, responsive-layout and PWA checks, with read-only repository permissions. Do not merge while any required check is pending or failing.

### Responsive CI coverage

CI runs all six Playwright screen projects in separate matrix jobs, each retaining the ten-minute suite limit and two workers. This prevents the combined suite from timing out on a shared runner without dropping tests or weakening assertions. Core checks retain TypeScript, both unit-test timezones, the production build and PWA verification. The final `checks` gate succeeds only when core and every layout job succeed. Failed layout artifacts are named per screen. Run all projects locally with `npm run test:mobile`, or one with `npm run test:mobile -- --project=iphone-15-safari`.
