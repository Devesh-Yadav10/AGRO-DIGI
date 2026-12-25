# Contributing to AGRO-DIGI

Thank you for helping make agricultural tools more useful and accessible. Contributions can include bug reports, documentation, design feedback, localization, testing, and code proposals.

## Pick a task

- Browse [open issues](https://github.com/humayunchodhary/AGRO-DIGI/issues). Start with `good first issue` or `help wanted`.
- Comment before starting substantial work to avoid duplicated effort. Include your intended approach and ask any questions.
- For a new feature, open an enhancement issue first. Keep unrelated changes separate.
- No direct write access to the main repository is necessary for a pull request. Use a feature branch in your GitHub fork if appropriate.

## Set up locally

Use Node.js 22 LTS and npm. See [README.md](README.md#local-development-nodejs-22-lts-recommended) for the full setup. Read [AGENTS.md](AGENTS.md) for repository-specific constraints.

Terminal 1 (backend):

```sh
cd backend
npm ci
cp .env.example .env
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`. Use local or test credentials only. Never use a production database to develop a feature; development supports temporary in-memory accounts and reviews when MongoDB is missing.

Terminal 2 (frontend):

```sh
cd frontend
npm ci
npm run dev
```

Visit http://localhost:3000 and check http://localhost:3001/api/health. Optionally copy frontend/.env.example to frontend/.env.local for local proxy configuration.

## Project conventions

- Actual frontend source lives in `frontend/`; backend source is in `backend/`. The repository root contains compatibility/deployment adapters.
- Use the existing shared API client and browser state modules instead of adding duplicate clients or auth implementations.
- Keep provider credentials on the backend; use placeholders in examples and never commit .env files, keys, JWTs, database credentials, logs or real user records.
- Use synthetic data when testing. Never fabricate live mandi prices, weather or crop diagnoses; make unavailable services explicit.
- Preserve accessible labels, keyboard navigation and responsive mobile layouts.
- Do not introduce unrelated dependency upgrades or change production deployment settings in a feature PR.

## Before submitting

From `frontend/`:

```sh
npm ci
npm test
npm run build
```

From `backend/`:

```sh
npm ci
npm run check
node --test tests/*.test.cjs
```

Check affected routes and workflows locally; include screenshots for visual changes (with no personal data), or a short test report for backend changes. Report checks you could not run honestly.

## Pull request workflow

1. Branch from the latest main (e.g. `feat/urdu-navigation` or `fix/mobile-layout`).
2. Make small, descriptive commits that address the agreed issue.
3. Open a PR against main. Reference the issue with `Closes #123` only when it fully resolves that issue.
4. Explain what changed, why, and how you validated it. Incorporate reviewer feedback.
5. The maintainer reviews and decides when to merge.

## Community and security

Be respectful, give constructive feedback and follow the [community guidelines](CODE_OF_CONDUCT.md). Report suspected vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## Licensing

A repository license has not yet been selected. Until the maintainer publishes one, do not assume that public visibility grants permission for unrestricted reuse or distribution. Only submit material you have the right to contribute and raise licensing questions with the maintainer before submitting substantial reusable code.
