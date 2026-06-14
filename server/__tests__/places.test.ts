import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PlacesError, fetchPlaceDetails, findPlaceId } from '../google/places';

const jsonResponse = (body: unknown): Response =>
  ({ ok: true, json: async () => body } as unknown as Response);

const DETAILS_FIXTURE = {
  status: 'OK',
  result: {
    place_id: 'ChIJtest123',
    name: 'Prime Flame Steakhouse',
    formatted_address: '123 Main St, Brooklyn, NY 11230, USA',
    address_components: [
      { long_name: '123', short_name: '123', types: ['street_number'] },
      { long_name: 'Main Street', short_name: 'Main St', types: ['route'] },
      { long_name: 'Brooklyn', short_name: 'Brooklyn', types: ['sublocality', 'political'] },
      { long_name: 'New York', short_name: 'NY', types: ['administrative_area_level_1', 'political'] },
      { long_name: '11230', short_name: '11230', types: ['postal_code'] },
    ],
    geometry: { location: { lat: 40.625, lng: -73.963 } },
    formatted_phone_number: '(718) 555-0100',
    website: 'https://primeflame.example.com',
    opening_hours: {
      periods: [
        // Mon–Fri lunch (just Monday here), Saturday overnight; Sunday closed (absent)
        { open: { day: 1, time: '1100' }, close: { day: 1, time: '2200' } },
        { open: { day: 6, time: '2100' }, close: { day: 0, time: '0130' } },
      ],
    },
    price_level: 4,
    rating: 4.6,
    user_ratings_total: 312,
    url: 'https://maps.google.com/?cid=42',
    reviews: [
      {
        author_name: 'Shmuel',
        rating: 5,
        text: 'Best ribeye in Brooklyn.',
        relative_time_description: 'a month ago',
      },
    ],
    photos: [
      { photo_reference: 'PHOTOREF1', html_attributions: ['<a href="https://maps.google.com/x">Chaim P</a>'] },
    ],
  },
};

describe('places service', () => {
  beforeEach(() => {
    process.env.GOOGLE_PLACES_API_KEY = 'test-key';
  });
  afterEach(() => {
    delete process.env.GOOGLE_PLACES_API_KEY;
  });

  it('findPlaceId returns first candidate', async () => {
    const fakeFetch = (async (url: any) => {
      expect(String(url)).toContain('findplacefromtext');
      expect(String(url)).toContain('locationbias=point%3A40.7%2C-73.9');
      return jsonResponse({ status: 'OK', candidates: [{ place_id: 'ChIJfound' }] });
    }) as typeof fetch;
    expect(await findPlaceId({ name: 'Foo', lat: 40.7, lng: -73.9 }, fakeFetch)).toBe('ChIJfound');
  });

  it('maps details into ImportPreview', async () => {
    const fakeFetch = (async () => jsonResponse(DETAILS_FIXTURE)) as typeof fetch;
    const p = await fetchPlaceDetails('ChIJtest123', fakeFetch);
    expect(p.name).toBe('Prime Flame Steakhouse');
    expect(p.address).toBe('123 Main Street');
    expect(p.city).toBe('Brooklyn');
    expect(p.state).toBe('NY');
    expect(p.zip).toBe('11230');
    expect(p.hours?.[0]).toEqual([]); // Sunday closed
    expect(p.hours?.[1]).toEqual([{ open: '11:00', close: '22:00' }]);
    expect(p.hours?.[6]).toEqual([{ open: '21:00', close: '01:30' }]);
    expect(p.photos[0]).toEqual({ photoReference: 'PHOTOREF1', attribution: 'Chaim P' });
    expect(p.reviews[0].authorName).toBe('Shmuel');
    expect(p.googleMapsUrl).toBe('https://maps.google.com/?cid=42');
  });

  it('throws a friendly error when the key is missing', async () => {
    delete process.env.GOOGLE_PLACES_API_KEY;
    await expect(fetchPlaceDetails('x')).rejects.toThrow(/GOOGLE_PLACES_API_KEY is not set/);
  });

  it('surfaces google error_message on non-OK status', async () => {
    const fakeFetch = (async () =>
      jsonResponse({ status: 'REQUEST_DENIED', error_message: 'The provided API key is invalid.' })) as typeof fetch;
    await expect(fetchPlaceDetails('x', fakeFetch)).rejects.toThrow('The provided API key is invalid.');
    await expect(fetchPlaceDetails('x', fakeFetch)).rejects.toBeInstanceOf(PlacesError);
  });
});
