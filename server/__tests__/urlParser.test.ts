import { describe, expect, it } from 'vitest';
import { extractFromUrl, isShortGoogleUrl, resolveShortUrl } from '../google/urlParser';

describe('extractFromUrl', () => {
  it('query_place_id', () => {
    expect(
      extractFromUrl('https://www.google.com/maps/search/?api=1&query=A&query_place_id=ChIJabc123_-X').placeId,
    ).toBe('ChIJabc123_-X');
  });

  it('place_id: param', () => {
    expect(extractFromUrl('https://maps.google.com/?place_id:ChIJxyz').placeId).toBe('ChIJxyz');
  });

  it('!19s segment', () => {
    expect(
      extractFromUrl(
        'https://www.google.com/maps/place/Foo/@40.1,-73.9,17z/data=!3m1!4b1!4m6!3m5!1s0xabc:0xdef!8m2!3d40.1!4d-73.9!19sChIJN1t_tDeu#here',
      ).placeId,
    ).toBe('ChIJN1t_tDeu');
  });

  it('name and coords from /place/ URL', () => {
    const r = extractFromUrl('https://www.google.com/maps/place/Reserve+Cut+Steakhouse/@40.7055,-74.0134,17z/');
    expect(r.name).toBe('Reserve Cut Steakhouse');
    expect(r.lat).toBeCloseTo(40.7055);
    expect(r.lng).toBeCloseTo(-74.0134);
  });

  it('short links flagged', () => {
    expect(isShortGoogleUrl('https://maps.app.goo.gl/AbCd123')).toBe(true);
    expect(isShortGoogleUrl('https://www.google.com/maps/place/X')).toBe(false);
  });
});

describe('resolveShortUrl', () => {
  it('follows location headers until a long url', async () => {
    const calls: string[] = [];
    const fakeFetch = (async (url: any) => {
      calls.push(String(url));
      const headers = new Headers();
      if (String(url).includes('goo.gl')) headers.set('location', 'https://www.google.com/maps/place/Foo/@40.1,-73.9,17z/');
      return { headers } as Response;
    }) as typeof fetch;
    const resolved = await resolveShortUrl('https://maps.app.goo.gl/AbCd123', fakeFetch);
    expect(resolved).toBe('https://www.google.com/maps/place/Foo/@40.1,-73.9,17z/');
    expect(calls).toHaveLength(1);
  });
});
