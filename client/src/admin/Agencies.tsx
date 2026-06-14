import { useState } from 'react';
import { api, useFetch, type Agency } from '../lib/api';

const inputCls =
  'w-full rounded-xl border border-ink/15 px-3.5 py-2 text-sm outline-none focus:border-saffron focus:ring-2 focus:ring-saffron/30';

function TrustStars({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <span className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(value === n ? null : n)}
          className={`text-lg leading-none transition ${value != null && n <= value ? 'text-saffron-dark' : 'text-ink/15 hover:text-saffron/60'}`}
          title={`Trust level ${n}`}
        >
          ★
        </button>
      ))}
    </span>
  );
}

function AgencyForm({
  initial,
  onSaved,
  onCancel,
}: {
  initial?: Agency;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [shortName, setShortName] = useState(initial?.shortName ?? '');
  const [website, setWebsite] = useState(initial?.website ?? '');
  const [trustLevel, setTrustLevel] = useState<number | null>(initial?.trustLevel ?? null);
  const [trustNote, setTrustNote] = useState(initial?.trustNote ?? '');
  const [symbol, setSymbol] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('name', name);
      if (shortName) fd.append('shortName', shortName);
      if (website) fd.append('website', website);
      if (trustLevel != null) fd.append('trustLevel', String(trustLevel));
      if (trustNote) fd.append('trustNote', trustNote);
      if (symbol) fd.append('symbol', symbol);
      await api(initial ? `/api/admin/agencies/${initial.id}` : '/api/admin/agencies', {
        method: initial ? 'PUT' : 'POST',
        body: fd,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-saffron/40 bg-saffron-tint/40 p-4 sm:grid-cols-2">
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name (e.g. Orthodox Union) *" className={inputCls} />
      <input value={shortName} onChange={(e) => setShortName(e.target.value)} placeholder="Short name (e.g. OU)" className={inputCls} />
      <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="Website" className={inputCls} />
      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-ink/25 px-3.5 py-2 text-sm text-ink-light hover:border-ink">
        <span>🖼 {symbol ? symbol.name : initial?.symbolPath ? 'Replace symbol image' : 'Upload symbol image'}</span>
        <input type="file" accept="image/*" className="hidden" onChange={(e) => setSymbol(e.target.files?.[0] ?? null)} />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-faint">Trust level</span>
        <TrustStars value={trustLevel} onChange={setTrustLevel} />
        <input value={trustNote} onChange={(e) => setTrustNote(e.target.value)} placeholder="Short explanation (e.g. universally accepted)" className={`${inputCls} flex-1`} />
      </div>
      {error && <p className="text-sm text-meat sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={busy} className="rounded-full bg-ink px-5 py-2 text-sm font-bold text-white hover:bg-black disabled:opacity-50">
          {busy ? 'Saving…' : initial ? 'Save agency' : 'Add agency'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-full border border-ink/15 px-5 py-2 text-sm font-semibold text-ink-light hover:border-ink">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export default function Agencies() {
  const [refresh, setRefresh] = useState(0);
  const { data: agencies } = useFetch<Agency[]>('/api/admin/agencies', refresh);
  const { data: settings } = useFetch<{ showTrustPublic: boolean }>('/api/admin/settings', refresh);
  const [editing, setEditing] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const bump = () => {
    setRefresh((n) => n + 1);
    setEditing(null);
    setAdding(false);
  };

  const remove = async (a: Agency) => {
    if (!confirm(`Delete "${a.name}"?`)) return;
    try {
      await api(`/api/admin/agencies/${a.id}`, { method: 'DELETE' });
      bump();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const toggleTrustVisibility = async () => {
    await api('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ showTrustPublic: !settings?.showTrustPublic }),
    });
    bump();
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Agencies & trust</h1>
          <p className="text-sm text-ink-light">Kashrut organizations, their symbols, and your private trust ratings.</p>
        </div>
        <button onClick={() => setAdding((v) => !v)} className="rounded-full bg-saffron px-4 py-2 text-sm font-bold text-ink hover:bg-saffron-dark hover:text-white">
          + Add agency
        </button>
      </div>

      {adding && <AgencyForm onSaved={bump} onCancel={() => setAdding(false)} />}

      <div className="space-y-3">
        {(agencies ?? []).map((a) =>
          editing === a.id ? (
            <AgencyForm key={a.id} initial={a} onSaved={bump} onCancel={() => setEditing(null)} />
          ) : (
            <div key={a.id} className="flex items-center gap-4 rounded-2xl border border-ink/10 bg-white p-4">
              {a.symbolPath ? (
                <img src={a.symbolPath} alt={a.name} className="h-12 w-12 rounded-lg border border-ink/10 object-contain p-1" />
              ) : (
                <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-ink/5 font-display text-sm font-bold text-ink">
                  {(a.shortName ?? a.name).slice(0, 3)}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">
                  {a.name} {a.shortName && <span className="font-normal text-ink-faint">({a.shortName})</span>}
                </p>
                <p className="truncate text-xs text-ink-light">
                  {a.trustLevel != null ? (
                    <>
                      <span className="text-saffron-dark">{'★'.repeat(a.trustLevel)}</span>
                      <span className="text-ink/15">{'★'.repeat(5 - a.trustLevel)}</span>
                      {a.trustNote && <span> — {a.trustNote}</span>}
                    </>
                  ) : (
                    'No trust level set'
                  )}
                </p>
              </div>
              <button onClick={() => setEditing(a.id)} className="text-xs font-semibold text-dairy hover:underline">
                Edit
              </button>
              <button onClick={() => remove(a)} className="text-xs font-semibold text-meat hover:underline">
                Delete
              </button>
            </div>
          ),
        )}
      </div>

      <div className="flex items-center gap-4 rounded-2xl border border-ink/10 bg-white p-5">
        <div className="flex-1">
          <p className="font-semibold text-ink">Show trust levels to the public</p>
          <p className="text-sm text-ink-light">
            When off (default), trust ratings and notes stay admin-only. When on, they appear on listing pages next to the agency.
          </p>
        </div>
        <button
          role="switch"
          aria-checked={!!settings?.showTrustPublic}
          onClick={toggleTrustVisibility}
          className={`relative h-7 w-[52px] shrink-0 rounded-full transition ${settings?.showTrustPublic ? 'bg-pareve' : 'bg-ink/20'}`}
        >
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${settings?.showTrustPublic ? 'left-[26px]' : 'left-1'}`} />
        </button>
      </div>
    </div>
  );
}
