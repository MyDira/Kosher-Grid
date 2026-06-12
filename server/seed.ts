import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import { createDb } from './db';
import { agencies, restaurantPhotos, restaurantReviews, restaurants, suggestions } from './db/schema';
import { slugify } from './db/mappers';
import { CATEGORY_HEX, cuisine } from '../shared/constants';
import { SEED_AGENCIES, SEED_RESTAURANTS, type SeedRestaurant } from './seedData';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const uploadsDir = path.join(root, 'uploads');
fs.mkdirSync(dataDir, { recursive: true });

const db = createDb(path.join(dataDir, 'kosher-grid.db'));

// Idempotent: wipe and reseed.
db.delete(restaurantPhotos).run();
db.delete(restaurantReviews).run();
db.delete(restaurants).run();
db.delete(suggestions).run();
db.delete(agencies).run();

const agencyIds = SEED_AGENCIES.map(
  (a) => db.insert(agencies).values({ name: a.name, shortName: a.shortName, website: a.website }).returning().get().id,
);

function placeholderSvg(r: SeedRestaurant, variant: number): string {
  const hex = CATEGORY_HEX[r.kosherCategory];
  const glyph = cuisine(r.cuisines[0])?.glyph ?? '🍽️';
  const angle = variant === 1 ? 25 : 115;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <defs>
    <linearGradient id="g" gradientTransform="rotate(${angle})">
      <stop offset="0%" stop-color="${hex}" stop-opacity="0.18"/>
      <stop offset="55%" stop-color="${hex}" stop-opacity="0.07"/>
      <stop offset="100%" stop-color="#16243a" stop-opacity="0.12"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="800" fill="#f6f4ef"/>
  <rect width="1200" height="800" fill="url(#g)"/>
  <circle cx="${variant === 1 ? 600 : 880}" cy="${variant === 1 ? 360 : 300}" r="170" fill="#ffffff" opacity="0.85"/>
  <text x="${variant === 1 ? 600 : 880}" y="${variant === 1 ? 420 : 360}" font-size="180" text-anchor="middle">${glyph}</text>
  <text x="600" y="700" font-family="Sora, sans-serif" font-size="44" font-weight="600" fill="#16243a" text-anchor="middle">${r.name.replace(/&/g, '&amp;')}</text>
</svg>`;
}

let count = 0;
for (const r of SEED_RESTAURANTS) {
  const row = db
    .insert(restaurants)
    .values({
      slug: slugify(r.name),
      name: r.name,
      description: r.description,
      kosherCategory: r.kosherCategory,
      formality: r.formality,
      priceLevel: r.priceLevel,
      agencyId: agencyIds[r.agencyIndex],
      kosherAttributes: JSON.stringify(r.kosherAttributes),
      cuisines: JSON.stringify(r.cuisines),
      address: r.address,
      city: r.city,
      state: r.state,
      zip: r.zip,
      lat: r.lat,
      lng: r.lng,
      phone: r.phone,
      website: r.website,
      hours: JSON.stringify(r.hours),
      googleRating: r.googleRating,
      googleReviewCount: r.googleReviewCount,
      deliveryLinks: JSON.stringify(r.ubereats ? { ubereats: r.ubereats } : {}),
      status: 'live',
    })
    .returning()
    .get();

  const dir = path.join(uploadsDir, 'restaurants', String(row.id));
  fs.mkdirSync(dir, { recursive: true });
  for (const variant of [1, 2]) {
    const file = `${variant}.svg`;
    fs.writeFileSync(path.join(dir, file), placeholderSvg(r, variant));
    db.insert(restaurantPhotos)
      .values({
        restaurantId: row.id,
        filePath: `/uploads/restaurants/${row.id}/${file}`,
        source: 'upload',
        sortOrder: variant,
      })
      .run();
  }
  count++;
  console.log(`  ✓ ${r.name} (${r.kosherCategory}, ${r.cuisines[0]}, ${r.city})`);
}

console.log(`\nSeeded ${count} restaurants and ${agencyIds.length} agencies.`);
