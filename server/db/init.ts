// Bootstrap SQL mirroring server/db/schema.ts exactly. Run on every boot; safe to re-run.
export const INIT_SQL = `
CREATE TABLE IF NOT EXISTS agencies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  short_name TEXT,
  website TEXT,
  symbol_path TEXT,
  trust_level INTEGER,
  trust_note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS restaurants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  kosher_category TEXT NOT NULL,
  formality INTEGER NOT NULL DEFAULT 3,
  price_level INTEGER,
  agency_id INTEGER REFERENCES agencies(id),
  kosher_attributes TEXT NOT NULL DEFAULT '[]',
  cuisines TEXT NOT NULL DEFAULT '[]',
  address TEXT,
  city TEXT,
  state TEXT,
  zip TEXT,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  phone TEXT,
  website TEXT,
  hours TEXT,
  google_place_id TEXT,
  google_maps_url TEXT,
  google_rating REAL,
  google_review_count INTEGER,
  delivery_links TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS restaurant_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  restaurant_id INTEGER NOT NULL REFERENCES restaurants(id),
  file_path TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'upload',
  attribution TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS restaurant_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  restaurant_id INTEGER NOT NULL REFERENCES restaurants(id),
  author_name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  review_time TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  google_url TEXT NOT NULL,
  note TEXT,
  submitter_name TEXT,
  submitter_contact TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  restaurant_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;
