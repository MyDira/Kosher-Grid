import { useEffect, useMemo, useRef, useState } from 'react';
import MapGL, { Marker, Popup, type MapRef } from 'react-map-gl';
import Supercluster from 'supercluster';
import { Link } from 'react-router-dom';
import type { Restaurant } from '../lib/api';
import { CATEGORY_HEX, NY_METRO, cuisine } from '../../../shared/constants';
import { openStatusLabel } from '../../../shared/openNow';
import KosherBadge from './KosherBadge';

export type Bounds = [number, number, number, number]; // [west, south, east, north]

const MAP_STYLE = 'mapbox://styles/mapbox/streets-v12';

export function CuisinePin({
  restaurant: r,
  hovered,
  onClick,
  onHover,
}: {
  restaurant: Pick<Restaurant, 'kosherCategory' | 'cuisines'>;
  hovered?: boolean;
  onClick?: () => void;
  onHover?: (on: boolean) => void;
}) {
  const hex = CATEGORY_HEX[r.kosherCategory];
  const glyph = cuisine(r.cuisines[0])?.glyph ?? '🍽️';
  return (
    <div
      className={`relative cursor-pointer transition-transform duration-150 ${hovered ? 'z-20 scale-125' : ''}`}
      onClick={onClick}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
    >
      <div
        className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-base shadow-md"
        style={{ border: `3px solid ${hex}`, boxShadow: hovered ? `0 0 0 3px rgba(232,160,32,.55), 0 2px 8px rgba(22,36,58,.3)` : undefined }}
      >
        {glyph}
      </div>
      <div
        className="absolute left-1/2 top-[calc(100%-2px)] -translate-x-1/2"
        style={{ width: 0, height: 0, borderLeft: '6px solid transparent', borderRight: '6px solid transparent', borderTop: `8px solid ${hex}` }}
      />
    </div>
  );
}

export function MapSetupCard() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-saffron-tint/60 p-8">
      <div className="max-w-sm rounded-2xl border border-saffron/40 bg-white p-6 shadow-card">
        <div className="mb-3 text-3xl">🗺️</div>
        <h3 className="font-display text-lg font-semibold text-ink">Add your free Mapbox token</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-ink-light">
          <li>
            Create a free account at{' '}
            <a href="https://account.mapbox.com" target="_blank" rel="noreferrer" className="font-medium text-saffron-dark underline">
              account.mapbox.com
            </a>
          </li>
          <li>Copy your <span className="font-medium">Default public token</span></li>
          <li>
            Paste it into <code className="rounded bg-ink/5 px-1.5 py-0.5 text-xs">.env</code> as{' '}
            <code className="rounded bg-ink/5 px-1.5 py-0.5 text-xs">MAPBOX_TOKEN=pk.…</code> and restart{' '}
            <code className="rounded bg-ink/5 px-1.5 py-0.5 text-xs">npm run dev</code>
          </li>
        </ol>
      </div>
    </div>
  );
}

interface PointProps {
  cluster: boolean;
  restaurantId: number;
}

