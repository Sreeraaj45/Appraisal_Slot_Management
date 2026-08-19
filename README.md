# Appraisal Slot Management

Vite React frontend with a Node + MongoDB server. `npm run build` writes static files to `dist`. `npm start` serves those files and the `/api` routes from `server/`.

## Local setup

1. Copy `.env.example` to `.env` and set `MONGODB_URI`, `MONGODB_DB`, and `SESSION_SECRET`.
2. Install dependencies: `npm install`
3. Seed the admin account: `npm run seed`
4. Start the API and Vite together: `npm run dev`

Sign in with **Gopalakrishna Adusumilli** to open the admin panel. Add other people by **name** on the Employees screen. They sign in with that same name.

## Production

```bash
npm run build
npm start
```

The server listens on `PORT` (default `8787`) and serves `dist` plus `/api`.

This is a Node server, not a Vercel serverless app. Host it on a Node platform (or Vercel’s long-running Node hosting if you use that), with the same environment variables. Do not prefix MongoDB or session values with `VITE_`.
