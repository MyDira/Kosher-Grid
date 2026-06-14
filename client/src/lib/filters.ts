export interface Filters {
  category?: string;
  cuisine?: string;
  agency?: number;
  formality?: number;
  price?: number[];
  attrs?: string[];
  q?: string;
  openNow?: boolean;
}

export function filtersFromParams(sp: URLSearchParams): Filters {
  const f: Filters = {};
  if (sp.get('category')) f.category = sp.get('category')!;
  if (sp.get('cuisine')) f.cuisine = sp.get('cuisine')!;
  if (sp.get('agency')) f.agency = Number(sp.get('agency'));
  if (sp.get('formality')) f.formality = Number(sp.get('formality'));
  if (sp.get('price')) f.price = sp.get('price')!.split(',').map(Number);
  if (sp.get('attrs')) f.attrs = sp.get('attrs')!.split(',');
  if (sp.get('q')) f.q = sp.get('q')!;
  if (sp.get('open') === '1') f.openNow = true;
  return f;
}

export function filtersToParams(f: Filters): URLSearchParams {
  const sp = new URLSearchParams();
  if (f.category) sp.set('category', f.category);
  if (f.cuisine) sp.set('cuisine', f.cuisine);
  if (f.agency) sp.set('agency', String(f.agency));
  if (f.formality) sp.set('formality', String(f.formality));
  if (f.price?.length) sp.set('price', f.price.join(','));
  if (f.attrs?.length) sp.set('attrs', f.attrs.join(','));
  if (f.q) sp.set('q', f.q);
  if (f.openNow) sp.set('open', '1');
  return sp;
}

// Server query string — openNow is applied client-side so it stays live as the clock ticks.
export function filtersToQuery(f: Filters): string {
  const sp = filtersToParams({ ...f, openNow: undefined });
  sp.delete('open');
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export function countActive(f: Filters): number {
  return [f.category, f.cuisine, f.agency, f.formality, f.price?.length, f.attrs?.length, f.q, f.openNow].filter(
    Boolean,
  ).length;
}
