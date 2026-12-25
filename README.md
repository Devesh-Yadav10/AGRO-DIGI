# AGRO-DIGI 🌱

**Digital tools for smarter farming in Pakistan.**

AGRO-DIGI (AgriPortal) brings agricultural information, farm-management tools and AI-assisted crop support into a single web dashboard. Developers, designers, testers and agricultural-domain experts are welcome to propose improvements.

[Explore the dashboard and local setup](#local-development-nodejs-22-lts-recommended) · [Find a task](https://github.com/humayunchodhary/AGRO-DIGI/issues) · [Contributing guide](CONTRIBUTING.md) · [Report a security concern](SECURITY.md)

![Next.js](https://img.shields.io/badge/Frontend-Next.js-000000?logo=nextdotjs)
![Express](https://img.shields.io/badge/Backend-Express-404040?logo=express)
![MongoDB](https://img.shields.io/badge/Database-MongoDB-47A248?logo=mongodb&logoColor=white)
![GitHub issues](https://img.shields.io/github/issues/humayunchodhary/AGRO-DIGI)
[![Good first issues](https://img.shields.io/github/issues/humayunchodhary/AGRO-DIGI/good%20first%20issue)](https://github.com/humayunchodhary/AGRO-DIGI/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)

## What the project does

- Weather and forecast information, with clear provider failure states.
- Agricultural market (mandi) quotations and dated price information.
- Browser-based tomato image diagnosis assistance.
- AI-assisted agricultural chat, crop calendar and fertilizer tools.
- Farmer profile, expenses, news, alerts, reviews and contact tools.

Crop diagnosis and AI responses are assistance, not definitive agricultural diagnoses. Live values must come from their actual providers; never substitute invented values when a service is unavailable.

## Architecture

```mermaid
flowchart LR
    F["Farmer / browser"] --> N["Next.js frontend"]
    N -->|"Same-origin /api requests"| E["Express API"]
    E --> M[("MongoDB")]
    E --> P["Weather, mandi and AI providers"]
    F --> O["On-device tomato model"]
```

## Contribute to AGRO-DIGI

1. Browse the [open issues](https://github.com/humayunchodhary/AGRO-DIGI/issues), especially those labeled `good first issue`.
2. Comment on a task with your proposed approach so contributors can coordinate.
3. Follow the [local setup and contribution guide](CONTRIBUTING.md).
4. Submit a focused pull request with tests or a clear manual verification plan.

**Project license:** Pending maintainer decision. See [CONTRIBUTING.md](CONTRIBUTING.md) before contributing reusable code.

## Technical documentation

The project has two independent Node.js applications.

| Application | Directory | Local URL | Deployment |
| --- | --- | --- | --- |
| Frontend (Next.js, existing HTML/CSS/JS dashboard) | `frontend/` | http://localhost:3000 | Vercel |
| Backend (Express, MongoDB, external APIs) | `backend/` | http://localhost:3001 | Render |

## Local development (Node.js 22 LTS recommended)

In a terminal:
```sh
cd backend
npm ci
# Windows PowerShell: Copy-Item .env.example .env
# macOS/Linux: cp .env.example .env
npm run dev
```

In a second terminal:
```sh
cd frontend
npm ci
# Optional: copy .env.example to .env.local and set BACKEND_URL
npm run dev
```

Open http://localhost:3000. Check http://localhost:3001/api/health directly and http://localhost:3000/api/health through the frontend.

The frontend preserves the legacy dashboard markup and uses native browser execution so its inline scripts, local crop calculators, gallery and model can initialize normally. Its Next route serves the four pages at /, /login, /register and /dashboard (also supports old .html paths). Browser API requests remain same-origin under /api; Next forwards them to the dedicated Express backend using BACKEND_URL (no /api suffix). API credentials belong on the API runtime (backend/.env for local development, or server-side environment variables on Render/Vercel). Never expose secrets to frontend JavaScript. The crop-diagnosis model stays in frontend/public/models/tomato.

## Frontend API and shared state

| File | Responsibility |
| --- | --- |
| `frontend/public/js/api.js` | Single same-origin API client, JWT header, JSON handling, timeout, endpoint definitions |
| `frontend/public/js/store.js` | Shared browser state, session, theme and local farm-tool records |
| `frontend/public/js/auth.js` | Login/register form behavior, dashboard session check and logout |
| `frontend/public/js/dashboard.js` | Weather, mandi, schemes, gallery, AI chat, reviews, fertilizer, crop calendar, expenses, news, videos, alerts, contact |
| `frontend/public/js/dashboard-summary.js` | Weather and mandi summary cards |
| `frontend/public/js/dashboard-profile.js` | Browser-local farmer profile |
| `frontend/public/js/dashboard-ui.css` | Responsive cards, navigation and forms |
| `frontend/next.config.mjs` | Server-side API proxy to BACKEND_URL |
| `backend/server/server.js` | Actual API routes and server-side integrations |

Browser-facing API endpoints: /api/auth/login, /api/auth/register, /api/auth/me, /api/weather/:city, /api/forecast/:city, /api/reverse-geo, /api/mandi, /api/mandi/summary, /api/schemes, /api/chat, /api/reviews, /api/news, /api/contact. No provider credentials belong in frontend code. The tomato image model is exclusively on-device; its frontend never calls the legacy server diagnosis endpoint.

The storage module uses existing browser keys for compatibility. Login accounts, shared reviews and contact submissions persist in MongoDB on the backend. Theme, profile, expense tracker and alert records remain browser-local; they are not synchronized across devices.

## Deployment migration

1. Render: use the existing service agro-digi-api-humayun; set Root Directory to `backend`, Build Command to `npm ci` and Start Command to `npm start`. The repository's render.yaml has these settings. Keep the existing MongoDB connection and JWT secret (including the previous Vercel secret if existing login tokens must stay valid). Provide PAKDATAHUB_API_KEY for verified live prices and GEMINI_API_KEY for AI chat. Weather uses Open-Meteo without an OpenWeatherMap key. Never commit credentials.
2. Vercel: both the existing repository-root setting (`.`) and the recommended `frontend` root directory work. Use the Next.js preset and `npm run vercel-build` (or `npm run build`), with `BACKEND_URL` set to the Render origin, e.g. `https://agro-digi-api-humayun.onrender.com`. If the project still uses the repository root, the root package and route are small compatibility adapters only: during build `scripts/prepare-frontend.mjs` copies static assets and templates from `frontend/` to generated, git-ignored root directories. All actual frontend source and its own package remain in `frontend/`, without backend dependencies. Deploy after the backend is healthy.
3. Test /api/health, registration/login, weather, schemes, reviews and mandi, then redeploy the production frontend. Existing sessions require the same MongoDB and JWT secret; otherwise log in again.

In development only, the backend can use temporary in-memory accounts and reviews if MongoDB is missing; production writes return 503 when persistent storage is unavailable. Mandi prices are never fabricated when the live provider is unavailable. The current email/password backend has no password-reset endpoint. Do not invoke the legacy seed script in production.

## Build and validation

```sh
cd frontend && npm run build
# separately:
cd backend && npm run check
```

## Vercel serverless backend when Render is unavailable

The repository-root Vercel build installs the independent backend package and routes `/api/*` to the exact same Express application using a thin Node API adapter. The frontend and backend sources remain in their separate directories. No second authentication implementation is used. No browser secrets are exposed.

With the repository-root Vercel project, the default production API transport is the serverless Express adapter; set server-only `MONGODB_URI` and `JWT_SECRET` in Vercel Production environment variables (preserve the original credentials and MongoDB database to retain users and valid sessions). `GET /api/health` reports database connection and whether authentication is configured. Mandi/AI also require their own backend runtime variables.

For the independent Render service, set Vercel server-only `API_MODE=remote` and `BACKEND_URL=https://YOUR-HEALTHY-RENDER-SERVICE.onrender.com`, then redeploy. The frontend-only root directory requires a working remote backend. Local development uses the remote/local standalone Express service as previously documented.

### Mandi quotations and quota protection

Mandi data is published daily, not minute-by-minute. The backend uses MongoDB collection `mandi_feed_cache` to share the last successful provider response and an atomic provider-wide reservation across serverless instances. The provider is checked at most once per two hours, and HTTP 429 defers further requests until at least the next UTC reset (or a later Retry-After). Development without MongoDB uses temporary process memory; production requires the database to protect shared quota.

Default market: Lahore. If current PakDataHub FQP is unavailable, a separate public [ARM Lahore market reference](https://armpk.pk/mandi-rates/lahore/) (attributed to AMIS Punjab) may provide dated minimum/maximum quotations only. FQP is null for range-only data; the UI explicitly labels the source, unit and date. Older quotations are retained up to seven days and labeled accordingly, never simulated. Price alerts only evaluate current FQP in PKR/kg while the page is open.
