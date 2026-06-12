import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, useFetch, type Restaurant, type Suggestion } from '../lib/api';
import KosherBadge from '../components/KosherBadge';
import { cuisine } from '../../../shared/constants';

const STATUS_STYLES: Record<string, string> = {
  live: 'bg-pareve-tint text-pareve',
  draft: 'bg-saffron-tint text-saffron-dark',
  deactivated: 'bg-ink/5 text-ink-faint',
};

export default function Dashboard() {
  const [refresh, setRefresh] = useState(0);
  const navigate = useNavigate();
  const { data: suggestions } = useFetch<Suggestion[]>('/api/admin/suggestions', refresh);
  const { data: restaurants } = useFetch<Restaurant[]>('/api/admin/restaurants', refresh);
  const [importUrl, setImportUrl] = useState('');
  const [query, setQuery] = useState('');

  const bump = () => setRefresh((n) => n + 1);

  const pending = (suggestions ?? []).filter((s) => s.status === 'pending');
  const handled = (suggestions ?? []).filter((s) => s.status !== 'pending');

  const reject = async (id: number) => {
    await api(`/api/admin/suggestions/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) });
    bump();
  };

  const setStatus = async (id: number, status: string) => {
    await api(`/api/admin/restaurants/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    bump();
  };

  const remove = async (r: Restaurant) => {
    if (!confirm(`Delete "${r.name}" and all its photos? This can't be undone.`)) return;
    await api(`/api/admin/restaurants/${r.id}`, { method: 'DELETE' });
    bump();
  };

  const listed = (restaurants ?? []).filter((r) => r.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">Dashboard</h1>
        <p className="text-sm text-ink-light">
          {pending.length} pending suggestion{pending.length === 1 ? '' : 's'} · {(restaurants ?? []).length} listings
        </p>
      </div>

      <section className="rounded-2xl border border-ink/10 bg-white p-5">
        <h2 className="font-display text-base font-semibold text-ink">Suggestions queue</h2>
        {pending.length === 0 && <p className="mt-3 text-sm text-ink-faint">No pending suggestions. 🎉</p>}
        <div className="mt-3 divide-y divide-ink/5">
          {pending.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <a href={s.googleUrl} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium text-dairy hover:underline">
                  {s.googleUrl} ↗
                </a>
                <p className="mt-0.5 text-xs text-ink-light">
                  {s.note && <span>“{s.note}” · </span>}
                  {s.submitterName && <span>from {s.submitterName} · </span>}
                  {new Date(s.createdAt).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={() => navigate(`/admin/restaurants/new?url=${encodeURIComponent(s.googleUrl)}&suggestionId=${s.id}`)}
                className="rounded-full bg-saffron px-4 py-1.5 text-xs font-bold text-ink hover:bg-saffron-dark hover:text-white"
              >
                Import
              </button>
              <button onClick={() => reject(s.id)} className="rounded-full border border-ink/15 px-4 py-1.5 text-xs font-semibold text-ink-light hover:border-meat hover:text-meat">
                Reject
              </button>
            </div>
          ))}
        </div>
        {handled.length > 0 && (
          <p className="mt-2 text-xs text-ink-faint">{handled.length} previously handled.</p>
        )}
      </section>

      <section className="rounded-2xl border border-ink/10 bg-white p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-base font-semibold text-ink">Restaurants</h2>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search…"
            className="ml-auto w-44 rounded-full border border-ink/15 px-3.5 py-1.5 text-sm outline-none focus:border-saffron"
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (importUrl) navigate(`/admin/restaurants/new?url=${encodeURIComponent(importUrl)}`);
            }}
            className="flex items-center gap-2"
          >
            <input
              value={importUrl}
              onChange={(e) => setImportUrl(e.target.value)}
              placeholder="Paste Google Maps link…"
              className="w-56 rounded-full border border-ink/15 px-3.5 py-1.5 text-sm outline-none focus:border-saffron"
            />
            <button type="submit" className="rounded-full bg-ink px-4 py-1.5 text-xs font-bold text-white hover:bg-black">
              Import from link
            </button>
          </form>
          <Link to="/admin/restaurants/new" className="rounded-full border border-ink/15 px-4 py-1.5 text-xs font-semibold text-ink hover:border-ink">
            Add manually
          </Link>
        </div>

        <table className="mt-4 w-full text-sm">
          <thead>
            <tr className="border-b border-ink/10 text-left text-xs uppercase tracking-wide text-ink-faint">
              <th className="pb-2 pr-3"></th>
              <th className="pb-2 pr-3">Name</th>
              <th className="pb-2 pr-3">Kosher</th>
              <th className="pb-2 pr-3">Agency</th>
              <th className="pb-2 pr-3">Status</th>
              <th className="pb-2 pr-3">Live</th>
              <th className="pb-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/5">
            {listed.map((r) => (
              <tr key={r.id}>
                <td className="py-2.5 pr-3">
                  {r.photos[0] ? (
                    <img src={r.photos[0].filePath} alt="" className="h-10 w-14 rounded-lg object-cover" />
                  ) : (
                    <span className="flex h-10 w-14 items-center justify-center rounded-lg bg-ink/5">
                      {cuisine(r.cuisines[0])?.glyph ?? '🍽️'}
                    </span>
                  )}
                </td>
                <td className="py-2.5 pr-3 font-medium text-ink">
                  {r.name}
                  <span className="block text-xs font-normal text-ink-faint">{r.city ?? ''}</span>
                </td>
                <td className="py-2.5 pr-3"><KosherBadge category={r.kosherCategory} /></td>
                <td className="py-2.5 pr-3 text-ink-light">{r.agency?.shortName ?? '—'}</td>
                <td className="py-2.5 pr-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[r.status]}`}>{r.status}</span>
                </td>
                <td className="py-2.5 pr-3">
                  <button
                    role="switch"
                    aria-checked={r.status === 'live'}
                    onClick={() => setStatus(r.id, r.status === 'live' ? 'deactivated' : 'live')}
                    className={`relative h-5.5 h-6 w-11 rounded-full transition ${r.status === 'live' ? 'bg-pareve' : 'bg-ink/20'}`}
                    title={r.status === 'live' ? 'Deactivate' : 'Make live'}
                  >
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${r.status === 'live' ? 'left-[22px]' : 'left-0.5'}`} />
                  </button>
                </td>
                <td className="py-2.5 text-right">
                  <Link to={`/admin/restaurants/${r.id}`} className="mr-3 text-xs font-semibold text-dairy hover:underline">
                    Edit
                  </Link>
                  <button onClick={() => remove(r)} className="text-xs font-semibold text-meat hover:underline">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {listed.length === 0 && <p className="py-6 text-center text-sm text-ink-faint">No restaurants yet.</p>}
      </section>
    </div>
  );
}
