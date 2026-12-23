# AGRO-DIGI

Two services: frontend/ (Next.js, native HTML templates and public assets), backend/ (Express JSON API, MongoDB, weather, live mandi, Gemini). Read README.md for local and deployment setup.

- Each application has its own package.json and package-lock.json; run npm ci inside each directory.
- Frontend requests /api/*; Next rewrites those to BACKEND_URL (default localhost:3001 in development). Keep API credentials in backend/.env only.
- Use npm run dev inside each directory; frontend defaults to port 3000, backend to 3001.
- Frontend build: npm run build. Backend syntax check: npm run check.
- Never fabricate live mandi data, diagnoses or current weather; fail explicitly when the provider is unavailable. Tomato diagnosis runs locally in the browser using the bundled ONNX model.
- Production account and review writes require MongoDB; JWT_SECRET is mandatory. Use the same MongoDB database and JWT secret to preserve accounts and sessions during migration.
