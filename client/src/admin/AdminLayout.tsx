import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import Login from './Login';
import Dashboard from './Dashboard';
import RestaurantEditor from './RestaurantEditor';
import Agencies from './Agencies';

export default function AdminLayout() {
  const [admin, setAdmin] = useState<boolean | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    api<{ admin: boolean }>('/api/admin/session')
      .then((s) => setAdmin(s.admin))
      .catch(() => setAdmin(false));
  }, []);

  if (admin === null) {
    return <div className="flex h-screen items-center justify-center text-ink-faint">Checking session…</div>;
  }
  if (!admin) return <Login onLogin={() => setAdmin(true)} />;

  const logout = async () => {
    await api('/api/admin/logout', { method: 'POST' });
    navigate('/');
  };

  const navCls = ({ isActive }: { isActive: boolean }) =>
    `block rounded-lg px-3.5 py-2 text-sm font-medium transition ${
      isActive ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
    }`;

  return (
    <div className="flex min-h-screen bg-[#f8f7f4]">
      <aside className="flex w-56 shrink-0 flex-col bg-ink p-4">
        <NavLink to="/" className="mb-6 flex items-center gap-2 px-2">
          <span className="font-display text-lg font-bold text-white">
            Kosher<span className="text-saffron">Grid</span>
          </span>
          <span className="rounded bg-saffron/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-saffron">
            Admin
          </span>
        </NavLink>
        <nav className="space-y-1">
          <NavLink to="/admin" end className={navCls}>
            ⌂ Dashboard
          </NavLink>
          <NavLink to="/admin/restaurants/new" className={navCls}>
            + Add restaurant
          </NavLink>
          <NavLink to="/admin/agencies" className={navCls}>
            ✡ Agencies & trust
          </NavLink>
        </nav>
        <div className="mt-auto space-y-1">
          <NavLink to="/" className={navCls}>
            ← View site
          </NavLink>
          <button onClick={logout} className="block w-full rounded-lg px-3.5 py-2 text-left text-sm font-medium text-white/60 hover:bg-white/5 hover:text-white">
            Log out
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-6 lg:p-8">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="restaurants/new" element={<RestaurantEditor />} />
          <Route path="restaurants/:id" element={<RestaurantEditor />} />
          <Route path="agencies" element={<Agencies />} />
        </Routes>
      </main>
    </div>
  );
}
