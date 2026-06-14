# Kosher Grid Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Kosher Grid web app per `docs/superpowers/specs/2026-06-12-kosher-grid-design.md` — a Zillow-style kosher restaurant browser with Mapbox map, Google Places admin import, and a local SQLite database.

**Architecture:** Single repo, one `node_modules`: `client/` (Vite + React 18 + TS + Tailwind + react-map-gl), `server/` (Express + Drizzle + better-sqlite3), `shared/` (constants/types/utils imported by both). All Google calls server-side. Vite proxies `/api` and `/uploads` to Express on port 3001.

**Tech Stack:** TypeScript, React 18, Vite 5, Tailwind 3, react-map-gl 7 + mapbox-gl 3, supercluster, react-router-dom 6, Express 4, Drizzle ORM + better-sqlite3, zod, cookie-session, multer, express-rate-limit, Vitest + supertest.

---

## File map

```
package.json, tsconfig.json, vite.config.ts, tailwind.config.js, postcss.config.js
.env.example, .gitignore, README.md
shared/constants.ts        — kosher categories/colors, attributes, formality, cuisines+glyphs
shared/types.ts            — Hours, Restaurant, Agency, Suggestion, ImportPreview types
shared/openNow.ts          — isOpenNow()/openStatusLabel() (used client+server)
server/db/schema.ts        — Drizzle table definitions
server/db/init.ts          — CREATE TABLE IF NOT EXISTS bootstrap SQL
server/db/index.ts         — createDb(path) factory
server/db/mappers.ts       — row ⇄ API model conversion (JSON fields, snake→camel)
server/auth.ts             — session middleware, login/logout/session routes, requireAdmin
server/routes/restaurants.ts — public list+detail
server/routes/suggestions.ts — public create (rate-limited)
server/routes/admin.ts     — suggestions mgmt, restaurants CRUD, agencies CRUD, settings, import
server/google/urlParser.ts — Google Maps URL → placeId/name/coords
server/google/places.ts    — Places Details fetch + mapping + photo download
server/app.ts              — buildApp({dbPath, uploadsDir}) for tests and prod
server/index.ts            — boot entry
server/seed.ts             — 12 sample listings + agencies + SVG placeholder photos
server/__tests__/          — openNow, urlParser, places, api, admin tests
client/index.html, client/src/main.tsx, client/src/index.css, client/src/App.tsx
client/src/lib/api.ts      — fetch helpers + useApi hook
client/src/lib/filters.ts  — URL search params ⇄ Filters object
client/src/components/Header.tsx, ViewToggle.tsx, FilterBar.tsx, RestaurantCard.tsx,
  KosherBadge.tsx, MapPanel.tsx, SuggestModal.tsx
client/src/pages/Browse.tsx, Detail.tsx
client/src/admin/AdminLayout.tsx, Login.tsx, Dashboard.tsx, RestaurantEditor.tsx, Agencies.tsx
```

Conventions locked for all tasks: DB columns snake_case, API JSON camelCase, `shared/` imported via relative paths, port 3001 for API, port 5173 for Vite. `Hours` index 0 = Sunday. `cuisines[0]` is the primary cuisine.

---

### Task 1: Scaffolding

**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `tailwind.config.js`, `postcss.config.js`, `.env.example`, `.gitignore`, `client/index.html`, `client/src/main.tsx`, `client/src/index.css`, `client/src/App.tsx`, `server/index.ts`, `server/app.ts`, `vitest.config.ts`.

- [ ] **Step 1: package.json**

```json
{
  "name": "kosher-grid",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "concurrently -n api,web -c yellow,cyan \"npm run dev:server\" \"npm run dev:client\"",
    "dev:server": "tsx watch server/index.ts",
    "dev:client": "vite",
    "build": "tsc --noEmit && vite build",
    "seed": "tsx server/seed.ts",
    "test": "vitest run"
  },
  "dependencies": {
    "better-sqlite3": "^11.3.0",
    "dotenv": "^16.4.5",
    "cookie-session": "^2.1.0",
    "drizzle-orm": "^0.33.0",
    "express": "^4.19.2",
    "express-rate-limit": "^7.4.0",
    "mapbox-gl": "^3.5.2",
    "multer": "^1.4.5-lts.1",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-map-gl": "^7.1.7",
    "react-router-dom": "^6.26.0",
    "supercluster": "^8.0.1",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/better-sqlite3": "^7.6.11",
    "@types/cookie-session": "^2.0.49",
    "@types/express": "^4.17.21",
    "@types/multer": "^1.4.12",
    "@types/node": "^20.14.0",
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "@types/supercluster": "^7.1.3",
    "@types/supertest": "^6.0.2",
    "@vitejs/plugin-react": "^4.3.1",
    "autoprefixer": "^10.4.19",
    "concurrently": "^8.2.2",
    "postcss": "^8.4.39",
    "supertest": "^7.0.0",
    "tailwindcss": "^3.4.6",
    "tsx": "^4.16.2",
    "typescript": "^5.5.3",
    "vite": "^5.3.4",
    "vitest": "^2.0.3"
  }
}
```

- [ ] **Step 2: configs**

`tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"], "jsx": "react-jsx",
    "strict": true, "skipLibCheck": true, "noEmit": true,
    "allowImportingTsExtensions": false, "resolveJsonModule": true,
    "esModuleInterop": true, "forceConsistentCasingInFileNames": true
  },
  "include": ["client/src", "server", "shared", "vite.config.ts", "vitest.config.ts"]
}
```

