import { eq, like } from 'drizzle-orm';
import type { Agency, Photo, Restaurant, Review } from '../../shared/types';
import type { DB } from './index';
import { restaurants, settings, type agencies, type restaurantPhotos, type restaurantReviews } from './schema';

type RestaurantRow = typeof restaurants.$inferSelect;
type AgencyRow = typeof agencies.$inferSelect;
type PhotoRow = typeof restaurantPhotos.$inferSelect;
type ReviewRow = typeof restaurantReviews.$inferSelect;

const parse = <T>(text: string | null, fallback: T): T => {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
};

export function agencyPublic(row: AgencyRow | null | undefined, showTrust: boolean): Agency | null {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    shortName: row.shortName,
    website: row.website,
    symbolPath: row.symbolPath,
    trustLevel: showTrust ? row.trustLevel : null,
    trustNote: showTrust ? row.trustNote : null,
  };
}

export function photoModel(row: PhotoRow): Photo {
  return {
    id: row.id,
    filePath: row.filePath,
    source: row.source === 'google' ? 'google' : 'upload',
    attribution: row.attribution,
    sortOrder: row.sortOrder,
  };
}

export function reviewModel(row: ReviewRow): Review {
  return {
    id: row.id,
    authorName: row.authorName,
    rating: row.rating,
    text: row.text,
    reviewTime: row.reviewTime,
  };
}

export function rowToRestaurant(
  row: RestaurantRow,
  agency: AgencyRow | null | undefined,
  photos: PhotoRow[],
  showTrust: boolean,
  reviews?: ReviewRow[],
): Restaurant {
  const r: Restaurant = {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    kosherCategory: row.kosherCategory as Restaurant['kosherCategory'],
    formality: row.formality,
    priceLevel: row.priceLevel,
    agencyId: row.agencyId,
    agency: agencyPublic(agency, showTrust),
    kosherAttributes: parse<string[]>(row.kosherAttributes, []),
    cuisines: parse<string[]>(row.cuisines, []),
    address: row.address,
    city: row.city,
    state: row.state,
    zip: row.zip,
    lat: row.lat,
    lng: row.lng,
    phone: row.phone,
    website: row.website,
    hours: parse(row.hours, null),
    googlePlaceId: row.googlePlaceId,
    googleMapsUrl: row.googleMapsUrl,
    googleRating: row.googleRating,
    googleReviewCount: row.googleReviewCount,
    deliveryLinks: parse<Restaurant['deliveryLinks']>(row.deliveryLinks, {}),
    status: row.status as Restaurant['status'],
    photos: photos.sort((a, b) => a.sortOrder - b.sortOrder).map(photoModel),
  };
  if (reviews) r.reviews = reviews.map(reviewModel);
  return r;
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'restaurant';
}

export function uniqueSlug(db: DB, name: string): string {
  const base = slugify(name);
  const taken = new Set(
    db
      .select({ slug: restaurants.slug })
      .from(restaurants)
      .where(like(restaurants.slug, `${base}%`))
      .all()
      .map((r) => r.slug),
  );
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

export function getSetting(db: DB, key: string, fallback: string): string {
  const row = db.select().from(settings).where(eq(settings.key, key)).get();
  return row?.value ?? fallback;
}

export function setSetting(db: DB, key: string, value: string): void {
  db.insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } })
    .run();
}
