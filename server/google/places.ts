import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import type { Hours, ImportPreview } from '../../shared/types';

export class PlacesError extends Error {}

const BASE = 'https://maps.googleapis.com/maps/api/place';

const key = () => {
  const k = process.env.GOOGLE_PLACES_API_KEY;
  if (!k) throw new PlacesError('GOOGLE_PLACES_API_KEY is not set. Add it to your .env file (see .env.example).');
  return k;
};

async function googleJson(url: string, fetchFn: typeof fetch) {
  const res = await fetchFn(url);
  const json: any = await res.json();
  if (json.status && json.status !== 'OK' && json.status !== 'ZERO_RESULTS') {
    throw new PlacesError(json.error_message || `Google Places error: ${json.status}`);
  }
  return json;
}

export async function findPlaceId(
  q: { name?: string; lat?: number; lng?: number },
  fetchFn: typeof fetch = fetch,
): Promise<string | null> {
  if (!q.name) return null;
  const params = new URLSearchParams({ input: q.name, inputtype: 'textquery', fields: 'place_id', key: key() });
  if (q.lat != null && q.lng != null) params.set('locationbias', `point:${q.lat},${q.lng}`);
  const json = await googleJson(`${BASE}/findplacefromtext/json?${params}`, fetchFn);
  return json.candidates?.[0]?.place_id ?? null;
}

const DETAIL_FIELDS =
  'place_id,name,formatted_address,address_components,geometry/location,formatted_phone_number,website,opening_hours/periods,price_level,rating,user_ratings_total,reviews,photos,url';

function periodsToHours(periods: any[] | undefined): Hours | null {
  if (!periods?.length) return null;
  const hours: Hours = [[], [], [], [], [], [], []];
  const t = (s: string) => `${s.slice(0, 2)}:${s.slice(2)}`;
  for (const p of periods) {
    if (!p.open) continue;
    if (!p.close) {
      // Google's "always open" sentinel: a single period with no close.
      return hours.map(() => [{ open: '00:00', close: '23:59' }]) as Hours;
    }
    hours[p.open.day].push({ open: t(p.open.time), close: t(p.close.time) });
  }
  return hours;
}

const comp = (comps: any[], type: string, short = false) =>
  comps?.find((c: any) => c.types.includes(type))?.[short ? 'short_name' : 'long_name'] ?? null;

const stripTags = (s: string | undefined) => (s ? s.replace(/<[^>]+>/g, '') : null);

export async function fetchPlaceDetails(placeId: string, fetchFn: typeof fetch = fetch): Promise<ImportPreview> {
  const params = new URLSearchParams({ place_id: placeId, fields: DETAIL_FIELDS, key: key() });
  const { result: r } = await googleJson(`${BASE}/details/json?${params}`, fetchFn);
  if (!r) throw new PlacesError('Place not found on Google.');
  const comps = r.address_components ?? [];
  const streetNo = comp(comps, 'street_number');
  const route = comp(comps, 'route');
  return {
    placeId: r.place_id,
    name: r.name,
    address: streetNo && route ? `${streetNo} ${route}` : route ?? r.formatted_address ?? null,
    city: comp(comps, 'locality') ?? comp(comps, 'sublocality') ?? comp(comps, 'neighborhood'),
    state: comp(comps, 'administrative_area_level_1', true),
    zip: comp(comps, 'postal_code'),
    lat: r.geometry.location.lat,
    lng: r.geometry.location.lng,
    phone: r.formatted_phone_number ?? null,
    website: r.website ?? null,
    hours: periodsToHours(r.opening_hours?.periods),
    priceLevel: r.price_level ?? null,
    rating: r.rating ?? null,
    reviewCount: r.user_ratings_total ?? null,
    googleMapsUrl: r.url ?? `https://www.google.com/maps/place/?q=place_id:${r.place_id}`,
    reviews: (r.reviews ?? []).slice(0, 8).map((v: any) => ({
      authorName: v.author_name,
      rating: v.rating,
      text: v.text ?? '',
      reviewTime: v.relative_time_description ?? '',
    })),
    photos: (r.photos ?? []).slice(0, 10).map((p: any) => ({
      photoReference: p.photo_reference,
      attribution: stripTags(p.html_attributions?.[0]),
    })),
  };
}

export async function downloadPhoto(
  photoReference: string,
  destPath: string,
  fetchFn: typeof fetch = fetch,
): Promise<void> {
  const params = new URLSearchParams({ photo_reference: photoReference, maxwidth: '1400', key: key() });
  const res = await fetchFn(`${BASE}/photo?${params}`);
  if (!res.ok) throw new PlacesError(`Photo download failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  await mkdir(path.dirname(destPath), { recursive: true });
  await writeFile(destPath, buf);
}
