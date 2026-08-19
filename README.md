# Appraisal_Booking

[![Open in Bolt](https://bolt.new/static/open-in-bolt.svg)](https://bolt.new/~/sb1-y68swfsi)

## Deploy on Vercel

The Vite frontend is built to `dist` and served by Vercel. The MongoDB API function in `api/[[...route]].ts` runs alongside it under `/api/*`.

1. Create a MongoDB Atlas database and obtain its connection string.
2. In MongoDB, create the `users` collection and insert the initial admin document, for example: `{ "email": "admin@company.com", "role": "admin" }`. Add employee documents with `{ "email": "employee@company.com", "role": "employee" }`, or add them from the admin screen after signing in.
3. In Vercel, add these Environment Variables for Production, Preview, and Development: `MONGODB_URI`, `MONGODB_DB`, and `SESSION_SECRET`.
4. Deploy the repository. Vercel runs `npm run build` and serves the generated frontend with the API function.

Authorization records are stored in MongoDB, not environment variables. Do not use `VITE_` prefixes for the remaining settings: they are server-only credentials and must not be bundled into the browser. Copy `.env.example` only for local reference; the actual values belong in Vercel Environment Variables.