`vite.config.ts`:
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'client',
  plugins: [react()],
  build: { outDir: '../dist/client', emptyOutDir: true },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3001',
      '/uploads': 'http://localhost:3001',
    },
  },
});
```

`vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['server/__tests__/**/*.test.ts', 'shared/**/*.test.ts'] } });
```

`tailwind.config.js`:
```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./client/index.html', './client/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#16243a', light: '#3d4f6b', faint: '#7a89a3' },
        saffron: { DEFAULT: '#e8a020', dark: '#c4831a', tint: '#fdf3e0' },
        meat: { DEFAULT: '#b3262e', tint: '#fbeaec' },
        dairy: { DEFAULT: '#2563ae', tint: '#e7f0fb' },
        pareve: { DEFAULT: '#2c8a4b', tint: '#e8f5ec' },
      },
      fontFamily: { display: ['Sora', 'system-ui', 'sans-serif'], body: ['Inter', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 3px rgba(22,36,58,.08), 0 4px 16px rgba(22,36,58,.07)', cardHover: '0 4px 8px rgba(22,36,58,.10), 0 12px 28px rgba(22,36,58,.13)' },
    },
  },
  plugins: [],
};
```

`postcss.config.js`:
```js
export default { plugins: { tailwindcss: {}, autoprefixer: {} } };
```

`.env.example`:
```
# Copy to .env and fill in.
MAPBOX_TOKEN=            # https://account.mapbox.com → Access tokens
GOOGLE_PLACES_API_KEY=   # Google Cloud console → enable "Places API"
ADMIN_PASSWORD=change-me
SESSION_SECRET=any-long-random-string
PORT=3001
```

`.gitignore`:
```
node_modules
dist
data/*.db
uploads/
.env
*.log
```

- [ ] **Step 3: minimal server** — `server/app.ts`:

```ts
import express from 'express';
import path from 'node:path';

export interface AppOptions { dbPath: string; uploadsDir: string }

export function buildApp(opts: AppOptions) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/uploads', express.static(opts.uploadsDir));
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  return app;
}
```

`server/index.ts` (note: `"dotenv": "^16.4.5"` belongs in the Step 1 dependencies — include it there):
```ts
import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import { buildApp } from './app';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const uploadsDir = path.join(root, 'uploads');
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });

const app = buildApp({ dbPath: path.join(dataDir, 'kosher-grid.db'), uploadsDir });
const port = Number(process.env.PORT || 3001);
app.listen(port, () => console.log(`Kosher Grid API on http://localhost:${port}`));
```

- [ ] **Step 4: minimal client** — `client/index.html` (loads Google fonts Sora + Inter, `<div id="root">`, `/src/main.tsx`); `client/src/index.css` (`@tailwind base/components/utilities;` plus `@import 'mapbox-gl/dist/mapbox-gl.css';` at top and `body { @apply font-body text-ink bg-white; }`); `client/src/main.tsx` (createRoot, BrowserRouter, `<App/>`); `client/src/App.tsx` returns `<div className="p-8 font-display text-2xl">Kosher Grid</div>` for now.

- [ ] **Step 5: install & verify** — Run `npm install`; then `npm run dev:server &` and `curl -s localhost:3001/api/health` → `{"ok":true}`; `npm run build` succeeds.

- [ ] **Step 6: Commit** — `git add -A && git commit -m "feat: scaffold Vite+React client and Express server"`

### Task 2: Shared domain constants, types, openNow

**Files:** Create `shared/constants.ts`, `shared/types.ts`, `shared/openNow.ts`, `shared/openNow.test.ts`.

- [ ] **Step 1: constants** — `shared/constants.ts`:

```ts
export const KOSHER_CATEGORIES = ['meat', 'dairy', 'pareve'] as const;
export type KosherCategory = (typeof KOSHER_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<KosherCategory, string> = { meat: 'Meat', dairy: 'Dairy', pareve: 'Pareve' };
// Hex used by the map pins (Tailwind classes cover the rest of the UI)
export const CATEGORY_HEX: Record<KosherCategory, string> = { meat: '#b3262e', dairy: '#2563ae', pareve: '#2c8a4b' };

export const KOSHER_ATTRIBUTES = [
  'Glatt', 'Cholov Yisroel', 'Cholov Stam', 'Pas Yisroel', 'Yoshon',
  'Bishul Yisroel', 'Mashgiach Temidi', 'Shomer Shabbos', 'Open Motzei Shabbos', 'Kemach Yoshon',
] as const;

export const FORMALITY = [
  { level: 1, label: 'Grocery Counter', blurb: 'Takeout counter inside a market' },
  { level: 2, label: 'Grab & Go', blurb: 'Pizza, bagels, falafel — quick bites' },
  { level: 3, label: 'Casual Sit-Down', blurb: 'Family restaurant, table service' },
  { level: 4, label: 'Trendy Bistro', blurb: 'Upscale-casual night out' },
  { level: 5, label: 'Fine Dining', blurb: 'Steakhouse date night' },
] as const;
export const formalityLabel = (l: number) => FORMALITY.find(f => f.level === l)?.label ?? 'Casual Sit-Down';

export const CUISINES = [
  { id: 'steakhouse', label: 'Steakhouse', glyph: '🥩' },
  { id: 'burgers', label: 'Burgers', glyph: '🍔' },
  { id: 'pizza', label: 'Pizza', glyph: '🍕' },
  { id: 'bagels', label: 'Bagels & Breakfast', glyph: '🥯' },
  { id: 'sushi', label: 'Sushi', glyph: '🍣' },
  { id: 'israeli', label: 'Israeli / Middle Eastern', glyph: '🥙' },
  { id: 'chinese', label: 'Chinese', glyph: '🥡' },
  { id: 'asian-fusion', label: 'Asian Fusion', glyph: '🍜' },
  { id: 'deli', label: 'Deli & Sandwiches', glyph: '🥪' },
  { id: 'dairy-cafe', label: 'Dairy Café', glyph: '☕' },
  { id: 'fish', label: 'Fish & Seafood', glyph: '🐟' },
  { id: 'italian', label: 'Italian / Pasta', glyph: '🍝' },
  { id: 'mexican', label: 'Mexican', glyph: '🌮' },
  { id: 'bbq', label: 'BBQ & Smokehouse', glyph: '🍖' },
  { id: 'mediterranean', label: 'Mediterranean', glyph: '🫒' },
  { id: 'chicken', label: 'Chicken & Wings', glyph: '🍗' },
  { id: 'poke', label: 'Poke & Bowls', glyph: '🥗' },
  { id: 'bakery', label: 'Bakery', glyph: '🥐' },
  { id: 'desserts', label: 'Ice Cream & Desserts', glyph: '🍦' },
  { id: 'grocery', label: 'Grocery Takeout', glyph: '🛒' },
] as const;
export type CuisineId = (typeof CUISINES)[number]['id'];
export const cuisine = (id: string) => CUISINES.find(c => c.id === id);

export const NY_METRO = { lat: 40.72, lng: -73.95, zoom: 9.5 };
```

- [ ] **Step 2: types** — `shared/types.ts`:

```ts
import type { KosherCategory } from './constants';

export interface HoursRange { open: string; close: string } // "HH:MM" 24h
export type Hours = HoursRange[][]; // length 7, index 0 = Sunday

export interface Agency {
  id: number; name: string; shortName: string | null; website: string | null;
  symbolPath: string | null; trustLevel: number | null; trustNote: string | null;
}

export interface Photo { id: number; filePath: string; source: 'google' | 'upload'; attribution: string | null; sortOrder: number }
export interface Review { id: number; authorName: string; rating: number; text: string; reviewTime: string }

export type RestaurantStatus = 'draft' | 'live' | 'deactivated';

export interface Restaurant {
  id: number; slug: string; name: string; description: string | null;
  kosherCategory: KosherCategory; formality: number; priceLevel: number | null;
  agencyId: number | null; agency: Agency | null;
  kosherAttributes: string[]; cuisines: string[];
  address: string | null; city: string | null; state: string | null; zip: string | null;
  lat: number; lng: number;
  phone: string | null; website: string | null; hours: Hours | null;
  googlePlaceId: string | null; googleMapsUrl: string | null;
  googleRating: number | null; googleReviewCount: number | null;
  deliveryLinks: { ubereats?: string };
  status: RestaurantStatus;
  photos: Photo[]; reviews?: Review[];
}

export interface Suggestion {
  id: number; googleUrl: string; note: string | null;
  submitterName: string | null; submitterContact: string | null;
  status: 'pending' | 'imported' | 'rejected'; restaurantId: number | null; createdAt: string;
}

export interface ImportPreview {
  placeId: string; name: string; address: string | null; city: string | null; state: string | null; zip: string | null;
  lat: number; lng: number; phone: string | null; website: string | null;
  hours: Hours | null; priceLevel: number | null; rating: number | null; reviewCount: number | null;
  googleMapsUrl: string;
  reviews: { authorName: string; rating: number; text: string; reviewTime: string }[];
  photos: { photoReference: string; attribution: string | null }[];
}

export interface AppConfig { mapboxToken: string | null; showTrustPublic: boolean }
```

- [ ] **Step 3: failing tests for openNow** — `shared/openNow.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { isOpenNow, openStatusLabel } from './openNow';
import type { Hours } from './types';

const hours: Hours = [
  [],                                       // Sun closed
  [{ open: '11:00', close: '22:00' }],      // Mon
  [{ open: '11:00', close: '22:00' }],
  [{ open: '11:00', close: '14:30' }, { open: '17:00', close: '22:00' }],
  [{ open: '11:00', close: '22:00' }],
  [{ open: '10:00', close: '14:00' }],      // Fri short
  [{ open: '21:00', close: '01:30' }],      // Sat night, overnight
];
const at = (dow: number, h: number, m = 0) => new Date(2026, 5, 7 + dow, h, m); // 2026-06-07 is a Sunday

describe('isOpenNow', () => {
  it('open mid-window', () => expect(isOpenNow(hours, at(1, 12))).toBe(true));
  it('closed day', () => expect(isOpenNow(hours, at(0, 12))).toBe(false));
  it('closed between split ranges', () => expect(isOpenNow(hours, at(3, 15))).toBe(false));
  it('open in second split range', () => expect(isOpenNow(hours, at(3, 18))).toBe(true));
  it('overnight still open after midnight (Sunday 1:00 from Sat range)', () =>
    expect(isOpenNow(hours, at(0, 1))).toBe(true));
  it('overnight closed after close', () => expect(isOpenNow(hours, at(0, 2))).toBe(false));
  it('null hours → false', () => expect(isOpenNow(null, at(1, 12))).toBe(false));
});

describe('openStatusLabel', () => {
  it('shows closing time', () => expect(openStatusLabel(hours, at(1, 12))).toEqual({ open: true, label: 'Open · closes 10:00 PM' }));
  it('closed', () => expect(openStatusLabel(hours, at(0, 12))).toEqual({ open: false, label: 'Closed' }));
});
```

- [ ] **Step 2b: Run `npx vitest run shared` → FAIL (module missing).**

- [ ] **Step 4: implement** — `shared/openNow.ts`:

```ts
import type { Hours, HoursRange } from './types';

const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmt = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
};

function activeRange(hours: Hours, now: Date): HoursRange | null {
  const day = now.getDay();
  const mins = now.getHours() * 60 + now.getMinutes();
  for (const r of hours[day] ?? []) {
    const o = toMin(r.open), c = toMin(r.close);
    if (c > o ? mins >= o && mins < c : mins >= o) return r;
  }
  for (const r of hours[(day + 6) % 7] ?? []) {           // yesterday's overnight tail
    if (toMin(r.close) < toMin(r.open) && mins < toMin(r.close)) return r;
  }
  return null;
}

export function isOpenNow(hours: Hours | null, now: Date = new Date()): boolean {
  return !!hours && activeRange(hours, now) !== null;
}

export function openStatusLabel(hours: Hours | null, now: Date = new Date()): { open: boolean; label: string } {
  if (!hours) return { open: false, label: 'Hours unavailable' };
  const r = activeRange(hours, now);
  return r ? { open: true, label: `Open · closes ${fmt(r.close)}` } : { open: false, label: 'Closed' };
}
```

- [ ] **Step 5: Run `npx vitest run shared` → all PASS.**
- [ ] **Step 6: Commit** — `git commit -am "feat: shared kosher domain constants, types, open-now logic"` (add new files first).

### Task 3: Database layer

**Files:** Create `server/db/schema.ts`, `server/db/init.ts`, `server/db/index.ts`, `server/db/mappers.ts`, `server/__tests__/db.test.ts`.

- [ ] **Step 1: drizzle schema** — `server/db/schema.ts`:

```ts
import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const agencies = sqliteTable('agencies', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  shortName: text('short_name'),
  website: text('website'),
  symbolPath: text('symbol_path'),
  trustLevel: integer('trust_level'),
  trustNote: text('trust_note'),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
});

export const restaurants = sqliteTable('restaurants', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  kosherCategory: text('kosher_category').notNull(),
  formality: integer('formality').notNull().default(3),
  priceLevel: integer('price_level'),
  agencyId: integer('agency_id').references(() => agencies.id),
  kosherAttributes: text('kosher_attributes').notNull().default('[]'),
  cuisines: text('cuisines').notNull().default('[]'),
  address: text('address'), city: text('city'), state: text('state'), zip: text('zip'),
  lat: real('lat').notNull(), lng: real('lng').notNull(),
  phone: text('phone'), website: text('website'),
  hours: text('hours'),
  googlePlaceId: text('google_place_id'),
  googleMapsUrl: text('google_maps_url'),
  googleRating: real('google_rating'),
  googleReviewCount: integer('google_review_count'),
  deliveryLinks: text('delivery_links').notNull().default('{}'),
  status: text('status').notNull().default('draft'),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
});

export const restaurantPhotos = sqliteTable('restaurant_photos', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  restaurantId: integer('restaurant_id').notNull().references(() => restaurants.id),
  filePath: text('file_path').notNull(),
  source: text('source').notNull().default('upload'),
  attribution: text('attribution'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const restaurantReviews = sqliteTable('restaurant_reviews', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  restaurantId: integer('restaurant_id').notNull().references(() => restaurants.id),
  authorName: text('author_name').notNull(),
  rating: integer('rating').notNull(),
  text: text('text').notNull().default(''),
  reviewTime: text('review_time').notNull().default(''),
});

export const suggestions = sqliteTable('suggestions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  googleUrl: text('google_url').notNull(),
  note: text('note'),
  submitterName: text('submitter_name'),
  submitterContact: text('submitter_contact'),
  status: text('status').notNull().default('pending'),
  restaurantId: integer('restaurant_id'),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
```

- [ ] **Step 2: init + factory** — `server/db/init.ts` exports `INIT_SQL` — raw `CREATE TABLE IF NOT EXISTS` statements that exactly mirror the schema above (every column, same names/defaults; suggestions/settings included). `server/db/index.ts`:

```ts
import Database from 'better-sqlite3';
import { drizzle, BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';
import { INIT_SQL } from './init';

export type DB = BetterSQLite3Database<typeof schema>;

export function createDb(dbPath: string): DB {
  const sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.exec(INIT_SQL);
  return drizzle(sqlite, { schema });
}
```

- [ ] **Step 3: mappers** — `server/db/mappers.ts`: `rowToRestaurant(row, agency, photos, reviews?)` parses `kosherAttributes`, `cuisines`, `hours`, `deliveryLinks` JSON text into the `Restaurant` shape from `shared/types`; `agencyPublic(agency, showTrust)` strips `trustLevel`/`trustNote` when `showTrust` is false; `slugify(name)` lowercases, strips non-alphanumerics to `-`; `uniqueSlug(db, name)` appends `-2`, `-3`… on collision.

- [ ] **Step 4: test** — `server/__tests__/db.test.ts`: `createDb(':memory:')`, insert an agency + restaurant (drizzle `insert`), read back via mapper, assert JSON round-trip of attributes/cuisines/hours and unique slug generation (`uniqueSlug` returns `kosher-spot-2` when `kosher-spot` exists). Run `npx vitest run server/__tests__/db.test.ts` → PASS.

- [ ] **Step 5: Commit** — `git commit -m "feat: sqlite schema, db factory, mappers"`.

### Task 4: App wiring, config, auth

**Files:** Modify `server/app.ts`; create `server/auth.ts`, `server/__tests__/auth.test.ts`.

- [ ] **Step 1: failing tests** — `server/__tests__/auth.test.ts` (supertest against `buildApp` with temp dirs + `process.env.ADMIN_PASSWORD = 'pw123'`): `GET /api/config` → 200 `{ mapboxToken: null|string, showTrustPublic: false }`; `GET /api/admin/session` → `{ admin: false }`; `POST /api/admin/login {password:'wrong'}` → 401; login with `pw123` → 200 and subsequent `GET /api/admin/session` with the cookie → `{ admin: true }`; `POST /api/admin/logout` clears it; any `/api/admin/*` data route without cookie → 401.

- [ ] **Step 2: implement** — `server/auth.ts`:

```ts
import { Router, type RequestHandler } from 'express';
import cookieSession from 'cookie-session';
import { timingSafeEqual } from 'node:crypto';

export const sessionMiddleware = () => cookieSession({
  name: 'kg_session',
  secret: process.env.SESSION_SECRET || 'dev-secret',
  maxAge: 1000 * 60 * 60 * 24 * 7,
  sameSite: 'lax',
});

export const requireAdmin: RequestHandler = (req, res, next) =>
  req.session?.admin ? next() : res.status(401).json({ error: 'Unauthorized' });

const safeEqual = (a: string, b: string) => {
  const ab = Buffer.from(a), bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
};

export function authRoutes() {
  const r = Router();
  r.post('/login', (req, res) => {
    const expected = process.env.ADMIN_PASSWORD;
    if (!expected) return res.status(500).json({ error: 'ADMIN_PASSWORD not configured' });
    if (typeof req.body?.password !== 'string' || !safeEqual(req.body.password, expected))
      return res.status(401).json({ error: 'Wrong password' });
    req.session!.admin = true;
    res.json({ admin: true });
  });
  r.post('/logout', (req, res) => { req.session = null; res.json({ admin: false }); });
  r.get('/session', (req, res) => res.json({ admin: !!req.session?.admin }));
  return r;
}
```

Update `server/app.ts` to: create db via `createDb(opts.dbPath)` and attach to `app.locals.db`; apply `sessionMiddleware()`; mount `authRoutes()` at `/api/admin`; add `GET /api/config` reading `MAPBOX_TOKEN` env (empty → null) and `show_trust_public` from settings table (default `false`); add a JSON 500 error handler; export the `db` on the returned app (`app.locals.db`). Add `declare module 'express-session'`-style typing: a `server/types.d.ts` augmenting `CookieSessionInterfaces.CookieSessionObject` with `admin?: boolean`.

- [ ] **Step 3: run tests → PASS; Step 4: Commit** `"feat: sessions, admin auth, public config endpoint"`.

### Task 5: Public restaurants + suggestions APIs

**Files:** Create `server/routes/restaurants.ts`, `server/routes/suggestions.ts`, `server/__tests__/publicApi.test.ts`; modify `server/app.ts` (mount routes).

- [ ] **Step 1: failing tests** — seed an in-memory db (insert helper in the test file: two live restaurants — meat/steakhouse/formality 5 and dairy/pizza/formality 2 with distinct agencies — plus one draft):
  - `GET /api/restaurants` → only the 2 live, each with `agency` object and `photos` array.
  - `?category=meat` → 1; `?cuisine=pizza` → 1; `?formality=2` → 1; `?agency=<id>` → 1; `?price=1,2` → matches priceLevel ∈ {1,2}; `?attrs=Glatt` → restaurants whose JSON array contains Glatt; `?q=stea` matches name/cuisine label.
  - Trust hidden: agency objects have `trustLevel: null` when `show_trust_public` is false; flipping the setting row to `"true"` exposes it.
  - `GET /api/restaurants/<liveSlug>` → 200 with `reviews`; `<draftSlug>` → 404; same draft slug with admin cookie → 200 with `status: 'draft'`.
  - `POST /api/suggestions` valid Google URL → 201; non-Google URL → 400.

- [ ] **Step 2: implement `restaurants.ts`** — `restaurantsRoutes(db)` Router. List: query all restaurants with status `live` (or any status if `req.session?.admin` and `?all=1`), join agencies, photos (first 1 for list), apply filters in JS (dataset is small; fine for SQLite phase): category exact, `cuisines` JSON contains, formality exact, agencyId, priceLevel in set, every `attrs` item ∈ kosherAttributes, `q` lowercase substring of name or any cuisine label. Respect trust visibility via `agencyPublic`. Detail: by slug, include all photos sorted, reviews, full agency; 404 for non-live unless admin.

- [ ] **Step 3: implement `suggestions.ts`** — zod schema `{ googleUrl: string url, note?, submitterName?, submitterContact? }`; reject unless hostname matches `/(^|\.)google\.[a-z.]+$|(^|\.)goo\.gl$|maps\.app\.goo\.gl$/`; `express-rate-limit` 10/hour keyed by IP; insert with status `pending`; 201 `{ id }`.

- [ ] **Step 4: mount in `app.ts`, run `npx vitest run` → PASS; Step 5: Commit** `"feat: public restaurants and suggestions APIs"`.

### Task 6: Google URL parser

**Files:** Create `server/google/urlParser.ts`, `server/__tests__/urlParser.test.ts`.

- [ ] **Step 1: failing tests** covering real-world URL shapes:

```ts
import { describe, expect, it } from 'vitest';
import { extractFromUrl, isShortGoogleUrl } from '../google/urlParser';

describe('extractFromUrl', () => {
  it('query_place_id', () => {
    expect(extractFromUrl('https://www.google.com/maps/search/?api=1&query=A&query_place_id=ChIJabc123_-X').placeId)
      .toBe('ChIJabc123_-X');
  });
  it('place_id: param', () => {
    expect(extractFromUrl('https://maps.google.com/?place_id:ChIJxyz').placeId).toBe('ChIJxyz');
  });
  it('!19s segment', () => {
    expect(extractFromUrl('https://www.google.com/maps/place/Foo/@40.1,-73.9,17z/data=!3m1!4b1!4m6!3m5!1s0xabc:0xdef!8m2!3d40.1!4d-73.9!19sChIJN1t_tDeu#here').placeId)
      .toBe('ChIJN1t_tDeu');
  });
  it('name and coords from /place/ URL', () => {
    const r = extractFromUrl('https://www.google.com/maps/place/Reserve+Cut+Steakhouse/@40.7055,-74.0134,17z/');
    expect(r.name).toBe('Reserve Cut Steakhouse');
    expect(r.lat).toBeCloseTo(40.7055); expect(r.lng).toBeCloseTo(-74.0134);
  });
  it('short links flagged', () => {
    expect(isShortGoogleUrl('https://maps.app.goo.gl/AbCd123')).toBe(true);
    expect(isShortGoogleUrl('https://www.google.com/maps/place/X')).toBe(false);
  });
});
```

- [ ] **Step 2: implement** — `urlParser.ts`:

```ts
export interface UrlExtract { placeId?: string; name?: string; lat?: number; lng?: number }

export const isShortGoogleUrl = (url: string) => {
  try { const h = new URL(url).hostname; return h === 'maps.app.goo.gl' || h === 'goo.gl'; }
  catch { return false; }
};

export function extractFromUrl(url: string): UrlExtract {
  const out: UrlExtract = {};
  const dec = decodeURIComponent(url);
  const pid = dec.match(/query_place_id=([A-Za-z0-9_-]+)/) ?? dec.match(/place_id[:=]([A-Za-z0-9_-]+)/) ?? dec.match(/!19s(ChIJ[A-Za-z0-9_-]+)/);
  if (pid) out.placeId = pid[1];
  const name = dec.match(/\/place\/([^/@]+)/);
  if (name) out.name = name[1].replace(/\+/g, ' ').trim();
  const at = dec.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (at) { out.lat = Number(at[1]); out.lng = Number(at[2]); }
  return out;
}

// Follows redirects of maps.app.goo.gl links without downloading the page body.
export async function resolveShortUrl(url: string, fetchFn: typeof fetch = fetch): Promise<string> {
  let current = url;
  for (let i = 0; i < 4; i++) {
    const res = await fetchFn(current, { method: 'GET', redirect: 'manual' });
    const loc = res.headers.get('location');
    if (!loc) return current;
    current = new URL(loc, current).toString();
    if (!isShortGoogleUrl(current)) return current;
  }
  return current;
}
```

(Also add a test for `resolveShortUrl` using a stub `fetchFn` returning a `location` header once, then none.)

- [ ] **Step 3: run → PASS; Step 4: Commit** `"feat: google maps url parser"`.

### Task 7: Google Places service

**Files:** Create `server/google/places.ts`, `server/__tests__/places.test.ts`.

- [ ] **Step 1: failing tests** — with injected fake `fetchFn`: `findPlaceId({name,lat,lng})` calls Find Place From Text and returns first candidate `place_id`; `fetchPlaceDetails(placeId)` maps a canned Places Details JSON (fixture object inline in the test: periods incl. an overnight Saturday period and a closed Sunday, address_components, photos with `html_attributions`, reviews) into `ImportPreview` — assert hours[0] is `[]`, hours[6] is `[{open:'21:00',close:'01:30'}]`, city/state/zip parsed, photo attributions stripped of HTML tags; missing API key → throws `PlacesError('GOOGLE_PLACES_API_KEY is not set…')`; non-OK Google status (e.g. `REQUEST_DENIED`) → throws with Google's `error_message`.

- [ ] **Step 2: implement** — `places.ts`:

```ts
import type { Hours } from '../../shared/types';
import type { ImportPreview } from '../../shared/types';

export class PlacesError extends Error {}
const BASE = 'https://maps.googleapis.com/maps/api/place';
const key = () => {
  const k = process.env.GOOGLE_PLACES_API_KEY;
  if (!k) throw new PlacesError('GOOGLE_PLACES_API_KEY is not set. Add it to your .env file (see .env.example).');
  return k;
};

async function googleJson(url: string, fetchFn: typeof fetch) {
  const res = await fetchFn(url);
  const json: any = await res.json();
  if (json.status && json.status !== 'OK' && json.status !== 'ZERO_RESULTS')
    throw new PlacesError(json.error_message || `Google Places error: ${json.status}`);
  return json;
}

export async function findPlaceId(q: { name?: string; lat?: number; lng?: number }, fetchFn: typeof fetch = fetch): Promise<string | null> {
  if (!q.name) return null;
  const params = new URLSearchParams({ input: q.name, inputtype: 'textquery', fields: 'place_id', key: key() });
  if (q.lat != null && q.lng != null) params.set('locationbias', `point:${q.lat},${q.lng}`);
  const json = await googleJson(`${BASE}/findplacefromtext/json?${params}`, fetchFn);
  return json.candidates?.[0]?.place_id ?? null;
}

const DETAIL_FIELDS = 'place_id,name,formatted_address,address_components,geometry/location,formatted_phone_number,website,opening_hours/periods,price_level,rating,user_ratings_total,reviews,photos,url';

function periodsToHours(periods: any[] | undefined): Hours | null {
  if (!periods?.length) return null;
  const hours: Hours = [[], [], [], [], [], [], []];
  const t = (s: string) => `${s.slice(0, 2)}:${s.slice(2)}`;
  for (const p of periods) {
    if (!p.open) continue;
    if (!p.close) return [[{ open: '00:00', close: '23:59' }], ...hours.slice(1)] as Hours; // 24/7 sentinel
    hours[p.open.day].push({ open: t(p.open.time), close: t(p.close.time) });
  }
  return hours;
}

const comp = (comps: any[], type: string, short = false) =>
  comps?.find((c: any) => c.types.includes(type))?.[short ? 'short_name' : 'long_name'] ?? null;
const stripTags = (s: string | undefined) => s?.replace(/<[^>]+>/g, '') ?? null;

export async function fetchPlaceDetails(placeId: string, fetchFn: typeof fetch = fetch): Promise<ImportPreview> {
  const params = new URLSearchParams({ place_id: placeId, fields: DETAIL_FIELDS, key: key() });
  const { result: r } = await googleJson(`${BASE}/details/json?${params}`, fetchFn);
  if (!r) throw new PlacesError('Place not found on Google.');
  const comps = r.address_components ?? [];
  const streetNo = comp(comps, 'street_number'), route = comp(comps, 'route');
  return {
    placeId: r.place_id, name: r.name,
    address: streetNo && route ? `${streetNo} ${route}` : route ?? r.formatted_address ?? null,
    city: comp(comps, 'locality') ?? comp(comps, 'sublocality') ?? comp(comps, 'neighborhood'),
    state: comp(comps, 'administrative_area_level_1', true), zip: comp(comps, 'postal_code'),
    lat: r.geometry.location.lat, lng: r.geometry.location.lng,
    phone: r.formatted_phone_number ?? null, website: r.website ?? null,
    hours: periodsToHours(r.opening_hours?.periods), priceLevel: r.price_level ?? null,
    rating: r.rating ?? null, reviewCount: r.user_ratings_total ?? null,
    googleMapsUrl: r.url ?? `https://www.google.com/maps/place/?q=place_id:${r.place_id}`,
    reviews: (r.reviews ?? []).slice(0, 8).map((v: any) => ({
      authorName: v.author_name, rating: v.rating, text: v.text ?? '',
      reviewTime: v.relative_time_description ?? '',
    })),
    photos: (r.photos ?? []).slice(0, 10).map((p: any) => ({
      photoReference: p.photo_reference, attribution: stripTags(p.html_attributions?.[0]),
    })),
  };
}

export async function downloadPhoto(photoReference: string, destPath: string, fetchFn: typeof fetch = fetch): Promise<void> {
  const params = new URLSearchParams({ photo_reference: photoReference, maxwidth: '1400', key: key() });
  const res = await fetchFn(`${BASE}/photo?${params}`);
  if (!res.ok) throw new PlacesError(`Photo download failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  const { writeFile, mkdir } = await import('node:fs/promises');
  await mkdir(require('node:path').dirname(destPath), { recursive: true }); // use top-level imports in real file
  await writeFile(destPath, buf);
}
```

(Real file uses top-level `import path from 'node:path'` and `import { mkdir, writeFile } from 'node:fs/promises'` — no `require`.)

- [ ] **Step 3: run → PASS; Step 4: Commit** `"feat: google places details service with photo download"`.

### Task 8: Admin API

**Files:** Create `server/routes/admin.ts`, `server/__tests__/adminApi.test.ts`; modify `server/app.ts` (mount under `/api/admin` behind `requireAdmin`, pass `uploadsDir`).

All routes behind `requireAdmin`. Endpoints:

| Method/path | Behavior |
|---|---|
| `GET /suggestions` | all, newest first |
| `PATCH /suggestions/:id` | `{status: 'rejected'}` or `{status:'imported', restaurantId}` |
| `POST /import/preview` | `{url}` → resolve short URL → `extractFromUrl` → placeId or `findPlaceId` fallback → `fetchPlaceDetails` → `ImportPreview`. `PlacesError` → 422 `{error: message}`; unresolvable → 422 `"Couldn't identify a place in that link…"` |
| `GET /restaurants` | all statuses, list shape |
| `POST /restaurants` | zod-validated full payload + optional `photoReferences: {photoReference, attribution}[]` and `googleReviews` array; creates row (uniqueSlug), inserts reviews, downloads each photo to `uploads/restaurants/<id>/<i>.jpg` (failures collected, non-fatal) → 201 full restaurant + `photoErrors` |
| `PUT /restaurants/:id` | update all editable fields, bump `updatedAt` |
| `PATCH /restaurants/:id/status` | `{status}` ∈ draft/live/deactivated |
| `DELETE /restaurants/:id` | delete row + photos rows + reviews + files |
| `POST /restaurants/:id/photos` | multer single image upload (5 MB max, image mimetypes) → photo row |
| `PATCH /photos/:id` | `{sortOrder}` |
| `DELETE /photos/:id` | remove row + file |
| `GET /agencies` `POST /agencies` `PUT /agencies/:id` `DELETE /agencies/:id` | CRUD; POST/PUT accept multipart with optional `symbol` image → `uploads/agencies/<id>.<ext>` |
| `GET /settings` `PUT /settings` | `{showTrustPublic: boolean}` ⇄ settings row `show_trust_public` |

- [ ] **Step 1: failing tests** — `adminApi.test.ts`: 401 without session for every group; with session: create agency (JSON, no file) → list; create restaurant with `photoReferences: []` → 201, slug generated; PATCH status to `live` then public `GET /api/restaurants` shows it; import/preview with a stubbed places module (use `vi.mock('../google/places')`) returns mapped preview and 422 when `PlacesError` thrown; suggestion reject flow; settings round-trip flips trust visibility on public API.
- [ ] **Step 2: implement** `admin.ts` per the table — single `adminRoutes(db, uploadsDir)` Router; multer `diskStorage` writing into `uploadsDir`; zod `restaurantInput` schema mirroring `Restaurant` editable fields (name, kosherCategory enum, formality 1–5, priceLevel 1–4 nullable, agencyId nullable, kosherAttributes string[], cuisines min 1, address/city/state/zip/phone/website/description nullable, lat/lng numbers, hours nullable, googlePlaceId/googleMapsUrl nullable, deliveryLinks object, status enum, googleRating/googleReviewCount nullable).
- [ ] **Step 3: run full suite `npx vitest run` → PASS; Step 4: Commit** `"feat: admin api — import pipeline, restaurant/agency CRUD, settings"`.

### Task 9: Seed script

**Files:** Create `server/seed.ts`, `server/seedData.ts`.

- [ ] **Step 1:** `server/seedData.ts` exports `SEED_AGENCIES` (OU, OK Kosher, Star-K, Kof-K, CRC, Vaad of the Five Towns — trustLevel null, trustNote null) and `SEED_RESTAURANTS`: 12 entries spanning the spec's range — fine-dining steakhouse (Manhattan), trendy sushi (Five Towns), casual Israeli grill (Queens), pizza (Brooklyn), bagels (Teaneck), dairy café (Monsey), Chinese takeout (Lakewood), deli (Upper West Side), burger grab & go (Brooklyn), grocery takeout counter (Five Towns), ice cream (Queens), BBQ smokehouse (NJ) — each with invented-but-plausible names, real-ish coords in those areas, varied hours (Friday short, Saturday closed or motzei-Shabbos opening, one overnight), attributes, price levels, descriptions, `status: 'live'`.
- [ ] **Step 2:** `server/seed.ts`: opens `data/kosher-grid.db` via `createDb`, idempotently wipes + reinserts seed rows, and for each restaurant writes 2 SVG placeholder photos to `uploads/restaurants/<id>/` — generated inline: 1200×800 SVG, category-tinted gradient background, big cuisine glyph centered, restaurant name in Sora — inserts photo rows (`source: 'upload'`). Log a summary table.
- [ ] **Step 3:** Run `npm run seed` → prints 12 restaurants / 6 agencies; `curl localhost:3001/api/restaurants | head` shows data. **Step 4: Commit** `"feat: seed data with placeholder photos"`.

### Task 10: Client foundation

**Files:** Modify `client/src/App.tsx`, `client/src/index.css`; create `client/src/lib/api.ts`, `client/src/lib/filters.ts`, `client/src/components/Header.tsx`, `client/src/components/KosherBadge.tsx`, `client/src/components/ViewToggle.tsx`.

- [ ] **Step 1: api lib** — `client/src/lib/api.ts`:

```ts
import { useEffect, useState } from 'react';
import type { AppConfig, Restaurant, Agency } from '../../../shared/types';

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `Request failed (${res.status})`);
  return res.json();
}

export function useFetch<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  useEffect(() => {
    if (!path) return;
    let live = true;
    setLoading(true);
    api<T>(path).then(d => live && (setData(d), setError(null)))
      .catch(e => live && setError(e.message))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [path]);
  return { data, error, loading };
}

export const useConfig = () => useFetch<AppConfig>('/api/config');
export type { Restaurant, Agency };
```

- [ ] **Step 2: filters lib** — `client/src/lib/filters.ts`: `Filters` interface `{ category?, cuisine?, agency?, formality?, price?: number[], attrs?: string[], q?, openNow?: boolean }`; `filtersFromParams(sp: URLSearchParams)` and `filtersToQuery(f)` (server query string, excluding `openNow` which is applied client-side via `isOpenNow`); `countActive(f)`.

- [ ] **Step 3: shell components** —
  - `KosherBadge.tsx`: `({category, size})` pill with `bg-{meat|dairy|pareve}-tint text-{...} ` and a dot; uses `CATEGORY_LABEL`.
  - `ViewToggle.tsx`: segmented control `Grid | Split | Map` (icons + labels, saffron active state), `value/onChange` props, hidden on `<md` (mobile uses its own floating toggle).
  - `Header.tsx`: sticky white header, logo (saffron grid glyph ◼◼ + "Kosher Grid" in Sora bold, ink), search input (controlled, updates `q` filter on submit), "Suggest a Spot" saffron button, `ViewToggle` slot.
  - `App.tsx`: routes `/` → Browse, `/restaurant/:slug` → Detail, `/admin/*` → AdminLayout. Browse/Detail render inside a fragment with `Header` (Browse passes toggle props; Detail hides it).

- [ ] **Step 4:** `npm run build` → compiles clean. **Step 5: Commit** `"feat: client shell — routing, api hooks, header, view toggle"`.

### Task 11: Browse page (cards + map + 3 views)

**Files:** Create `client/src/pages/Browse.tsx`, `client/src/components/RestaurantCard.tsx`, `client/src/components/FilterBar.tsx`, `client/src/components/MapPanel.tsx`.

- [ ] **Step 1: RestaurantCard** — link to `/restaurant/{slug}`; rounded-2xl overflow-hidden shadow-card hover:shadow-cardHover hover:-translate-y-0.5 transition; cover photo (`photos[0]?.filePath` else category-tinted placeholder div with primary cuisine glyph); 4px top stripe in category color; body: name (font-display semibold), `KosherBadge`, agency symbol `<img className="h-5 w-5 rounded object-contain">` + shortName, line with `{glyph} {cuisine label} · {formalityLabel}`, footer row: open status (green dot/gray, from `openStatusLabel`), `'$'.repeat(priceLevel)`, `★ {googleRating}`. Props: `restaurant`, `onHover(id|null)`, `highlighted` (ring-2 ring-saffron when map pin hovered).

- [ ] **Step 2: FilterBar** — horizontal scrollable bar under header: segmented Meat/Dairy/Pareve/All (category-colored active states); popover-style dropdowns (simple absolute-positioned panels, close on outside click) for Cuisine (glyph grid), Hashgacha (agency list from `/api/agencies` public subset returned by `/api/restaurants` — add tiny public `GET /api/agencies` route in this task returning public agency fields), Formality (5 labeled levels), Price ($–$$$$ multi), Attributes (checkbox list from `KOSHER_ATTRIBUTES`); `Open Now` toggle pill; active filter chips with ✕ and "Clear all". All state lives in URL search params via `useSearchParams`.

- [ ] **Step 3: MapPanel** — react-map-gl `Map` (style `mapbox://styles/mapbox/streets-v12`, token from `useConfig`):
  - If no token: render setup card (saffron-tint panel: "Add your free Mapbox token" + 3 steps + code path `.env → MAPBOX_TOKEN`).
  - Markers via `supercluster` (`points` from restaurants; cluster radius 50, maxZoom 16). Cluster marker: ink circle with count. Pin: 38px white circle, 3px ring in `CATEGORY_HEX[category]`, primary-cuisine glyph centered, small triangle tail; `hovered` → scale-125 + saffron ring + z-10.
  - Click pin → `Popup` mini-card (photo, name, badge, open status, "View details" link). Click cluster → zoom in.
  - `onMoveEnd` → if "Search as map moves" checkbox (floating top-left, default on) → `onBoundsChange(bounds)`.
  - `flyTo` fit-bounds to results on first data load.
- [ ] **Step 4: Browse.tsx** — state: `view` (`'grid' | 'split' | 'map'`, default `'split'`, persisted in `sessionStorage`), filters from URL, `bounds`, `hoveredId`, `popupId`. Data: `useFetch` on `/api/restaurants?{filtersToQuery}`; client-side post-filter: `openNow` via `isOpenNow`, bounds containment when bounds set. Layout (desktop): `h-[calc(100vh-7.5rem)]` flex; split → left `w-1/2 overflow-y-auto` cards `grid grid-cols-2 gap-4 p-4` + right `w-1/2` map; grid → full-width `grid-cols-2 md:grid-cols-3 xl:grid-cols-4`; map → map full. Results count + sort (name / rating) row above cards. Empty state (no results: friendly panel + Clear filters). Mobile (`<md`): cards list, fixed bottom-center pill button "Map"/"List" flips views. Loading: 6 skeleton cards (animate-pulse).
- [ ] **Step 5:** `npm run build`; `npm run dev`, manual smoke: `curl` API up, open browser later in verification task. **Step 6: Commit** `"feat: browse page — split/grid/map views, filters, clustered cuisine pins"`.

### Task 12: Detail page

**Files:** Create `client/src/pages/Detail.tsx`, `client/src/components/HoursTable.tsx`, `client/src/components/Gallery.tsx`.

- [ ] **Step 1: Gallery** — hero layout: big photo left, 2×2 thumbs right (Zillow-style), "+N photos" overlay; click → fullscreen lightbox (fixed inset-0 black/90, arrows, Esc/✕, photo attribution caption when present).
- [ ] **Step 2: HoursTable** — 7 rows Sun–Sat from `Hours`, today bolded + saffron-tint background, ranges formatted 12-hour, "Closed" for empty days; header shows live `openStatusLabel` (green/red dot).
- [ ] **Step 3: Detail.tsx** — `useFetch` on `/api/restaurants/{slug}`; 404 → friendly "not found" panel. Layout: breadcrumb back link; Gallery; title row (name h1, KosherBadge, attribute chips wrap); meta row (cuisine glyph chips, formality label with level dots ●●●○○, price, ★ rating + count); two-column body: left = description, HoursTable, reviews list (author, ★, text, relative time, "from Google" caption); right sticky card = agency block (symbol img, name, website link, trust badge `Trust: {level}/5` + note **only when `config.showTrustPublic`**), address + phone (tel:) + website, action buttons — "Open in Google Maps" (ink outline, ↗) always when `googleMapsUrl`, "Order on UberEats" (black pill) only when `deliveryLinks.ubereats` — and a 220px mini `Map` with the single pin (reuse pin markup from MapPanel; extract `CuisinePin` component into MapPanel exports). Draft/deactivated + admin session → amber banner "This listing is {status} — only admins can see it."
- [ ] **Step 4:** build clean; **Step 5: Commit** `"feat: restaurant detail page"`.

### Task 13: Suggest modal

**Files:** Create `client/src/components/SuggestModal.tsx`; modify `Header.tsx`, `Browse.tsx`.

- [ ] **Step 1:** Modal (fixed overlay, centered card, close ✕/Esc/backdrop): explainer line ("Know a kosher spot we're missing? Paste its Google Maps link."), URL input with inline validation (must contain google/goo.gl host), optional note textarea, optional name/contact inputs, submit → `POST /api/suggestions`; success state (✓ icon, "Thanks! Our admin will review it."); API error shown inline (incl. rate-limit message). Open it from the Header button (state lifted to App via context or simple prop drilling from a `useState` in App).
- [ ] **Step 2:** build; **Step 3: Commit** `"feat: suggest-a-spot flow"`.

### Task 14: Admin UI

**Files:** Create `client/src/admin/AdminLayout.tsx`, `Login.tsx`, `Dashboard.tsx`, `RestaurantEditor.tsx`, `Agencies.tsx`.

- [ ] **Step 1: AdminLayout + Login** — `AdminLayout`: checks `GET /api/admin/session`; not admin → `Login` (centered card, password field, error on 401); admin → ink-colored sidebar (Dashboard / Restaurants / Agencies / Settings link list, logout) + `<Outlet/>`. Routes inside App: `/admin` → Dashboard, `/admin/restaurants/new` and `/admin/restaurants/:id` → RestaurantEditor, `/admin/agencies` → Agencies.
- [ ] **Step 2: Dashboard** — top: **Suggestions queue** (pending first): each row shows URL (truncated, external-link), note, submitter, date, buttons **Import** (→ `/admin/restaurants/new?url=…&suggestionId=…`) and **Reject**. Below: **Restaurants table**: thumbnail, name, category badge, agency, status pill, live/deactivate toggle (PATCH status), Edit link, Delete (confirm). "Add manually" + "Import from link" (prompt-style input → editor) buttons.
- [ ] **Step 3: RestaurantEditor** — the heart of admin. If `?url=` present: on mount call `POST /api/admin/import/preview`; spinner "Fetching from Google…"; error → red panel with the server message (key missing / bad link) and a "fill in manually instead" fallback. Form sections:
  1. **Basics**: name, description, status (draft/live/deactivated radio pills).
  2. **Kosher**: category (3 big color buttons), agency select (+ "manage agencies" link), attributes checkbox grid, formality (5 radio cards with labels+blurbs), price level.
  3. **Cuisines**: multi-select chip grid; first selected = primary (drag not needed — show "primary" tag on first, click order defines order).
  4. **Location & contact**: address/city/state/zip, lat/lng (numeric), phone, website.
  5. **Hours**: per-day range editors (add/remove range rows, time inputs), prefilled from import.
  6. **Photos**: import mode → Google photo picker (checkbox grid of `https://…` previews? Google photo previews require the API key client-side — instead show numbered placeholders with attribution text and "will download N photos on save"); edit mode → existing photos grid (drag-less reorder via ▲▼ sortOrder buttons, delete) + file-input upload.
  7. **Links**: googleMapsUrl, UberEats URL.
  Save → POST (create, with `photoReferences` + `googleReviews` from the preview) or PUT (update); on create from suggestion → PATCH suggestion `{status:'imported', restaurantId}`. Show `photoErrors` if returned.
- [ ] **Step 4: Agencies** — table (symbol thumb, name, short name, trust level stars 1–5 selector, trust note inline-edit, website) + add/edit form with file input for symbol (multipart POST/PUT) and delete (blocked with message if in use). Settings block at bottom: toggle **"Show trust levels to the public"** → `PUT /api/admin/settings`.
- [ ] **Step 5:** build clean; **Step 6: Commit** `"feat: admin ui — dashboard, import editor, agencies & trust settings"`.

### Task 15: README + polish + full verification

**Files:** Create `README.md`; modify anything verification shakes out.

- [ ] **Step 1: README** — what it is, screenshot placeholder, **Setup** (`npm install`, `cp .env.example .env`, where to get Mapbox token + Google Places key, `npm run seed`, `npm run dev`), admin guide (login, import flow, agencies/trust), **Supabase migration notes** (Drizzle → postgres-js, uploads → Storage, env changes).
- [ ] **Step 2:** `npm test` → full suite PASS; `npm run build` → clean.
- [ ] **Step 3: Playwright pass (webapp-testing skill)** with seeded data: browse loads in split view with 2-abreast cards; toggle to grid (cols expand) and map (full map or setup panel if no token); category filter narrows; Open Now toggles; card → detail page renders hours/badges/buttons; suggest modal submits; `/admin` login works; import editor opens in manual mode; agency trust hidden on public detail page by default. Screenshot each major state.
- [ ] **Step 4:** Fix anything found, re-run, **Commit** `"docs: readme + verification fixes"`.

---

## Self-review notes

- **Spec coverage:** view toggle/default split (T11), 2-abreast cards (T11), detail page (T12), suggest flow (T5/T13), import pipeline w/ short links (T6–T8, T14), photos from Google + uploads (T7/T8/T14), agency symbols + trust + visibility toggle (T8/T14, public gating T5), formality (T2), cuisine pins (T11), filters incl. Open Now (T11), UberEats/Google buttons (T12), draft/live/deactivate (T8/T5), Mapbox-token placeholder (T11), seed (T9), errors (T7/T8/T14), README/migration (T15). No gaps found.
- **Type consistency:** `Hours = HoursRange[][]` everywhere; `Restaurant` camelCase API shape defined once in `shared/types.ts`; `createDb`, `buildApp({dbPath, uploadsDir})`, `extractFromUrl`, `resolveShortUrl`, `findPlaceId`, `fetchPlaceDetails`, `downloadPhoto` signatures match between definition and use.
- **Placeholders:** descriptive build steps for straightforward JSX are intentionally spec-style (exact content lists) rather than full listings; all logic-bearing code (parsers, mapping, auth, hours) is written out.
