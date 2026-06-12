import { Router } from 'express';
import { eq } from 'drizzle-orm';
import type { DB } from '../db';
import { agencies, restaurantPhotos, restaurantReviews, restaurants } from '../db/schema';
import { agencyPublic, getSetting, rowToRestaurant } from '../db/mappers';
import { cuisine } from '../../shared/constants';

export function restaurantsRoutes(db: DB) {
  const r = Router();

  r.get('/restaurants', (req, res) => {
    const isAdmin = !!req.session?.admin;
    const showTrust = getSetting(db, 'show_trust_public', 'false') === 'true' || isAdmin;
    const includeAll = isAdmin && req.query.all === '1';

    const agencyById = new Map(db.select().from(agencies).all().map((a) => [a.id, a]));
    const photoRows = db.select().from(restaurantPhotos).all();
    const photosByRestaurant = new Map<number, typeof photoRows>();
    for (const p of photoRows) {
      const list = photosByRestaurant.get(p.restaurantId) ?? [];
      list.push(p);
      photosByRestaurant.set(p.restaurantId, list);
    }

    let rows = db.select().from(restaurants).all();
    if (!includeAll) rows = rows.filter((row) => row.status === 'live');

    let items = rows.map((row) =>
      rowToRestaurant(row, row.agencyId ? agencyById.get(row.agencyId) : null, photosByRestaurant.get(row.id) ?? [], showTrust),
    );

    const q = req.query as Record<string, string | undefined>;
    if (q.category) items = items.filter((i) => i.kosherCategory === q.category);
    if (q.cuisine) items = items.filter((i) => i.cuisines.includes(q.cuisine!));
    if (q.formality) items = items.filter((i) => i.formality === Number(q.formality));
    if (q.agency) items = items.filter((i) => i.agencyId === Number(q.agency));
    if (q.price) {
      const set = new Set(q.price.split(',').map(Number));
      items = items.filter((i) => i.priceLevel != null && set.has(i.priceLevel));
    }
    if (q.attrs) {
      const wanted = q.attrs.split(',');
      items = items.filter((i) => wanted.every((a) => i.kosherAttributes.includes(a)));
    }
    if (q.q) {
      const needle = q.q.toLowerCase();
      items = items.filter(
        (i) =>
          i.name.toLowerCase().includes(needle) ||
          i.cuisines.some((c) => (cuisine(c)?.label ?? c).toLowerCase().includes(needle)),
      );
    }

    res.json(items);
  });

  r.get('/restaurants/:slug', (req, res) => {
    const isAdmin = !!req.session?.admin;
    const showTrust = getSetting(db, 'show_trust_public', 'false') === 'true' || isAdmin;
    const row = db.select().from(restaurants).where(eq(restaurants.slug, req.params.slug)).get();
    if (!row || (row.status !== 'live' && !isAdmin)) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }
    const agency = row.agencyId ? db.select().from(agencies).where(eq(agencies.id, row.agencyId)).get() : null;
    const photos = db.select().from(restaurantPhotos).where(eq(restaurantPhotos.restaurantId, row.id)).all();
    const reviews = db.select().from(restaurantReviews).where(eq(restaurantReviews.restaurantId, row.id)).all();
    res.json(rowToRestaurant(row, agency, photos, showTrust, reviews));
  });

  // Public agency list for the Hashgacha filter (trust fields respect visibility).
  r.get('/agencies', (req, res) => {
    const isAdmin = !!req.session?.admin;
    const showTrust = getSetting(db, 'show_trust_public', 'false') === 'true' || isAdmin;
    res.json(db.select().from(agencies).all().map((a) => agencyPublic(a, showTrust)));
  });

  return r;
}
