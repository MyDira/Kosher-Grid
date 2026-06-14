import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request, { type Agent } from 'supertest';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import type { Express } from 'express';
import { buildApp } from '../app';
import type { DB } from '../db';
import { suggestions } from '../db/schema';
import { PlacesError } from '../google/places';

vi.mock('../google/places', async (importOriginal) => {
  const original = await importOriginal<typeof import('../google/places')>();
  return {
    ...original,
    fetchPlaceDetails: vi.fn(),
    findPlaceId: vi.fn(),
    downloadPhoto: vi.fn(),
  };
});

import { downloadPhoto, fetchPlaceDetails } from '../google/places';

let app: Express;
let db: DB;
let admin: Agent;

const RESTAURANT_BODY = {
  name: 'Test Grill',
  kosherCategory: 'meat',
  formality: 3,
  cuisines: ['israeli'],
  lat: 40.7,
  lng: -73.9,
  status: 'draft',
};

beforeAll(() => {
  process.env.ADMIN_PASSWORD = 'pw123';
  process.env.SESSION_SECRET = 'test-secret';
});

beforeEach(async () => {
  vi.clearAllMocks();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-admin-'));
  app = buildApp({ dbPath: ':memory:', uploadsDir: dir });
  db = app.locals.db as DB;
  admin = request.agent(app);
  await admin.post('/api/admin/login').send({ password: 'pw123' });
});

describe('auth gating', () => {
  it('401s every admin group without a session', async () => {
    for (const [method, url] of [
      ['get', '/api/admin/suggestions'],
      ['get', '/api/admin/restaurants'],
      ['post', '/api/admin/import/preview'],
      ['get', '/api/admin/agencies'],
      ['get', '/api/admin/settings'],
    ] as const) {
      const res = await (request(app) as any)[method](url);
      expect(res.status, url).toBe(401);
    }
  });
});

describe('restaurants CRUD', () => {
  it('creates with generated slug, goes live, appears publicly', async () => {
    const created = await admin.post('/api/admin/restaurants').send(RESTAURANT_BODY);
    expect(created.status).toBe(201);
    expect(created.body.slug).toBe('test-grill');
    expect(created.body.photoErrors).toEqual([]);

    expect((await request(app).get('/api/restaurants')).body).toHaveLength(0);
    const live = await admin.patch(`/api/admin/restaurants/${created.body.id}/status`).send({ status: 'live' });
    expect(live.status).toBe(200);
    expect((await request(app).get('/api/restaurants')).body).toHaveLength(1);
  });

  it('updates fields', async () => {
    const created = await admin.post('/api/admin/restaurants').send(RESTAURANT_BODY);
    const updated = await admin
      .put(`/api/admin/restaurants/${created.body.id}`)
      .send({ ...RESTAURANT_BODY, name: 'Renamed Grill', deliveryLinks: { ubereats: 'https://ubereats.com/x' } });
    expect(updated.status).toBe(200);
    expect(updated.body.name).toBe('Renamed Grill');
    expect(updated.body.deliveryLinks.ubereats).toBe('https://ubereats.com/x');
  });

  it('downloads google photos on create and stores reviews', async () => {
    vi.mocked(downloadPhoto).mockResolvedValue();
    const created = await admin.post('/api/admin/restaurants').send({
      ...RESTAURANT_BODY,
      photoReferences: [{ photoReference: 'REF1', attribution: 'Someone' }],
      googleReviews: [{ authorName: 'Rivka', rating: 5, text: 'Amazing', reviewTime: 'a day ago' }],
    });
    expect(created.status).toBe(201);
    expect(downloadPhoto).toHaveBeenCalledOnce();
    expect(created.body.photos).toHaveLength(1);
    expect(created.body.photos[0].source).toBe('google');
    expect(created.body.reviews).toHaveLength(1);
  });

  it('photo failures are non-fatal', async () => {
    vi.mocked(downloadPhoto).mockRejectedValue(new PlacesError('quota'));
    const created = await admin.post('/api/admin/restaurants').send({
      ...RESTAURANT_BODY,
      photoReferences: [{ photoReference: 'REF1', attribution: null }],
    });
    expect(created.status).toBe(201);
    expect(created.body.photos).toHaveLength(0);
    expect(created.body.photoErrors).toHaveLength(1);
  });
});

describe('import preview', () => {
  it('maps url -> preview', async () => {
    vi.mocked(fetchPlaceDetails).mockResolvedValue({
      placeId: 'ChIJx',
      name: 'Mocked Place',
      address: null, city: null, state: null, zip: null,
      lat: 40, lng: -73, phone: null, website: null, hours: null,
      priceLevel: null, rating: null, reviewCount: null,
      googleMapsUrl: 'https://maps.google.com/?cid=1',
      reviews: [], photos: [],
    });
    const res = await admin
      .post('/api/admin/import/preview')
      .send({ url: 'https://www.google.com/maps/search/?api=1&query=x&query_place_id=ChIJx' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Mocked Place');
    expect(vi.mocked(fetchPlaceDetails)).toHaveBeenCalledWith('ChIJx');
  });

  it('PlacesError -> 422 with message', async () => {
    vi.mocked(fetchPlaceDetails).mockRejectedValue(new PlacesError('GOOGLE_PLACES_API_KEY is not set.'));
    const res = await admin
      .post('/api/admin/import/preview')
      .send({ url: 'https://www.google.com/maps/search/?api=1&query=x&query_place_id=ChIJx' });
    expect(res.status).toBe(422);
    expect(res.body.error).toContain('GOOGLE_PLACES_API_KEY');
  });

  it('unidentifiable link -> 422', async () => {
    const res = await admin.post('/api/admin/import/preview').send({ url: 'https://www.google.com/maps' });
    expect(res.status).toBe(422);
    expect(res.body.error).toContain("Couldn't identify a place");
  });
});

describe('suggestions management', () => {
  it('lists and rejects', async () => {
    db.insert(suggestions).values({ googleUrl: 'https://maps.app.goo.gl/x' }).run();
    const list = await admin.get('/api/admin/suggestions');
    expect(list.body).toHaveLength(1);
    const rejected = await admin.patch(`/api/admin/suggestions/${list.body[0].id}`).send({ status: 'rejected' });
    expect(rejected.body.status).toBe('rejected');
  });
});

describe('agencies + settings', () => {
  it('agency CRUD and trust visibility round-trip', async () => {
    const created = await admin
      .post('/api/admin/agencies')
      .send({ name: 'Vaad of the Five Towns', shortName: 'Vaad 5T', trustLevel: 4, trustNote: 'Local standard' });
    expect(created.status).toBe(201);

    const restaurant = await admin
      .post('/api/admin/restaurants')
      .send({ ...RESTAURANT_BODY, agencyId: created.body.id, status: 'live' });
    expect(restaurant.status).toBe(201);

    // public hides trust by default
    const pub = await request(app).get('/api/restaurants');
    expect(pub.body[0].agency.trustLevel).toBeNull();

    // flip the setting
    const flip = await admin.put('/api/admin/settings').send({ showTrustPublic: true });
    expect(flip.body.showTrustPublic).toBe(true);
    const pub2 = await request(app).get('/api/restaurants');
    expect(pub2.body[0].agency.trustLevel).toBe(4);

    // delete blocked while in use
    const del = await admin.delete(`/api/admin/agencies/${created.body.id}`);
    expect(del.status).toBe(409);
  });
});
