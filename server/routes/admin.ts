import path from 'node:path';
import fs from 'node:fs';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import multer from 'multer';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { DB } from '../db';
import { agencies, restaurantPhotos, restaurantReviews, restaurants, suggestions } from '../db/schema';
import { getSetting, photoModel, rowToRestaurant, setSetting, uniqueSlug } from '../db/mappers';
import { extractFromUrl, isShortGoogleUrl, resolveShortUrl } from '../google/urlParser';
import { PlacesError, downloadPhoto, fetchPlaceDetails, findPlaceId } from '../google/places';
import { KOSHER_CATEGORIES } from '../../shared/constants';

const hoursSchema = z
  .array(z.array(z.object({ open: z.string().regex(/^\d{2}:\d{2}$/), close: z.string().regex(/^\d{2}:\d{2}$/) })))
  .length(7);

const restaurantInput = z.object({
  name: z.string().min(1),
  description: z.string().nullish(),
  kosherCategory: z.enum(KOSHER_CATEGORIES),
  formality: z.number().int().min(1).max(5),
  priceLevel: z.number().int().min(1).max(4).nullish(),
  agencyId: z.number().int().nullish(),
  kosherAttributes: z.array(z.string()).default([]),
  cuisines: z.array(z.string()).min(1),
  address: z.string().nullish(),
  city: z.string().nullish(),
  state: z.string().nullish(),
  zip: z.string().nullish(),
  lat: z.number(),
  lng: z.number(),
  phone: z.string().nullish(),
  website: z.string().nullish(),
  hours: hoursSchema.nullish(),
  googlePlaceId: z.string().nullish(),
  googleMapsUrl: z.string().nullish(),
  googleRating: z.number().nullish(),
  googleReviewCount: z.number().int().nullish(),
  deliveryLinks: z.object({ ubereats: z.string().optional() }).default({}),
  status: z.enum(['draft', 'live', 'deactivated']).default('draft'),
});

const importExtras = z.object({
  photoReferences: z.array(z.object({ photoReference: z.string(), attribution: z.string().nullable() })).default([]),
  googleReviews: z
    .array(z.object({ authorName: z.string(), rating: z.number(), text: z.string(), reviewTime: z.string() }))
    .default([]),
});

