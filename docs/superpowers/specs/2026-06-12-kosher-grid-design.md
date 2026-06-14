# Kosher Grid — Design Spec

**Date:** 2026-06-12
**Status:** Approved by owner
**Goal:** A Zillow-style web app for browsing kosher restaurants and food spots (NY/NJ metro to start), with a Google-Places-powered admin import pipeline, running fully locally with a clear migration path to Supabase.

---

## 1. Product overview

One main browse page, split between an interactive map and listing cards, like Zillow:

- **View toggle:** Grid | Split | Map. **Split is the default.** In split view cards are two abreast beside the map; full grid expands to a responsive multi-column layout; full map maximizes the map.
- Every listing has its own **detail page** at `/restaurant/:slug`.
- Visitors can **suggest** a place by pasting a Google Maps link.
- The **admin** (password-protected) imports suggestions via the Google Places API, edits all fields, uploads images, and controls listing status (**draft / live / deactivated**). Admin has full control over every field after import.

## 2. Kosher domain model

### 2.1 Kosher category (primary, color-coded everywhere)
- **Meat (Fleishig)** — red/burgundy
- **Dairy (Chalavi)** — blue
- **Pareve** — green

The category color appears on card stripes/badges, map pin rings, and detail-page badges.

### 2.2 Certification agencies (Hashgacha)
Separate `agencies` table managed by admin:
- Name (e.g., OU, OK, Star-K, Kof-K, CRC, Vaad of the Five Towns, or an individual rabbi)
- Acronym/short name, website
- **Symbol image** uploaded by admin; rendered as a small thumbnail on cards and detail pages
- **Trust level 1–5** + short explanation text, assigned by admin
- A global admin setting toggles whether trust levels are **visible to the public or admin-only** (default: hidden)
- A restaurant references one agency (nullable — "certification unverified" state shows a neutral badge)

### 2.3 Kosher attributes (multi-select chips, filterable)
Glatt, Cholov Yisroel, Cholov Stam, Pas Yisroel, Yoshon, Bishul Yisroel, Mashgiach Temidi, Shomer Shabbos, Open Motzei Shabbos, Kemach Yoshon. Stored as a JSON string array on the restaurant; the canonical list lives in shared constants so client and server agree.

### 2.4 Formality scale (1–5)
1. **Grocery Counter** — takeout counter inside a supermarket
2. **Grab & Go** — pizza shop, bagel store, falafel stand
3. **Casual Sit-Down** — family restaurant, table service
4. **Trendy Bistro** — upscale-casual night out
5. **Fine Dining** — steakhouse / date night

### 2.5 Cuisine types (multi-select; primary cuisine drives the map pin glyph)
Steakhouse, Burgers, Pizza, Bagels & Breakfast, Sushi, Israeli/Middle Eastern, Chinese, Asian Fusion, Deli & Sandwiches, Dairy Café, Fish & Seafood, Italian/Pasta, Mexican, BBQ & Smokehouse, Mediterranean, Chicken & Wings, Poke & Bowls, Bakery, Ice Cream & Desserts, Grocery Takeout. Each has an icon/glyph used inside the map pin and on chips.

## 3. Pages & UX

### 3.1 Browse page `/`
- **Header:** logo, search input (matches name + cuisine), "Suggest a Spot" button, view toggle.
- **Filter bar:** Meat/Dairy/Pareve segmented control; dropdown/chip filters for Cuisine, Agency, Formality, Attributes, Price level ($–$$$$); **Open Now** toggle. Active filters render as removable chips; "Clear all".
- **Map (Mapbox GL via react-map-gl):**
  - Custom pins: colored ring (kosher category) + primary-cuisine glyph; clustering when zoomed out.
  - Click pin → mini-card popup (photo, name, badges, link to detail).
  - Hover sync: hovering a card highlights/pulses its pin and vice versa.
  - "Search this area" behavior: list reflects current map bounds (Zillow-style), with a toggle to disable.
  - Map centered on NY/NJ metro by default; fits bounds to results.
  - If `MAPBOX_TOKEN` is unset, the map panel shows a styled setup card with instructions instead of crashing.
- **Cards:** cover photo with category color stripe, kosher badge, name, agency symbol thumbnail, primary cuisine + formality label, open/closed-now status (computed client-side from hours), price level, Google rating. Two abreast in split view.
- **Responsive:** on mobile, list view with a floating button to flip to full map.

### 3.2 Detail page `/restaurant/:slug`
- Photo gallery (lightbox) of imported Google photos + admin uploads, with Google attribution where required.
- Name, kosher category badge, agency name + symbol (trust level + note if public visibility is on), attribute chips, formality, cuisines, price, description.
- Weekly hours table with live open/closed indicator and "closes at X" hint.
- Phone (tel: link), website link.
- Google rating, review count, and imported reviews (author, rating, text, relative date).
- Mini-map with the restaurant's pin.
- **Action buttons:** "Open in Google Maps" (always, from stored URL), "Order on UberEats" (only when the admin set a link). Schema includes a generic `delivery_links` JSON field so more services can be added later without migration.
- Draft/deactivated listings return 404 for the public but render with a status banner for a logged-in admin.

### 3.3 Suggest flow
Modal or page with: Google Maps URL field (required, validated), optional note, optional submitter name/contact. Creates a `suggestions` row (status `pending`). Friendly success state. Basic spam guard: per-IP rate limit.

