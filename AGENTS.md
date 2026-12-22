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

- `server/server.js` connects to MongoDB when `MONGODB_URI` is configured. ERP data
  requires MongoDB; temporary auth data may use the in-memory fallback in development.
- Accuracy-sensitive integrations fail closed instead of fabricating data:
  - Daily mandi prices require `PAKDATAHUB_API_KEY` and come from AMIS Punjab / Sindh
    Agriculture Department data through PakDataHub. Without the key, the API returns 503.
  - The dashboard's tomato-disease diagnosis runs locally in the browser with the bundled
    ONNX model and safety thresholds; images are not uploaded and no paid API key is needed.
  - The legacy `/api/diagnose` endpoint requires `GEMINI_API_KEY`; without it, that endpoint
    returns 503 and never emits a fallback diagnosis.
  - `GEMINI_VISION_MODEL` selects the configured Gemini vision-capable model.
  - News uses Google News RSS with hardcoded fallback items.
  - `JWT_SECRET` defaults to a hardcoded value if unset.
- Optional env vars go in a git-ignored `.env` at the repo root (loaded by `dotenv`).
- In-memory data resets on every restart; nodemon restarts on any `.js`/`.json` change,
  so registered users/reviews created during testing disappear after a reload.
- Frontend auth flow: registering redirects to `login.html`; log in there to reach
  `dashboard.html`.
