import type { Hours, HoursRange } from './types';

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

const fmt = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
};

function activeRange(hours: Hours, now: Date): HoursRange | null {
  const day = now.getDay();
  const mins = now.getHours() * 60 + now.getMinutes();
  for (const r of hours[day] ?? []) {
    const o = toMin(r.open);
    const c = toMin(r.close);
    if (c > o ? mins >= o && mins < c : mins >= o) return r;
  }
  // yesterday's overnight tail (e.g. Sat 21:00–01:30 is still open early Sunday)
  for (const r of hours[(day + 6) % 7] ?? []) {
    if (toMin(r.close) < toMin(r.open) && mins < toMin(r.close)) return r;
  }
  return null;
}

export function isOpenNow(hours: Hours | null, now: Date = new Date()): boolean {
  return !!hours && activeRange(hours, now) !== null;
}

export function openStatusLabel(
  hours: Hours | null,
  now: Date = new Date(),
): { open: boolean; label: string } {
  if (!hours) return { open: false, label: 'Hours unavailable' };
  const r = activeRange(hours, now);
  return r ? { open: true, label: `Open · closes ${fmt(r.close)}` } : { open: false, label: 'Closed' };
}