### 3.4 Admin `/admin`
- **Login:** single password (from `.env`), bcrypt-compared, signed session cookie.
- **Dashboard:** pending suggestions queue + restaurants table (search, status filter, live/deactivate quick toggle).
- **Import flow:** from a suggestion or by pasting a link directly:
  1. Server resolves the URL (follows `maps.app.goo.gl` redirects; extracts place ID / falls back to Find Place text search using name + coords from the URL).
  2. Server calls Places Details (name, formatted address, geometry, opening hours, phone, website, price level, rating, reviews, photo references) and returns a preview.
  3. Admin sees an **import editor**: Google data pre-filled and editable; photo picker (select which Google photos to download locally, stored in `uploads/` with attribution metadata); manual kosher fields (category, agency, attributes, formality, cuisines, description, UberEats link).
  4. Save as Draft or Live. Suggestion is marked imported (or can be rejected with one click).
- **Restaurant editor:** same form for any existing listing; photo manager (reorder, delete, upload new); full field control.
- **Agencies manager:** CRUD, symbol image upload, trust level + explanation, and the global public-trust-visibility toggle.
- Manual "Add restaurant" without Google is also available (same editor, blank).

## 4. Architecture

```
kosher-grid/
├── client/          Vite + React 18 + TypeScript + Tailwind CSS
│   └── react-map-gl (Mapbox GL JS), react-router, lightweight fetch hooks
├── server/          Express + TypeScript, Drizzle ORM
│   └── SQLite file at data/kosher-grid.db (better-sqlite3 driver)
├── shared/          constants & types (cuisines, attributes, formality, kosher categories)
├── uploads/         restaurant photos + agency symbols (served statically)
└── .env             MAPBOX_TOKEN, GOOGLE_PLACES_API_KEY, ADMIN_PASSWORD, SESSION_SECRET
```

- Dev runs with one command (`npm run dev`) via concurrently; Vite proxies `/api` and `/uploads` to Express.
- All Google API calls are server-side; keys never reach the browser. Mapbox token is exposed to the client via a `/api/config` endpoint (public by nature).
- **Supabase migration path:** Drizzle schema is written portably (text/integer/real, JSON-as-text); swapping to `drizzle-orm/postgres-js` plus moving uploads to Supabase Storage is the documented migration. API routes map 1:1 onto future Supabase RPC/queries.

### 4.1 Database tables
- `restaurants`: id, slug, name, description, kosher_category, formality, price_level, agency_id (FK), kosher_attributes (JSON), cuisines (JSON, first = primary), address, city, state, zip, lat, lng, phone, website, hours (JSON: per-weekday array of open/close ranges), google_place_id, google_maps_url, google_rating, google_review_count, delivery_links (JSON: `{ubereats?: url, ...}`), status (`draft`/`live`/`deactivated`), created_at, updated_at.
- `restaurant_photos`: id, restaurant_id (FK), file_path, source (`google`/`upload`), attribution, sort_order, created_at.
- `restaurant_reviews`: id, restaurant_id (FK), author_name, rating, text, review_time, source (`google`), created_at.
- `agencies`: id, name, short_name, website, symbol_path, trust_level (1–5, nullable), trust_note, created_at.
- `suggestions`: id, google_url, note, submitter_name, submitter_contact, status (`pending`/`imported`/`rejected`), restaurant_id (nullable FK once imported), created_at.
- `settings`: key/value (e.g., `show_trust_public` = `"false"`).

### 4.2 API surface
Public: `GET /api/config`, `GET /api/restaurants` (filters via query params), `GET /api/restaurants/:slug`, `POST /api/suggestions`.
Admin (session-gated): `POST /api/admin/login|logout`, `GET /api/admin/session`, suggestions list/update, `POST /api/admin/import/preview` (URL → Google data), `POST /api/admin/import/photos`, restaurants CRUD + status, photos CRUD, agencies CRUD (multipart symbol upload), settings get/set.

## 5. Error handling
- Unresolvable/invalid Google link → clear message in admin UI, suggestion stays pending.
- Google API key missing/invalid/over quota → human-readable error surfaced in the import editor; nothing crashes.
- Photo download failures are non-fatal: import succeeds, failed photos reported.
- Missing Mapbox token → setup placeholder panel instead of a broken map.
- Public API never leaks draft/deactivated listings or admin-only trust data when hidden.

## 6. Seed data
`npm run seed` creates ~12 realistic NY/NJ-metro sample listings covering the formality range (steakhouse, sushi, pizza, bagels, dairy café, grocery takeout counter…), a set of common agencies (without claiming real trust ratings — neutral placeholders), placeholder photos, and varied hours — so the app demos well before any real import.

## 7. Look & feel
Modern, clean, professional: white surfaces, deep ink-navy text, warm saffron-gold accent, generous whitespace, soft shadows, rounded cards with hover lift, smooth map fly-to transitions. Meat/dairy/pareve color coding (red/blue/green) is the consistent visual language. Typography: a contemporary geometric sans for headings, readable system/sans for body.

## 8. Testing
- **Vitest** (server): Google URL parsing/resolution mapping, Places-response → restaurant mapping, filters on `GET /api/restaurants`, auth gating of admin routes.
- **Manual/automated UI pass** (Playwright via webapp-testing skill): three view modes, filtering, detail page, suggest flow, admin login → import (mocked Google) → publish.

## 9. Out of scope (this phase)
User accounts/favorites, ratings by site users, multi-admin roles, deployment, Supabase migration itself (documented only), additional delivery integrations beyond the generic links field.
