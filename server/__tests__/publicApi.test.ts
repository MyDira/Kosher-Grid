import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import type { Express } from 'express';
import { buildApp } from '../app';
import type { DB } from '../db';
import { agencies, restaurants, restaurantReviews, settings } from '../db/schema';

let app: Express;
let db: DB;
let ouId: number;
let starKId: number;

beforeAll(() => {
  process.env.ADMIN_PASSWORD = 'pw123';
  process.env.SESSION_SECRET = 'test-secret';
});

beforeEach(() => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-test-'));
  app = buildApp({ dbPath: ':memory:', uploadsDir: dir });
  db = app.locals.db as DB;

  ouId = db.insert(agencies).values({ name: 'Orthodox Union', shortName: 'OU', trustLevel: 5, trustNote: 'note' }).returning().get().id;
  starKId = db.insert(agencies).values({ name: 'Star-K', shortName: 'Star-K', trustLevel: 4 }).returning().get().id;

  db.insert(restaurants)
    .values({
      slug: 'prime-flame',
      name: 'Prime Flame Steakhouse',
      kosherCategory: 'meat',
      formality: 5,
      priceLevel: 4,
      agencyId: ouId,
      kosherAttributes: JSON.stringify(['Glatt', 'Mashgiach Temidi']),
      cuisines: JSON.stringify(['steakhouse']),
      lat: 40.7,
      lng: -74.0,
      status: 'live',
    })
    .run();
  const pizza = db
    .insert(restaurants)
    .values({
      slug: 'slice-of-heaven',
      name: 'Slice of Heaven',
      kosherCategory: 'dairy',
      formality: 2,
      priceLevel: 1,
      agencyId: starKId,
      kosherAttributes: JSON.stringify(['Cholov Yisroel', 'Pas Yisroel']),
      cuisines: JSON.stringify(['pizza']),
      lat: 40.6,
      lng: -73.9,
      status: 'live',
    })
    .returning()
    .get();
  db.insert(restaurantReviews)
    .values({ restaurantId: pizza.id, authorName: 'Devorah', rating: 5, text: 'Great pie', reviewTime: 'a week ago' })
    .run();
  db.insert(restaurants)
    .values({
      slug: 'hidden-draft',
      name: 'Hidden Draft',
      kosherCategory: 'pareve',
      cuisines: JSON.stringify(['sushi']),
      lat: 40.65,
      lng: -73.95,
      status: 'draft',
    })
    .run();
});

describe('GET /api/restaurants', () => {
  it('returns only live restaurants with agency and photos', async () => {
    const res = await request(app).get('/api/restaurants');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    const names = res.body.map((r: any) => r.name).sort();
    expect(names).toEqual(['Prime Flame Steakhouse', 'Slice of Heaven']);
    expect(res.body[0].agency).toBeTruthy();
    expect(Array.isArray(res.body[0].photos)).toBe(true);
  });

  it('filters', async () => {
    expect((await request(app).get('/api/restaurants?category=meat')).body).toHaveLength(1);
    expect((await request(app).get('/api/restaurants?cuisine=pizza')).body).toHaveLength(1);
    expect((await request(app).get('/api/restaurants?formality=2')).body).toHaveLength(1);
    expect((await request(app).get(`/api/restaurants?agency=${starKId}`)).body).toHaveLength(1);
    expect((await request(app).get('/api/restaurants?price=1,2')).body).toHaveLength(1);
    expect((await request(app).get('/api/restaurants?attrs=Glatt')).body).toHaveLength(1);
    expect((await request(app).get('/api/restaurants?q=stea')).body).toHaveLength(1);
  });

  it('hides trust by default, exposes when setting flipped', async () => {
    const hidden = await request(app).get('/api/restaurants?category=meat');
    expect(hidden.body[0].agency.trustLevel).toBeNull();
    db.insert(settings).values({ key: 'show_trust_public', value: 'true' }).run();
    const shown = await request(app).get('/api/restaurants?category=meat');
    expect(shown.body[0].agency.trustLevel).toBe(5);
  });
});

describe('GET /api/restaurants/:slug', () => {
  it('returns live detail with reviews', async () => {
    const res = await request(app).get('/api/restaurants/slice-of-heaven');
    expect(res.status).toBe(200);
    expect(res.body.reviews).toHaveLength(1);
    expect(res.body.reviews[0].authorName).toBe('Devorah');
  });

  it('404s a draft for the public, 200 for admin', async () => {
    expect((await request(app).get('/api/restaurants/hidden-draft')).status).toBe(404);
    const agent = request.agent(app);
    await agent.post('/api/admin/login').send({ password: 'pw123' });
    const res = await agent.get('/api/restaurants/hidden-draft');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('draft');
  });
});

describe('POST /api/suggestions', () => {
  it('accepts a google maps url', async () => {
    const res = await request(app)
      .post('/api/suggestions')
      .send({ googleUrl: 'https://maps.app.goo.gl/AbCd123', note: 'great falafel' });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeTypeOf('number');
  });

  it('rejects non-google urls', async () => {
    const res = await request(app).post('/api/suggestions').send({ googleUrl: 'https://example.com/x' });
    expect(res.status).toBe(400);
  });
});
