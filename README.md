# AGRO-DIGI / AgriPortal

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

The frontend preserves the legacy dashboard markup and uses native browser execution so its inline scripts, local crop calculators, gallery and model can initialize normally. Its Next route serves the four pages at /, /login, /register and /dashboard (also supports old .html paths). Browser API requests remain same-origin under /api; Next forwards them to the dedicated Express backend using BACKEND_URL (no /api suffix). API credentials belong **only** in backend/.env. The crop-diagnosis model stays in frontend/public/models/tomato.

## Deployment migration

1. Render: use the existing service agro-digi-api-humayun; set Root Directory to `backend`, Build Command to `npm ci` and Start Command to `npm start`. The repository's render.yaml has these settings. Keep the existing MongoDB connection and JWT secret (including the previous Vercel secret if existing login tokens must stay valid). Provide PAKDATAHUB_API_KEY for verified live prices and GEMINI_API_KEY for AI chat. Weather uses Open-Meteo without an OpenWeatherMap key. Never commit credentials.
2. Vercel: set Root Directory to `frontend`, use the Next.js framework preset and set `BACKEND_URL` to the Render service origin, e.g. `https://agro-digi-api-humayun.onrender.com`. Deploy after the backend is healthy; remove obsolete server API environment variables from Vercel only after verifying the migration.
3. Test /api/health, registration/login, weather, schemes, reviews and mandi, then redeploy the production frontend. Existing sessions require the same MongoDB and JWT secret; otherwise log in again.

In development only, the backend can use temporary in-memory accounts and reviews if MongoDB is missing; production writes return 503 when persistent storage is unavailable. Mandi prices are never fabricated when the live provider is unavailable. The current email/password backend has no password-reset endpoint. Do not invoke the legacy seed script in production.

## Build and validation

```sh
cd frontend && npm run build
# separately:
cd backend && npm run check
```
