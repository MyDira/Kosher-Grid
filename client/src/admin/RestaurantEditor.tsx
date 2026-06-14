import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, type Restaurant } from '../lib/api';
import type { Agency } from '../lib/api';
import { useFetch } from '../lib/api';
import type { Hours, ImportPreview } from '../../../shared/types';
import { CUISINES, FORMALITY, KOSHER_ATTRIBUTES, KOSHER_CATEGORIES, CATEGORY_LABEL } from '../../../shared/constants';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const EMPTY_HOURS: Hours = [[], [], [], [], [], [], []];

interface FormState {
  name: string;
  description: string;
  status: 'draft' | 'live' | 'deactivated';
  kosherCategory: 'meat' | 'dairy' | 'pareve';
  agencyId: number | '';
  kosherAttributes: string[];
  formality: number;
  priceLevel: number | '';
  cuisines: string[];
  address: string;
  city: string;
  state: string;
  zip: string;
  lat: string;
  lng: string;
  phone: string;
  website: string;
  hours: Hours | null;
  googlePlaceId: string;
  googleMapsUrl: string;
  ubereats: string;
  googleRating: number | null;
  googleReviewCount: number | null;
}

const BLANK: FormState = {
  name: '', description: '', status: 'draft', kosherCategory: 'meat', agencyId: '',
  kosherAttributes: [], formality: 3, priceLevel: '', cuisines: [],
  address: '', city: '', state: '', zip: '', lat: '', lng: '',
  phone: '', website: '', hours: null, googlePlaceId: '', googleMapsUrl: '', ubereats: '',
  googleRating: null, googleReviewCount: null,
};

const inputCls =
  'w-full rounded-xl border border-ink/15 px-3.5 py-2 text-sm outline-none focus:border-saffron focus:ring-2 focus:ring-saffron/30';
