# AgriPortal Pakistan / Kissan Smart

A single-service Progressive Web App for Pakistani farmers: live mandi (market) crop
rates, weather forecasts, an AI crop advisor/chatbot, crop-disease image diagnosis,
government schemes, and agriculture news.

## Architecture

- One Node.js/Express server (`server/server.js`) serves BOTH the JSON API under `/api/*`
  and the static frontend (root-level `index.html`, `dashboard.html`, `login.html`,
  `register.html`, `script.js`, `style.css`, PWA `sw.js`/`manifest.json`) via
  `express.static`. There is no separate frontend build/server.
- The frontend calls the API at `window.location.origin + '/api'` (same origin), so just
  open the server's port in a browser — no separate dev server or bundler.

## Running (dev)

- Install: `npm install` (root `package.json`; npm lockfile present).
- Dev (auto-reload via nodemon): `npm run dev` — listens on `http://localhost:3000`
  (override with `PORT`).
- Production-style: `npm start`.
- Quick check: `curl http://localhost:3000/api/health`.

## Lint / Test / Build

- No lint, test, or build tooling is configured (no ESLint/Prettier, no test framework,
  no bundler). `npm test` is not defined and will fail. The frontend and backend both run
  directly with no compile step.

## Cursor Cloud specific instructions

- The running `server/server.js` uses an **in-memory store** and does NOT connect to
  MongoDB, so no database is needed to run or test the app end-to-end. (Mongoose models,
  `server/routes/*`, and `server/seed.js` exist but are not wired into `server.js`;
  `npm run seed` is the only thing that needs `MONGODB_URI`.)
- All external integrations degrade gracefully, so the app is fully usable with no secrets:
  - Weather uses OpenWeatherMap with a hardcoded fallback key (`OPENWEATHER_API_KEY` to
    override).
  - AI chat + crop-disease diagnosis use Google Gemini; without `GEMINI_API_KEY` they
    return a fallback message instead of failing.
  - News uses Google News RSS with hardcoded fallback items.
  - `JWT_SECRET` defaults to a hardcoded value if unset.
- Optional env vars go in a git-ignored `.env` at the repo root (loaded by `dotenv`).
- In-memory data resets on every restart; nodemon restarts on any `.js`/`.json` change,
  so registered users/reviews created during testing disappear after a reload.
- Frontend auth flow: registering redirects to `login.html`; log in there to reach
  `dashboard.html`.
