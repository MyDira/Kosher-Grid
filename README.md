# Kosher Grid

A Zillow-style web app for browsing kosher restaurants and food spots — half map, half listing cards. Built for the NY/NJ metro, ready to grow anywhere.

**For diners:** filter by meat/dairy/pareve, cuisine, hashgacha, formality (from grocery takeout counter to date-night steakhouse), kosher details like Cholov Yisroel or Pas Yisroel, price, and what's open right now. Every listing has photos, hours, Google reviews, and one-tap buttons for Google Maps and Uber Eats. Spot something missing? Paste its Google Maps link and suggest it.

**For the admin:** a password-protected control room at `/admin` — review suggestions, import a place from any Google Maps link (name, address, hours, phone, photos, and reviews pulled automatically via the Places API), fill in the kosher details Google doesn't know, and publish. Manage certification agencies with their symbol images and private 1–5 trust ratings (hidden from the public unless you flip the switch).

## Setup

```bash
npm install
cp .env.example .env   # then edit .env:
```

| Variable | What | Where to get it |
|---|---|---|
| `MAPBOX_TOKEN` | Renders the map | Free at [account.mapbox.com](https://account.mapbox.com) → "Default public token" (50k loads/month free) |
| `GOOGLE_PLACES_API_KEY` | Powers admin import | [Google Cloud console](https://console.cloud.google.com) → create a project → enable **Places API** → create an API key (monthly free credit covers light use) |
| `ADMIN_PASSWORD` | Gates `/admin` | Pick one |
| `SESSION_SECRET` | Signs session cookies | Any long random string |

The app runs without the two API keys — the map area shows setup instructions and import explains what's missing — so you can explore the seeded UI immediately.

```bash
npm run seed   # 12 realistic sample listings + 6 agencies with placeholder photos
npm run dev    # API on :3001, app on http://localhost:5173
npm test       # server + shared test suite
```

## Admin guide

1. Open `http://localhost:5173/admin` and sign in with `ADMIN_PASSWORD`.
2. **Import:** click *Import* on a suggestion (or paste a link into *Import from link*). Review the prefilled Google data, pick which photos to download, set the kosher category / agency / attributes / formality / cuisines, and save as **draft** or **live**.
3. **Agencies & trust:** add each hashgacha with its symbol image and an optional trust level (1–5) + note. Trust stays admin-only unless *Show trust levels to the public* is enabled.
4. The **Live** toggle on the dashboard activates/deactivates any listing instantly.

## Architecture

```
client/   Vite + React + TypeScript + Tailwind + Mapbox GL (react-map-gl)
server/   Express + Drizzle ORM + better-sqlite3 (data/kosher-grid.db)
shared/   Domain constants & types used by both (cuisines, kosher attrs, open-now logic)
uploads/  Downloaded Google photos, your uploads, agency symbols
```

All Google API calls happen server-side; keys never reach the browser.

## Migrating to Supabase later

The schema was written to port cleanly:

1. Swap `drizzle-orm/better-sqlite3` for `drizzle-orm/postgres-js` and recreate the tables in Postgres (`server/db/init.ts` documents the exact shape; JSON-as-text columns can become `jsonb`).
2. Move `uploads/` files to Supabase Storage and update the `file_path`/`symbol_path` values to Storage URLs.
3. Replace the single-password session auth with Supabase Auth (admin role claim) and point the Express routes — or Supabase RPC equivalents — at the new database.
4. Env changes: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` replace the SQLite file path.
