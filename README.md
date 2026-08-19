# Appraisal Slot Management

Vite React frontend with a MongoDB API. Locally, `npm start` serves `dist` and `/api` from Node. On Vercel, the frontend is built to `dist` and `/api/*` is served by serverless functions in `api/`.

## Local setup

1. Copy `.env.example` to `.env` and set `MONGODB_URI`, `MONGODB_DB`, and `SESSION_SECRET`.
2. Install dependencies: `npm install`
3. Seed the admin account: `npm run seed`
4. Start the API and Vite together: `npm run dev`

Sign in with **Gopalakrishna Adusumilli** to open the admin panel. Add other people by **name** on the Employees screen. They sign in with that same name.

## Production-style local run

```bash
npm run build
npm start
```

## Vercel

1. In MongoDB Atlas, allow network access from `0.0.0.0/0` (or Vercel IPs).
2. Import the repo into Vercel (Vite, output `dist`).
3. Set environment variables for Production: `MONGODB_URI`, `MONGODB_DB`, `SESSION_SECRET`.
4. Redeploy.

Do not prefix those values with `VITE_`. They must stay server-only.