// Express 4 doesn't catch rejected promises from async handlers — route them to the error middleware.
const wrap = (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler => (req, res, next) => {
  fn(req, res).catch(next);
};

function restaurantValues(data: z.infer<typeof restaurantInput>) {
  return {
    name: data.name,
    description: data.description ?? null,
    kosherCategory: data.kosherCategory,
    formality: data.formality,
    priceLevel: data.priceLevel ?? null,
    agencyId: data.agencyId ?? null,
    kosherAttributes: JSON.stringify(data.kosherAttributes),
    cuisines: JSON.stringify(data.cuisines),
    address: data.address ?? null,
    city: data.city ?? null,
    state: data.state ?? null,
    zip: data.zip ?? null,
    lat: data.lat,
    lng: data.lng,
    phone: data.phone ?? null,
    website: data.website ?? null,
    hours: data.hours ? JSON.stringify(data.hours) : null,
    googlePlaceId: data.googlePlaceId ?? null,
    googleMapsUrl: data.googleMapsUrl ?? null,
    googleRating: data.googleRating ?? null,
    googleReviewCount: data.googleReviewCount ?? null,
    deliveryLinks: JSON.stringify(data.deliveryLinks),
    status: data.status,
  };
}

export function adminRoutes(db: DB, uploadsDir: string) {
  const r = Router();
  const upload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => {
        const dir = path.join(uploadsDir, 'tmp');
        fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^\w.-]/g, '_')}`),
    }),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => cb(null, file.mimetype.startsWith('image/')),
  });

  const fullRestaurant = (id: number, showTrust = true) => {
    const row = db.select().from(restaurants).where(eq(restaurants.id, id)).get();
    if (!row) return null;
    const agency = row.agencyId ? db.select().from(agencies).where(eq(agencies.id, row.agencyId)).get() : null;
    const photos = db.select().from(restaurantPhotos).where(eq(restaurantPhotos.restaurantId, row.id)).all();
    const reviews = db.select().from(restaurantReviews).where(eq(restaurantReviews.restaurantId, row.id)).all();
    return rowToRestaurant(row, agency, photos, showTrust, reviews);
  };

  // ---- suggestions ----
  r.get('/suggestions', (_req, res) => {
    res.json(db.select().from(suggestions).orderBy(desc(suggestions.createdAt)).all());
  });

  r.patch('/suggestions/:id', (req, res) => {
    const body = z
      .object({ status: z.enum(['pending', 'imported', 'rejected']), restaurantId: z.number().int().nullish() })
      .parse(req.body);
    const row = db
      .update(suggestions)
      .set({ status: body.status, restaurantId: body.restaurantId ?? null })
      .where(eq(suggestions.id, Number(req.params.id)))
      .returning()
      .get();
    if (!row) return res.status(404).json({ error: 'Suggestion not found' });
    res.json(row);
  });

  // ---- import ----
  r.post('/import/preview', wrap(async (req, res) => {
    try {
      let { url } = z.object({ url: z.string().url() }).parse(req.body);
      if (isShortGoogleUrl(url)) url = await resolveShortUrl(url);
      const extract = extractFromUrl(url);
      const placeId = extract.placeId ?? (await findPlaceId(extract));
      if (!placeId) {
        return res.status(422).json({
          error: "Couldn't identify a place in that link. Try opening it in Google Maps and copying the full URL from the address bar.",
        });
      }
      const preview = await fetchPlaceDetails(placeId);
      res.json(preview);
    } catch (e) {
      if (e instanceof PlacesError) return res.status(422).json({ error: e.message });
      if (e instanceof z.ZodError) return res.status(400).json({ error: 'Please provide a valid URL.' });
      throw e;
    }
  }));

  // ---- restaurants ----
  r.get('/restaurants', (_req, res) => {
    const agencyById = new Map(db.select().from(agencies).all().map((a) => [a.id, a]));
    const photoRows = db.select().from(restaurantPhotos).all();
    const rows = db.select().from(restaurants).orderBy(desc(restaurants.updatedAt)).all();
    res.json(
      rows.map((row) =>
        rowToRestaurant(
          row,
          row.agencyId ? agencyById.get(row.agencyId) : null,
          photoRows.filter((p) => p.restaurantId === row.id),
          true,
        ),
      ),
    );
  });

  r.post('/restaurants', wrap(async (req, res) => {
    const data = restaurantInput.parse(req.body);
    const extras = importExtras.parse(req.body);
    const row = db
      .insert(restaurants)
      .values({ ...restaurantValues(data), slug: uniqueSlug(db, data.name) })
      .returning()
      .get();

    for (const review of extras.googleReviews) {
      db.insert(restaurantReviews)
        .values({ restaurantId: row.id, authorName: review.authorName, rating: review.rating, text: review.text, reviewTime: review.reviewTime })
        .run();
    }

    const photoErrors: string[] = [];
    let i = 0;
    for (const p of extras.photoReferences) {
      i++;
      const rel = path.join('restaurants', String(row.id), `${i}.jpg`);
      try {
        await downloadPhoto(p.photoReference, path.join(uploadsDir, rel));
        db.insert(restaurantPhotos)
          .values({ restaurantId: row.id, filePath: `/uploads/${rel}`, source: 'google', attribution: p.attribution, sortOrder: i })
          .run();
      } catch (e) {
        photoErrors.push(`Photo ${i}: ${e instanceof Error ? e.message : 'download failed'}`);
      }
    }

    res.status(201).json({ ...fullRestaurant(row.id), photoErrors });
  }));

  r.put('/restaurants/:id', (req, res) => {
    const data = restaurantInput.parse(req.body);
    const row = db
      .update(restaurants)
      .set({ ...restaurantValues(data), updatedAt: new Date().toISOString() })
      .where(eq(restaurants.id, Number(req.params.id)))
      .returning()
      .get();
    if (!row) return res.status(404).json({ error: 'Restaurant not found' });
    res.json(fullRestaurant(row.id));
  });

  r.patch('/restaurants/:id/status', (req, res) => {
    const { status } = z.object({ status: z.enum(['draft', 'live', 'deactivated']) }).parse(req.body);
    const row = db
      .update(restaurants)
      .set({ status, updatedAt: new Date().toISOString() })
      .where(eq(restaurants.id, Number(req.params.id)))
      .returning()
      .get();
    if (!row) return res.status(404).json({ error: 'Restaurant not found' });
    res.json({ id: row.id, status: row.status });
  });

  r.delete('/restaurants/:id', (req, res) => {
    const id = Number(req.params.id);
    const photos = db.select().from(restaurantPhotos).where(eq(restaurantPhotos.restaurantId, id)).all();
    for (const p of photos) {
      const abs = path.join(uploadsDir, p.filePath.replace(/^\/uploads\//, ''));
      fs.rmSync(abs, { force: true });
    }
    db.delete(restaurantPhotos).where(eq(restaurantPhotos.restaurantId, id)).run();
    db.delete(restaurantReviews).where(eq(restaurantReviews.restaurantId, id)).run();
    const row = db.delete(restaurants).where(eq(restaurants.id, id)).returning().get();
    if (!row) return res.status(404).json({ error: 'Restaurant not found' });
    res.json({ ok: true });
  });

  // ---- photos ----
  r.post('/restaurants/:id/photos', upload.single('photo'), (req, res) => {
    const id = Number(req.params.id);
    const restaurant = db.select().from(restaurants).where(eq(restaurants.id, id)).get();
    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });
    if (!req.file) return res.status(400).json({ error: 'Please attach an image file.' });
    const rel = path.join('restaurants', String(id), req.file.filename);
    const abs = path.join(uploadsDir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.renameSync(req.file.path, abs);
    const max = db.select().from(restaurantPhotos).where(eq(restaurantPhotos.restaurantId, id)).all()
      .reduce((m, p) => Math.max(m, p.sortOrder), 0);
    const row = db
      .insert(restaurantPhotos)
      .values({ restaurantId: id, filePath: `/uploads/${rel}`, source: 'upload', sortOrder: max + 1 })
      .returning()
      .get();
    res.status(201).json(photoModel(row));
  });

  r.patch('/photos/:id', (req, res) => {
    const { sortOrder } = z.object({ sortOrder: z.number().int() }).parse(req.body);
    const row = db
      .update(restaurantPhotos)
      .set({ sortOrder })
      .where(eq(restaurantPhotos.id, Number(req.params.id)))
      .returning()
      .get();
    if (!row) return res.status(404).json({ error: 'Photo not found' });
    res.json(photoModel(row));
  });

  r.delete('/photos/:id', (req, res) => {
    const row = db.delete(restaurantPhotos).where(eq(restaurantPhotos.id, Number(req.params.id))).returning().get();
    if (!row) return res.status(404).json({ error: 'Photo not found' });
    fs.rmSync(path.join(uploadsDir, row.filePath.replace(/^\/uploads\//, '')), { force: true });
    res.json({ ok: true });
  });

  // ---- agencies ----
  const agencyInput = z.object({
    name: z.string().min(1),
    shortName: z.string().nullish(),
    website: z.string().nullish(),
    trustLevel: z.coerce.number().int().min(1).max(5).nullish(),
    trustNote: z.string().nullish(),
  });

  const saveSymbol = (agencyId: number, file?: Express.Multer.File) => {
    if (!file) return undefined;
    const ext = path.extname(file.originalname) || '.png';
    const rel = path.join('agencies', `${agencyId}${ext}`);
    const abs = path.join(uploadsDir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.renameSync(file.path, abs);
    return `/uploads/${rel}`;
  };

  r.get('/agencies', (_req, res) => res.json(db.select().from(agencies).all()));

  r.post('/agencies', upload.single('symbol'), (req, res) => {
    const data = agencyInput.parse(req.body);
    const row = db
      .insert(agencies)
      .values({
        name: data.name,
        shortName: data.shortName ?? null,
        website: data.website ?? null,
        trustLevel: data.trustLevel ?? null,
        trustNote: data.trustNote ?? null,
      })
      .returning()
      .get();
    const symbolPath = saveSymbol(row.id, req.file);
    const final = symbolPath
      ? db.update(agencies).set({ symbolPath }).where(eq(agencies.id, row.id)).returning().get()
      : row;
    res.status(201).json(final);
  });

  r.put('/agencies/:id', upload.single('symbol'), (req, res) => {
    const id = Number(req.params.id);
    const data = agencyInput.parse(req.body);
    const symbolPath = saveSymbol(id, req.file);
    const row = db
      .update(agencies)
      .set({
        name: data.name,
        shortName: data.shortName ?? null,
        website: data.website ?? null,
        trustLevel: data.trustLevel ?? null,
        trustNote: data.trustNote ?? null,
        ...(symbolPath ? { symbolPath } : {}),
      })
      .where(eq(agencies.id, id))
      .returning()
      .get();
    if (!row) return res.status(404).json({ error: 'Agency not found' });
    res.json(row);
  });

  r.delete('/agencies/:id', (req, res) => {
    const id = Number(req.params.id);
    const inUse = db.select().from(restaurants).where(eq(restaurants.agencyId, id)).all();
    if (inUse.length > 0) {
      return res.status(409).json({ error: `This agency certifies ${inUse.length} listing(s). Reassign them first.` });
    }
    const row = db.delete(agencies).where(eq(agencies.id, id)).returning().get();
    if (!row) return res.status(404).json({ error: 'Agency not found' });
    res.json({ ok: true });
  });

  // ---- settings ----
  r.get('/settings', (_req, res) => {
    res.json({ showTrustPublic: getSetting(db, 'show_trust_public', 'false') === 'true' });
  });

  r.put('/settings', (req, res) => {
    const { showTrustPublic } = z.object({ showTrustPublic: z.boolean() }).parse(req.body);
    setSetting(db, 'show_trust_public', String(showTrustPublic));
    res.json({ showTrustPublic });
  });

  return r;
}
