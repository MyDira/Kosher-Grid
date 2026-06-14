export interface UrlExtract {
  placeId?: string;
  name?: string;
  lat?: number;
  lng?: number;
}

export const isShortGoogleUrl = (url: string) => {
  try {
    const h = new URL(url).hostname;
    return h === 'maps.app.goo.gl' || h === 'goo.gl';
  } catch {
    return false;
  }
};

export function extractFromUrl(url: string): UrlExtract {
  const out: UrlExtract = {};
  let dec = url;
  try {
    dec = decodeURIComponent(url);
  } catch {
    // keep raw url if malformed escapes
  }
  const pid =
    dec.match(/query_place_id=([A-Za-z0-9_-]+)/) ??
    dec.match(/place_id[:=]([A-Za-z0-9_-]+)/) ??
    dec.match(/!19s(ChIJ[A-Za-z0-9_-]+)/);
  if (pid) out.placeId = pid[1];
  const name = dec.match(/\/place\/([^/@]+)/);
  if (name) out.name = name[1].replace(/\+/g, ' ').trim();
  const at = dec.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (at) {
    out.lat = Number(at[1]);
    out.lng = Number(at[2]);
  }
  return out;
}

// Follows redirects of maps.app.goo.gl links without downloading the page body.
export async function resolveShortUrl(url: string, fetchFn: typeof fetch = fetch): Promise<string> {
  let current = url;
  for (let i = 0; i < 4; i++) {
    const res = await fetchFn(current, { method: 'GET', redirect: 'manual' });
    const loc = res.headers.get('location');
    if (!loc) return current;
    current = new URL(loc, current).toString();
    if (!isShortGoogleUrl(current)) return current;
  }
  return current;
}
