import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <svg viewBox="0 0 100 100" className="h-8 w-8" aria-hidden>
        <rect x="8" y="8" width="38" height="38" rx="10" fill="#e8a020" />
        <rect x="54" y="8" width="38" height="38" rx="10" fill="#16243a" />
        <rect x="8" y="54" width="38" height="38" rx="10" fill="#16243a" />
        <rect x="54" y="54" width="38" height="38" rx="10" fill="#e8a020" />
      </svg>
      <span className="font-display text-xl font-bold tracking-tight text-ink">
        Kosher<span className="text-saffron-dark">Grid</span>
      </span>
    </Link>
  );
}

export default function Header({
  searchValue,
  onSearch,
  onSuggest,
  right,
}: {
  searchValue?: string;
  onSearch?: (q: string) => void;
  onSuggest?: () => void;
  right?: ReactNode;
}) {
  const [draft, setDraft] = useState(searchValue ?? '');
  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-white/95 backdrop-blur">
      <div className="flex h-16 items-center gap-4 px-4 lg:px-6">
        <Logo />
        {onSearch && (
          <form
            className="relative hidden max-w-md flex-1 sm:block"
            onSubmit={(e) => {
              e.preventDefault();
              onSearch(draft.trim());
            }}
          >
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint">⌕</span>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Search restaurants or cuisines…"
              className="w-full rounded-full border border-ink/15 bg-white py-2 pl-9 pr-4 text-sm outline-none transition focus:border-saffron focus:ring-2 focus:ring-saffron/30"
            />
          </form>
        )}
        <div className="ml-auto flex items-center gap-3">
          {right}
          {onSuggest && (
            <button
              onClick={onSuggest}
              className="rounded-full bg-saffron px-4 py-2 text-sm font-semibold text-ink shadow-sm transition hover:bg-saffron-dark hover:text-white"
            >
              + Suggest a Spot
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
