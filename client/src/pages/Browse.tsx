import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Header from '../components/Header';
import ViewToggle, { type ViewMode } from '../components/ViewToggle';
import FilterBar from '../components/FilterBar';
import RestaurantCard from '../components/RestaurantCard';
import MapPanel, { type Bounds } from '../components/MapPanel';
import SuggestModal from '../components/SuggestModal';
import { useConfig, useFetch, type Agency, type Restaurant } from '../lib/api';
import { countActive, filtersFromParams, filtersToParams, filtersToQuery } from '../lib/filters';
import { isOpenNow } from '../../../shared/openNow';

type SortMode = 'name' | 'rating';

function SkeletonCard() {
  return (
    <div className="animate-pulse overflow-hidden rounded-2xl bg-white shadow-card">
      <div className="aspect-[3/2] bg-ink/10" />
      <div className="space-y-2 p-4">
        <div className="h-4 w-2/3 rounded bg-ink/10" />
        <div className="h-3 w-1/2 rounded bg-ink/10" />
        <div className="h-3 w-1/3 rounded bg-ink/10" />
      </div>
    </div>
  );
}

export default function Browse() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => filtersFromParams(searchParams), [searchParams]);
  const setFilters = (f: typeof filters) => setSearchParams(filtersToParams(f), { replace: true });

  const [view, setViewRaw] = useState<ViewMode>(() => (sessionStorage.getItem('kg-view') as ViewMode) || 'split');
  const setView = (v: ViewMode) => {
    sessionStorage.setItem('kg-view', v);
    setViewRaw(v);
  };
  const [mobileMap, setMobileMap] = useState(false);
  const [sort, setSort] = useState<SortMode>('name');
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [searchAsMove, setSearchAsMove] = useState(true);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [suggestOpen, setSuggestOpen] = useState(false);

  const { data: config } = useConfig();
  const { data: agencies } = useFetch<Agency[]>('/api/agencies');
  const { data: restaurants, loading } = useFetch<Restaurant[]>(`/api/restaurants${filtersToQuery(filters)}`);

  const filtered = useMemo(() => {
    let items = restaurants ?? [];
    if (filters.openNow) items = items.filter((r) => isOpenNow(r.hours));
    return items;
  }, [restaurants, filters.openNow]);

  // Cards reflect the visible map area (Zillow-style); pins always show everything matching the filters.
  const listed = useMemo(() => {
    let items = filtered;
    if (bounds && view !== 'grid') {
      const [w, s, e, n] = bounds;
      items = items.filter((r) => r.lng >= w && r.lng <= e && r.lat >= s && r.lat <= n);
    }
    return [...items].sort((a, b) =>
      sort === 'rating' ? (b.googleRating ?? 0) - (a.googleRating ?? 0) : a.name.localeCompare(b.name),
    );
  }, [filtered, bounds, sort, view]);

  const showMap = view !== 'grid';
  const showList = view !== 'map';

  const cards = (
    <div className={`grid gap-4 p-4 ${view === 'grid' ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2'}`}>
      {loading
        ? Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)
        : listed.map((r) => (
            <RestaurantCard key={r.id} restaurant={r} onHover={setHoveredId} highlighted={hoveredId === r.id} />
          ))}
    </div>
  );

  const emptyState = !loading && listed.length === 0 && (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <span className="text-4xl">🍽️</span>
      <h3 className="font-display text-lg font-semibold text-ink">No spots match those filters</h3>
      <p className="max-w-xs text-sm text-ink-light">
        Try widening the map area or clearing a filter or two.
      </p>
      {countActive(filters) > 0 && (
        <button onClick={() => setFilters({})} className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white">
          Clear all filters
        </button>
      )}
    </div>
  );

  const resultsBar = (
    <div className="flex items-center justify-between px-4 pt-3 lg:px-4">
      <p className="text-sm text-ink-light">
        {loading ? 'Loading…' : `${listed.length} kosher spot${listed.length === 1 ? '' : 's'}`}
        {bounds && showMap ? ' in view' : ''}
      </p>
      <label className="flex items-center gap-2 text-sm text-ink-light">
        Sort
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortMode)}
          className="rounded-lg border border-ink/15 bg-white px-2 py-1 text-sm"
        >
          <option value="name">Name</option>
          <option value="rating">Rating</option>
        </select>
      </label>
    </div>
  );

  const mapPanel = (
    <MapPanel
      token={config?.mapboxToken ?? null}
      restaurants={filtered}
      hoveredId={hoveredId}
      onHover={setHoveredId}
      searchAsMove={searchAsMove}
      onSearchAsMoveChange={setSearchAsMove}
      onBoundsChange={setBounds}
    />
  );

  return (
    <div className="flex h-screen flex-col bg-[#f8f7f4]">
      <Header
        searchValue={filters.q}
        onSearch={(q) => setFilters({ ...filters, q: q || undefined })}
        onSuggest={() => setSuggestOpen(true)}
        right={<ViewToggle value={view} onChange={setView} />}
      />
      <FilterBar filters={filters} onChange={setFilters} agencies={agencies ?? []} />

      {/* Desktop */}
      <div className="hidden min-h-0 flex-1 md:flex">
        {showList && (
          <div className={`${showMap ? 'w-1/2 xl:w-[55%]' : 'w-full'} overflow-y-auto`}>
            {resultsBar}
            {cards}
            {emptyState}
          </div>
        )}
        {showMap && <div className={showList ? 'w-1/2 xl:w-[45%]' : 'w-full'}>{mapPanel}</div>}
      </div>

      {/* Mobile */}
      <div className="relative min-h-0 flex-1 md:hidden">
        {mobileMap ? (
          <div className="h-full">{mapPanel}</div>
        ) : (
          <div className="h-full overflow-y-auto">
            {resultsBar}
            {cards}
            {emptyState}
          </div>
        )}
        <button
          onClick={() => setMobileMap((v) => !v)}
          className="fixed bottom-6 left-1/2 z-30 -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white shadow-cardHover"
        >
          {mobileMap ? '☰ List' : '🗺 Map'}
        </button>
      </div>

      <SuggestModal open={suggestOpen} onClose={() => setSuggestOpen(false)} />
    </div>
  );
}
