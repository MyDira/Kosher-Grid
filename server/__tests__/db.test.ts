import { describe, expect, it } from 'vitest';
import { createDb } from '../db';
import { agencies, restaurantPhotos, restaurants } from '../db/schema';
import { rowToRestaurant, uniqueSlug } from '../db/mappers';
import type { Hours } from '../../shared/types';

const HOURS: Hours = [[], [{ open: '11:00', close: '22:00' }], [], [], [], [], []];

describe('db layer', () => {
  it('round-trips a restaurant with JSON fields through the mapper', () => {
    const db = createDb(':memory:');
    const agency = db
      .insert(agencies)
      .values({ name: 'Orthodox Union', shortName: 'OU', trustLevel: 5, trustNote: 'Gold standard' })
      .returning()
      .get();
    const row = db
      .insert(restaurants)
      .values({
        slug: 'kosher-spot',
        name: 'Kosher Spot',
        kosherCategory: 'meat',
        formality: 5,
        agencyId: agency.id,
        kosherAttributes: JSON.stringify(['Glatt', 'Mashgiach Temidi']),
        cuisines: JSON.stringify(['steakhouse', 'burgers']),
        hours: JSON.stringify(HOURS),
        deliveryLinks: JSON.stringify({ ubereats: 'https://ubereats.com/x' }),
        lat: 40.7,
        lng: -73.9,
        status: 'live',
      })
      .returning()
      .get();
    db.insert(restaurantPhotos)
      .values({ restaurantId: row.id, filePath: '/uploads/a.jpg', source: 'google', sortOrder: 1 })
      .run();
    const photos = db.select().from(restaurantPhotos).all();

    const model = rowToRestaurant(row, agency, photos, true);
    expect(model.kosherAttributes).toEqual(['Glatt', 'Mashgiach Temidi']);
    expect(model.cuisines).toEqual(['steakhouse', 'burgers']);
    expect(model.hours).toEqual(HOURS);
    expect(model.deliveryLinks.ubereats).toBe('https://ubereats.com/x');
    expect(model.agency?.trustLevel).toBe(5);
    expect(model.photos[0].filePath).toBe('/uploads/a.jpg');

    const hidden = rowToRestaurant(row, agency, photos, false);
    expect(hidden.agency?.trustLevel).toBeNull();
    expect(hidden.agency?.name).toBe('Orthodox Union');
  });

  it('generates unique slugs', () => {
    const db = createDb(':memory:');
    db.insert(restaurants)
      .values({ slug: 'kosher-spot', name: 'Kosher Spot', kosherCategory: 'meat', lat: 0, lng: 0 })
      .run();
    expect(uniqueSlug(db, 'Kosher Spot!')).toBe('kosher-spot-2');
    expect(uniqueSlug(db, 'Brand New Place')).toBe('brand-new-place');
  });
});
