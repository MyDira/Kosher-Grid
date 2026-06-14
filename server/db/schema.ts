import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const agencies = sqliteTable('agencies', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  shortName: text('short_name'),
  website: text('website'),
  symbolPath: text('symbol_path'),
  trustLevel: integer('trust_level'),
  trustNote: text('trust_note'),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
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
  address: text('address'),
  city: text('city'),
  state: text('state'),
  zip: text('zip'),
  lat: real('lat').notNull(),
  lng: real('lng').notNull(),
  phone: text('phone'),
  website: text('website'),
  hours: text('hours'),
  googlePlaceId: text('google_place_id'),
  googleMapsUrl: text('google_maps_url'),
  googleRating: real('google_rating'),
  googleReviewCount: integer('google_review_count'),
  deliveryLinks: text('delivery_links').notNull().default('{}'),
  status: text('status').notNull().default('draft'),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
  updatedAt: text('updated_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

export const restaurantPhotos = sqliteTable('restaurant_photos', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  restaurantId: integer('restaurant_id')
    .notNull()
    .references(() => restaurants.id),
  filePath: text('file_path').notNull(),
  source: text('source').notNull().default('upload'),
  attribution: text('attribution'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const restaurantReviews = sqliteTable('restaurant_reviews', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  restaurantId: integer('restaurant_id')
    .notNull()
    .references(() => restaurants.id),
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
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