const labelCls = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-faint';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-ink/10 bg-white p-5">
      <h2 className="mb-4 font-display text-base font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function HoursEditor({ hours, onChange }: { hours: Hours | null; onChange: (h: Hours | null) => void }) {
  if (!hours) {
    return (
      <button type="button" onClick={() => onChange(EMPTY_HOURS.map(() => []))} className="rounded-full border border-ink/15 px-4 py-2 text-sm font-medium text-ink-light hover:border-ink">
        + Add hours
      </button>
    );
  }
  const update = (day: number, idx: number, field: 'open' | 'close', value: string) => {
    const next = hours.map((d) => d.map((r) => ({ ...r })));
    next[day][idx][field] = value;
    onChange(next);
  };
  const addRange = (day: number) => {
    const next = hours.map((d) => d.map((r) => ({ ...r })));
    next[day].push({ open: '11:00', close: '21:00' });
    onChange(next);
  };
  const removeRange = (day: number, idx: number) => {
    const next = hours.map((d) => d.map((r) => ({ ...r })));
    next[day].splice(idx, 1);
    onChange(next);
  };
  return (
    <div className="space-y-2">
      {DAYS.map((day, i) => (
        <div key={day} className="flex flex-wrap items-center gap-2 text-sm">
          <span className="w-24 font-medium text-ink">{day}</span>
          {hours[i].length === 0 && <span className="text-ink-faint">Closed</span>}
          {hours[i].map((r, idx) => (
            <span key={idx} className="flex items-center gap-1">
              <input type="time" value={r.open} onChange={(e) => update(i, idx, 'open', e.target.value)} className="rounded-lg border border-ink/15 px-2 py-1 text-xs" />
              –
              <input type="time" value={r.close} onChange={(e) => update(i, idx, 'close', e.target.value)} className="rounded-lg border border-ink/15 px-2 py-1 text-xs" />
              <button type="button" onClick={() => removeRange(i, idx)} className="px-1 text-ink-faint hover:text-meat">✕</button>
            </span>
          ))}
          <button type="button" onClick={() => addRange(i)} className="text-xs font-semibold text-dairy hover:underline">
            + range
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange(null)} className="text-xs text-ink-faint hover:text-meat">
        Remove hours entirely
      </button>
    </div>
  );
}

export default function RestaurantEditor() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const importUrl = searchParams.get('url');
  const suggestionId = searchParams.get('suggestionId');
  const navigate = useNavigate();

  const { data: agencies } = useFetch<Agency[]>('/api/admin/agencies');
  const [form, setForm] = useState<FormState>(BLANK);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [selectedPhotos, setSelectedPhotos] = useState<Set<number>>(new Set());
  const [existing, setExisting] = useState<Restaurant | null>(null);
  const [photoRefresh, setPhotoRefresh] = useState(0);
  const [loading, setLoading] = useState(!!importUrl || !!id);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  // Import mode: fetch the Google preview.
  useEffect(() => {
    if (!importUrl) return;
    setLoading(true);
    api<ImportPreview>('/api/admin/import/preview', { method: 'POST', body: JSON.stringify({ url: importUrl }) })
      .then((p) => {
        setPreview(p);
        setSelectedPhotos(new Set(p.photos.map((_, i) => i)));
        setForm((f) => ({
          ...f,
          name: p.name,
          address: p.address ?? '',
          city: p.city ?? '',
          state: p.state ?? '',
          zip: p.zip ?? '',
          lat: String(p.lat),
          lng: String(p.lng),
          phone: p.phone ?? '',
          website: p.website ?? '',
          hours: p.hours,
          googlePlaceId: p.placeId,
          googleMapsUrl: p.googleMapsUrl,
          googleRating: p.rating,
          googleReviewCount: p.reviewCount,
        }));
        setError(null);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [importUrl]);

  // Edit mode: load the existing restaurant.
  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api<Restaurant[]>('/api/admin/restaurants')
      .then((all) => {
        const r = all.find((x) => x.id === Number(id));
        if (!r) throw new Error('Restaurant not found');
        setExisting(r);
        setForm({
          name: r.name,
          description: r.description ?? '',
          status: r.status,
          kosherCategory: r.kosherCategory,
          agencyId: r.agencyId ?? '',
          kosherAttributes: r.kosherAttributes,
          formality: r.formality,
          priceLevel: r.priceLevel ?? '',
          cuisines: r.cuisines,
          address: r.address ?? '',
          city: r.city ?? '',
          state: r.state ?? '',
          zip: r.zip ?? '',
          lat: String(r.lat),
          lng: String(r.lng),
          phone: r.phone ?? '',
          website: r.website ?? '',
          hours: r.hours,
          googlePlaceId: r.googlePlaceId ?? '',
          googleMapsUrl: r.googleMapsUrl ?? '',
          ubereats: r.deliveryLinks.ubereats ?? '',
          googleRating: r.googleRating,
          googleReviewCount: r.googleReviewCount,
        });
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, photoRefresh]);

  const toggleCuisine = (cid: string) => {
    set({
      cuisines: form.cuisines.includes(cid) ? form.cuisines.filter((c) => c !== cid) : [...form.cuisines, cid],
    });
  };
  const toggleAttr = (a: string) => {
    set({
      kosherAttributes: form.kosherAttributes.includes(a)
        ? form.kosherAttributes.filter((x) => x !== a)
        : [...form.kosherAttributes, a],
    });
  };

  const payload = useMemo(
    () => ({
      name: form.name,
      description: form.description || null,
      status: form.status,
      kosherCategory: form.kosherCategory,
      agencyId: form.agencyId === '' ? null : Number(form.agencyId),
      kosherAttributes: form.kosherAttributes,
      formality: form.formality,
      priceLevel: form.priceLevel === '' ? null : Number(form.priceLevel),
      cuisines: form.cuisines,
      address: form.address || null,
      city: form.city || null,
      state: form.state || null,
      zip: form.zip || null,
      lat: Number(form.lat),
      lng: Number(form.lng),
      phone: form.phone || null,
      website: form.website || null,
      hours: form.hours,
      googlePlaceId: form.googlePlaceId || null,
      googleMapsUrl: form.googleMapsUrl || null,
      googleRating: form.googleRating,
      googleReviewCount: form.googleReviewCount,
      deliveryLinks: form.ubereats ? { ubereats: form.ubereats } : {},
    }),
    [form],
  );

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.cuisines.length === 0) {
      setSaveError('Pick at least one cuisine — the first one drives the map pin.');
      return;
    }
    if (!form.lat || !form.lng || Number.isNaN(Number(form.lat)) || Number.isNaN(Number(form.lng))) {
      setSaveError('Latitude and longitude are required (numbers).');
      return;
    }
    setBusy(true);
    setSaveError(null);
    try {
      if (id) {
        await api(`/api/admin/restaurants/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        const body = {
          ...payload,
          photoReferences: preview ? preview.photos.filter((_, i) => selectedPhotos.has(i)) : [],
          googleReviews: preview?.reviews ?? [],
        };
        const created = await api<Restaurant & { photoErrors: string[] }>('/api/admin/restaurants', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        if (suggestionId) {
          await api(`/api/admin/suggestions/${suggestionId}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'imported', restaurantId: created.id }),
          });
        }
        if (created.photoErrors?.length) {
          alert(`Saved, but some photos failed to download:\n${created.photoErrors.join('\n')}`);
        }
      }
      navigate('/admin');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  // ---- photo manager (edit mode) ----
  const movePhoto = async (idx: number, dir: -1 | 1) => {
    if (!existing) return;
    const photos = existing.photos;
    const other = idx + dir;
    if (other < 0 || other >= photos.length) return;
    await api(`/api/admin/photos/${photos[idx].id}`, { method: 'PATCH', body: JSON.stringify({ sortOrder: photos[other].sortOrder }) });
    await api(`/api/admin/photos/${photos[other].id}`, { method: 'PATCH', body: JSON.stringify({ sortOrder: photos[idx].sortOrder }) });
    setPhotoRefresh((n) => n + 1);
  };
  const deletePhoto = async (photoId: number) => {
    await api(`/api/admin/photos/${photoId}`, { method: 'DELETE' });
    setPhotoRefresh((n) => n + 1);
  };
  const uploadPhoto = async (file: File) => {
    const fd = new FormData();
    fd.append('photo', file);
    await api(`/api/admin/restaurants/${id}/photos`, { method: 'POST', body: fd });
    setPhotoRefresh((n) => n + 1);
  };

  if (loading) return <div className="py-20 text-center text-ink-faint">Fetching from Google…</div>;

  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-5 pb-24">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-ink">
          {id ? `Edit: ${existing?.name ?? ''}` : preview ? 'Import from Google' : 'Add restaurant'}
        </h1>
      </div>

      {error && (
        <div className="rounded-2xl border border-meat/30 bg-meat-tint p-5 text-sm text-meat">
          <p className="font-semibold">Import failed</p>
          <p className="mt-1">{error}</p>
          <p className="mt-2 text-ink-light">You can still fill in the listing manually below.</p>
        </div>
      )}

      <Section title="Basics">
        <div className="space-y-4">
          <div>
            <label className={labelCls}>Name *</label>
            <input required value={form.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Description</label>
            <textarea value={form.description} onChange={(e) => set({ description: e.target.value })} rows={3} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <div className="flex gap-2">
              {(['draft', 'live', 'deactivated'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => set({ status: s })}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition ${
                    form.status === s ? 'bg-ink text-white' : 'border border-ink/15 text-ink-light hover:border-ink'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Section>

      <Section title="Kosher">
        <div className="space-y-4">
          <div>
            <label className={labelCls}>Category *</label>
            <div className="grid grid-cols-3 gap-2">
              {KOSHER_CATEGORIES.map((c) => {
                const on = form.kosherCategory === c;
                const cls = c === 'meat' ? 'bg-meat' : c === 'dairy' ? 'bg-dairy' : 'bg-pareve';
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set({ kosherCategory: c })}
                    className={`rounded-xl py-2.5 text-sm font-bold transition ${on ? `${cls} text-white shadow` : 'border border-ink/15 text-ink-light hover:border-ink'}`}
                  >
                    {CATEGORY_LABEL[c]}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className={labelCls}>Certifying agency (hashgacha)</label>
            <select value={form.agencyId} onChange={(e) => set({ agencyId: e.target.value === '' ? '' : Number(e.target.value) })} className={inputCls}>
              <option value="">— None / unverified —</option>
              {(agencies ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} {a.shortName ? `(${a.shortName})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Kosher details</label>
            <div className="flex flex-wrap gap-2">
              {KOSHER_ATTRIBUTES.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAttr(a)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    form.kosherAttributes.includes(a) ? 'bg-saffron text-ink' : 'border border-ink/15 text-ink-light hover:border-ink'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Formality</label>
              <div className="space-y-1.5">
                {FORMALITY.map((f) => (
                  <label key={f.level} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition ${form.formality === f.level ? 'border-saffron bg-saffron-tint' : 'border-ink/10 hover:border-ink/30'}`}>
                    <input type="radio" name="formality" checked={form.formality === f.level} onChange={() => set({ formality: f.level })} className="accent-saffron-dark" />
                    <span>
                      <span className="font-medium text-ink">{f.label}</span>
                      <span className="block text-xs text-ink-faint">{f.blurb}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className={labelCls}>Price level</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => set({ priceLevel: form.priceLevel === p ? '' : p })}
                    className={`rounded-xl px-3.5 py-2 text-sm font-bold transition ${form.priceLevel === p ? 'bg-ink text-white' : 'border border-ink/15 text-ink-light hover:border-ink'}`}
                  >
                    {'$'.repeat(p)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Section>

      <Section title="Cuisines (first = primary, drives the map pin)">
        <div className="flex flex-wrap gap-2">
          {CUISINES.map((c) => {
            const idx = form.cuisines.indexOf(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleCuisine(c.id)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  idx >= 0 ? 'bg-ink text-white' : 'border border-ink/15 text-ink-light hover:border-ink'
                }`}
              >
                <span>{c.glyph}</span> {c.label}
                {idx === 0 && <span className="rounded bg-saffron px-1 text-[10px] font-bold text-ink">PRIMARY</span>}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Location & contact">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls}>Street address</label>
            <input value={form.address} onChange={(e) => set({ address: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>City</label>
            <input value={form.city} onChange={(e) => set({ city: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>State</label>
              <input value={form.state} onChange={(e) => set({ state: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>ZIP</label>
              <input value={form.zip} onChange={(e) => set({ zip: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Latitude *</label>
            <input required value={form.lat} onChange={(e) => set({ lat: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Longitude *</label>
            <input required value={form.lng} onChange={(e) => set({ lng: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Phone</label>
            <input value={form.phone} onChange={(e) => set({ phone: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Website</label>
            <input value={form.website} onChange={(e) => set({ website: e.target.value })} className={inputCls} />
          </div>
        </div>
      </Section>

      <Section title="Hours">
        <HoursEditor hours={form.hours} onChange={(h) => set({ hours: h })} />
      </Section>

      <Section title="Photos">
        {preview && (
          <div>
            <p className="mb-3 text-sm text-ink-light">
              {preview.photos.length === 0
                ? 'Google has no photos for this place — you can upload your own after saving.'
                : `Google offers ${preview.photos.length} photo${preview.photos.length === 1 ? '' : 's'}. Selected ones download to your library on save.`}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {preview.photos.map((p, i) => (
                <label key={i} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs transition ${selectedPhotos.has(i) ? 'border-saffron bg-saffron-tint' : 'border-ink/10'}`}>
                  <input
                    type="checkbox"
                    checked={selectedPhotos.has(i)}
                    onChange={(e) => {
                      const next = new Set(selectedPhotos);
                      e.target.checked ? next.add(i) : next.delete(i);
                      setSelectedPhotos(next);
                    }}
                    className="accent-saffron-dark"
                  />
                  <span>
                    <span className="font-semibold text-ink">Photo {i + 1}</span>
                    {p.attribution && <span className="block text-ink-faint">by {p.attribution}</span>}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}
        {existing && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {existing.photos.map((p, i) => (
                <div key={p.id} className="overflow-hidden rounded-xl border border-ink/10">
                  <img src={p.filePath} alt="" className="aspect-[3/2] w-full object-cover" />
                  <div className="flex items-center justify-between px-2 py-1.5 text-xs">
                    <span className="text-ink-faint">{p.source === 'google' ? 'Google' : 'Upload'}</span>
                    <span className="flex gap-1.5">
                      <button type="button" onClick={() => movePhoto(i, -1)} disabled={i === 0} className="text-ink-light hover:text-ink disabled:opacity-30">▲</button>
                      <button type="button" onClick={() => movePhoto(i, 1)} disabled={i === existing.photos.length - 1} className="text-ink-light hover:text-ink disabled:opacity-30">▼</button>
                      <button type="button" onClick={() => deletePhoto(p.id)} className="text-meat hover:underline">✕</button>
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <label className="inline-block cursor-pointer rounded-full border border-ink/15 px-4 py-2 text-sm font-medium text-ink-light hover:border-ink">
              + Upload photo
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])} />
            </label>
          </div>
        )}
        {!preview && !existing && <p className="text-sm text-ink-faint">Save first, then upload photos from the edit screen.</p>}
      </Section>

      <Section title="Links">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Google Maps URL</label>
            <input value={form.googleMapsUrl} onChange={(e) => set({ googleMapsUrl: e.target.value })} className={inputCls} placeholder="https://maps.google.com/…" />
          </div>
          <div>
            <label className={labelCls}>Uber Eats URL</label>
            <input value={form.ubereats} onChange={(e) => set({ ubereats: e.target.value })} className={inputCls} placeholder="https://www.ubereats.com/store/…" />
          </div>
        </div>
      </Section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/10 bg-white/95 px-6 py-3 backdrop-blur md:left-56">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          {saveError && <p className="text-sm text-meat">{saveError}</p>}
          <button type="button" onClick={() => navigate('/admin')} className="ml-auto rounded-full border border-ink/15 px-5 py-2 text-sm font-semibold text-ink-light hover:border-ink">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="rounded-full bg-saffron px-6 py-2 text-sm font-bold text-ink transition hover:bg-saffron-dark hover:text-white disabled:opacity-60">
            {busy ? 'Saving…' : id ? 'Save changes' : `Save as ${form.status}`}
          </button>
        </div>
      </div>
    </form>
  );
}
