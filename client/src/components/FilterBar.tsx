import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Agency } from '../lib/api';
import type { Filters } from '../lib/filters';
import { CUISINES, FORMALITY, KOSHER_ATTRIBUTES, cuisine, formalityLabel } from '../../../shared/constants';

function Dropdown({ label, active, children }: { label: string; active?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
          active
            ? 'border-saffron bg-saffron-tint text-ink'
            : 'border-ink/15 bg-white text-ink-light hover:border-ink/30'
        }`}
      >
        {label}
        <span className={`text-[10px] transition ${open ? 'rotate-180' : ''}`}>▼</span>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-2 max-h-80 w-64 overflow-y-auto rounded-xl border border-ink/10 bg-white p-2 shadow-cardHover">
          {children}
        </div>
      )}
    </div>
  );
}

function Option({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
        selected ? 'bg-saffron-tint font-semibold text-ink' : 'text-ink-light hover:bg-ink/5'
      }`}
    >
      {children}
      {selected && <span className="ml-auto text-saffron-dark">✓</span>}
    </button>
  );
}

const CATEGORY_OPTIONS = [
  { value: undefined, label: 'All' },
  { value: 'meat', label: 'Meat', cls: 'data-[on=true]:bg-meat data-[on=true]:text-white' },
  { value: 'dairy', label: 'Dairy', cls: 'data-[on=true]:bg-dairy data-[on=true]:text-white' },
  { value: 'pareve', label: 'Pareve', cls: 'data-[on=true]:bg-pareve data-[on=true]:text-white' },
] as const;

export default function FilterBar({
  filters,
  onChange,
  agencies,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
  agencies: Agency[];
}) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const toggleArr = (key: 'attrs', value: string) => {
    const cur = filters[key] ?? [];
    const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
    set({ [key]: next.length ? next : undefined });
  };
  const togglePrice = (p: number) => {
    const cur = filters.price ?? [];
    const next = cur.includes(p) ? cur.filter((v) => v !== p) : [...cur, p];
    set({ price: next.length ? next : undefined });
  };

  const chips: { label: string; clear: () => void }[] = [];
  if (filters.cuisine) chips.push({ label: cuisine(filters.cuisine)?.label ?? filters.cuisine, clear: () => set({ cuisine: undefined }) });
  if (filters.agency) {
    const a = agencies.find((x) => x.id === filters.agency);
    chips.push({ label: a?.shortName ?? a?.name ?? 'Agency', clear: () => set({ agency: undefined }) });
  }
  if (filters.formality) chips.push({ label: formalityLabel(filters.formality), clear: () => set({ formality: undefined }) });
  if (filters.price?.length) chips.push({ label: filters.price.map((p) => '$'.repeat(p)).join(', '), clear: () => set({ price: undefined }) });
  for (const a of filters.attrs ?? []) chips.push({ label: a, clear: () => toggleArr('attrs', a) });
  if (filters.q) chips.push({ label: `“${filters.q}”`, clear: () => set({ q: undefined }) });

  return (
    <div className="border-b border-ink/10 bg-white">
      <div className="flex items-center gap-2.5 overflow-x-auto px-4 py-2.5 lg:px-6">
        <div className="flex shrink-0 items-center rounded-full border border-ink/15 bg-white p-0.5">
          {CATEGORY_OPTIONS.map((o) => {
            const on = filters.category === o.value || (!filters.category && !o.value);
            const onColor =
              o.value === 'meat' ? 'bg-meat text-white' : o.value === 'dairy' ? 'bg-dairy text-white' : o.value === 'pareve' ? 'bg-pareve text-white' : 'bg-ink text-white';
            return (
              <button
                key={o.label}
                onClick={() => set({ category: o.value })}
                className={`rounded-full px-3 py-1 text-sm font-medium transition ${on ? onColor : 'text-ink-light hover:bg-ink/5'}`}
              >
                {o.label}
              </button>
            );
          })}
        </div>

        <Dropdown label="Cuisine" active={!!filters.cuisine}>
          {CUISINES.map((c) => (
            <Option key={c.id} selected={filters.cuisine === c.id} onClick={() => set({ cuisine: filters.cuisine === c.id ? undefined : c.id })}>
              <span>{c.glyph}</span> {c.label}
            </Option>
          ))}
        </Dropdown>

        <Dropdown label="Hashgacha" active={!!filters.agency}>
          {agencies.length === 0 && <p className="px-3 py-2 text-sm text-ink-faint">No agencies yet</p>}
          {agencies.map((a) => (
            <Option key={a.id} selected={filters.agency === a.id} onClick={() => set({ agency: filters.agency === a.id ? undefined : a.id })}>
              {a.symbolPath && <img src={a.symbolPath} alt="" className="h-5 w-5 rounded object-contain" />}
              {a.shortName ?? a.name}
            </Option>
          ))}
        </Dropdown>

        <Dropdown label="Formality" active={!!filters.formality}>
          {FORMALITY.map((f) => (
            <Option key={f.level} selected={filters.formality === f.level} onClick={() => set({ formality: filters.formality === f.level ? undefined : f.level })}>
              <span className="flex flex-col">
                <span>{f.label}</span>
                <span className="text-xs font-normal text-ink-faint">{f.blurb}</span>
              </span>
            </Option>
          ))}
        </Dropdown>

        <Dropdown label="Price" active={!!filters.price?.length}>
          {[1, 2, 3, 4].map((p) => (
            <Option key={p} selected={!!filters.price?.includes(p)} onClick={() => togglePrice(p)}>
              {'$'.repeat(p)}
            </Option>
          ))}
        </Dropdown>

        <Dropdown label="Kosher details" active={!!filters.attrs?.length}>
          {KOSHER_ATTRIBUTES.map((a) => (
            <Option key={a} selected={!!filters.attrs?.includes(a)} onClick={() => toggleArr('attrs', a)}>
              {a}
            </Option>
          ))}
        </Dropdown>

        <button
          onClick={() => set({ openNow: filters.openNow ? undefined : true })}
          className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
            filters.openNow ? 'border-pareve bg-pareve text-white' : 'border-ink/15 bg-white text-ink-light hover:border-ink/30'
          }`}
        >
          ● Open Now
        </button>
      </div>

      {chips.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto px-4 pb-2.5 lg:px-6">
          {chips.map((c, i) => (
            <button
              key={i}
              onClick={c.clear}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-ink/5 px-3 py-1 text-xs font-medium text-ink hover:bg-ink/10"
            >
              {c.label} <span className="text-ink-faint">✕</span>
            </button>
          ))}
          <button onClick={() => onChange({})} className="shrink-0 text-xs font-semibold text-saffron-dark hover:underline">
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