export default function MapPanel({
  token,
  restaurants,
  hoveredId,
  onHover,
  searchAsMove,
  onSearchAsMoveChange,
  onBoundsChange,
}: {
  token: string | null;
  restaurants: Restaurant[];
  hoveredId: number | null;
  onHover: (id: number | null) => void;
  searchAsMove: boolean;
  onSearchAsMoveChange: (v: boolean) => void;
  onBoundsChange: (b: Bounds | null) => void;
}) {
  const mapRef = useRef<MapRef>(null);
  const [viewState, setViewState] = useState({ latitude: NY_METRO.lat, longitude: NY_METRO.lng, zoom: NY_METRO.zoom });
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [popupId, setPopupId] = useState<number | null>(null);
  const didFit = useRef(false);

  const byId = useMemo(() => new Map(restaurants.map((r) => [r.id, r])), [restaurants]);

  const index = useMemo(() => {
    const sc = new Supercluster<PointProps>({ radius: 50, maxZoom: 16 });
    sc.load(
      restaurants.map((r) => ({
        type: 'Feature' as const,
        properties: { cluster: false, restaurantId: r.id },
        geometry: { type: 'Point' as const, coordinates: [r.lng, r.lat] },
      })),
    );
    return sc;
  }, [restaurants]);

  const clusters = useMemo(() => {
    const b: Bounds = bounds ?? [-180, -85, 180, 85];
    return index.getClusters(b, Math.floor(viewState.zoom));
  }, [index, bounds, viewState.zoom]);

  const refreshBounds = () => {
    const map = mapRef.current?.getMap();
    if (!map) return null;
    const b = map.getBounds()!.toArray().flat() as Bounds;
    setBounds(b);
    return b;
  };

  // Fit to the data once on first load.
  useEffect(() => {
    if (didFit.current || restaurants.length === 0 || !mapRef.current) return;
    didFit.current = true;
    const lngs = restaurants.map((r) => r.lng);
    const lats = restaurants.map((r) => r.lat);
    mapRef.current.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 70, duration: 900, maxZoom: 13 },
    );
  }, [restaurants]);

  if (!token) return <MapSetupCard />;

  const popup = popupId != null ? byId.get(popupId) : null;

  return (
    <div className="relative h-full w-full">
      <MapGL
        ref={mapRef}
        mapboxAccessToken={token}
        mapStyle={MAP_STYLE}
        {...viewState}
        onMove={(e) => setViewState(e.viewState)}
        onLoad={refreshBounds}
        onMoveEnd={() => {
          const b = refreshBounds();
          if (searchAsMove) onBoundsChange(b);
        }}
        style={{ width: '100%', height: '100%' }}
        attributionControl={false}
      >
        {clusters.map((c) => {
          const [lng, lat] = c.geometry.coordinates;
          if (c.properties.cluster) {
            const count = (c.properties as { point_count: number }).point_count;
            const clusterId = (c as { id?: number }).id!;
            return (
              <Marker key={`cluster-${clusterId}`} longitude={lng} latitude={lat}>
                <button
                  onClick={() => {
                    const zoom = Math.min(index.getClusterExpansionZoom(clusterId), 17);
                    mapRef.current?.flyTo({ center: [lng, lat], zoom, duration: 500 });
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-ink font-display text-sm font-semibold text-white shadow-md ring-4 ring-ink/20 transition hover:scale-110"
                >
                  {count}
                </button>
              </Marker>
            );
          }
          const r = byId.get(c.properties.restaurantId);
          if (!r) return null;
          return (
            <Marker key={r.id} longitude={r.lng} latitude={r.lat} anchor="bottom">
              <CuisinePin
                restaurant={r}
                hovered={hoveredId === r.id}
                onClick={() => setPopupId(r.id)}
                onHover={(on) => onHover(on ? r.id : null)}
              />
            </Marker>
          );
        })}

        {popup && (
          <Popup
            longitude={popup.lng}
            latitude={popup.lat}
            anchor="bottom"
            offset={28}
            onClose={() => setPopupId(null)}
            closeButton={false}
            maxWidth="260px"
          >
            <Link to={`/restaurant/${popup.slug}`} className="block w-60 overflow-hidden">
              {popup.photos[0] && (
                <img src={popup.photos[0].filePath} alt={popup.name} className="h-28 w-full rounded-lg object-cover" />
              )}
              <div className="px-1 pb-1 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-semibold text-ink">{popup.name}</span>
                  <KosherBadge category={popup.kosherCategory} />
                </div>
                <p className={`mt-1 text-xs ${openStatusLabel(popup.hours).open ? 'text-pareve' : 'text-ink-faint'}`}>
                  {openStatusLabel(popup.hours).label}
                </p>
                <p className="mt-1 text-xs font-semibold text-saffron-dark">View details →</p>
              </div>
            </Link>
          </Popup>
        )}
      </MapGL>

      <label className="absolute left-3 top-3 flex cursor-pointer items-center gap-2 rounded-full bg-white/95 px-3.5 py-2 text-xs font-medium text-ink shadow-card backdrop-blur">
        <input
          type="checkbox"
          checked={searchAsMove}
          onChange={(e) => {
            onSearchAsMoveChange(e.target.checked);
            onBoundsChange(e.target.checked ? bounds : null);
          }}
          className="h-3.5 w-3.5 accent-saffron-dark"
        />
        Search as the map moves
      </label>
    </div>
  );
}
