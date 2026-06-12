export type ViewMode = 'grid' | 'split' | 'map';

const OPTIONS: { value: ViewMode; label: string; icon: string }[] = [
  { value: 'grid', label: 'Grid', icon: '▦' },
  { value: 'split', label: 'Split', icon: '◧' },
  { value: 'map', label: 'Map', icon: '🗺' },
];

export default function ViewToggle({ value, onChange }: { value: ViewMode; onChange: (v: ViewMode) => void }) {
  return (
    <div className="hidden items-center rounded-full border border-ink/10 bg-white p-1 shadow-sm md:flex">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
            value === o.value ? 'bg-ink text-white shadow' : 'text-ink-light hover:bg-ink/5'
          }`}
        >
          <span aria-hidden>{o.icon}</span>
          {o.label}
        </button>
      ))}
    </div>
  );
}
