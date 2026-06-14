import type { Hours } from '../../../shared/types';
import { openStatusLabel } from '../../../shared/openNow';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const fmt = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${ampm}` : `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
};

export default function HoursTable({ hours }: { hours: Hours | null }) {
  const status = openStatusLabel(hours);
  const today = new Date().getDay();
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-5">
      <div className="mb-3 flex items-center gap-2">
        <h3 className="font-display text-base font-semibold text-ink">Hours</h3>
        <span className={`ml-auto flex items-center gap-1.5 text-sm font-medium ${status.open ? 'text-pareve' : 'text-meat'}`}>
          <span className={`h-2 w-2 rounded-full ${status.open ? 'bg-pareve' : 'bg-meat'}`} />
          {status.label}
        </span>
      </div>
      {hours ? (
        <table className="w-full text-sm">
          <tbody>
            {DAYS.map((day, i) => (
              <tr key={day} className={i === today ? 'bg-saffron-tint font-semibold text-ink' : 'text-ink-light'}>
                <td className="rounded-l-lg py-1.5 pl-2">{day}</td>
                <td className="rounded-r-lg py-1.5 pr-2 text-right">
                  {hours[i]?.length ? hours[i].map((r) => `${fmt(r.open)} – ${fmt(r.close)}`).join(', ') : 'Closed'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-sm text-ink-faint">Hours not available yet.</p>
      )}
    </div>
  );
}
