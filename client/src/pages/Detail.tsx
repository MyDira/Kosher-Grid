import { Link, useParams } from 'react-router-dom';
import MapGL, { Marker } from 'react-map-gl';
import Header from '../components/Header';
import Gallery from '../components/Gallery';
import HoursTable from '../components/HoursTable';
import KosherBadge from '../components/KosherBadge';
import { CuisinePin } from '../components/MapPanel';
import { useConfig, useFetch, type Restaurant } from '../lib/api';
import { FORMALITY, cuisine, formalityLabel } from '../../../shared/constants';

function NotFound() {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-24 text-center">
      <span className="text-5xl">🧭</span>
      <h1 className="font-display text-2xl font-bold text-ink">We couldn't find that spot</h1>
      <p className="text-ink-light">It may have been removed, or the link is off.</p>
      <Link to="/" className="mt-2 rounded-full bg-saffron px-5 py-2.5 text-sm font-semibold text-ink hover:bg-saffron-dark hover:text-white">
        ← Back to the map
      </Link>
    </div>
  );
}

export default function Detail() {
  const { slug } = useParams();
  const { data: r, error, loading } = useFetch<Restaurant>(slug ? `/api/restaurants/${slug}` : null);
  const { data: config } = useConfig();
  const { data: session } = useFetch<{ admin: boolean }>('/api/admin/session');

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8f7f4]">
        <Header />
        <div className="mx-auto max-w-5xl animate-pulse px-4 py-8">
          <div className="aspect-[3/1] rounded-2xl bg-ink/10" />
          <div className="mt-6 h-8 w-1/2 rounded bg-ink/10" />
          <div className="mt-3 h-4 w-1/3 rounded bg-ink/10" />
        </div>
      </div>
    );
  }
  if (error || !r) {
    return (
      <div className="min-h-screen bg-[#f8f7f4]">
        <Header />
        <NotFound />
      </div>
    );
  }

  const formality = FORMALITY.find((f) => f.level === r.formality);

  return (
    <div className="min-h-screen bg-[#f8f7f4] pb-16">
      <Header />
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <Link to="/" className="text-sm font-medium text-ink-light hover:text-ink">
          ← Back to all spots
        </Link>

        {session?.admin && r.status !== 'live' && (
          <div className="mt-3 rounded-xl border border-saffron bg-saffron-tint px-4 py-3 text-sm font-medium text-ink">
            This listing is <span className="font-bold">{r.status}</span> — only admins can see it.
          </div>
        )}

        <div className="mt-4">
          <Gallery photos={r.photos} name={r.name} />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink">{r.name}</h1>
          <KosherBadge category={r.kosherCategory} size="lg" />
        </div>

        {r.kosherAttributes.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {r.kosherAttributes.map((a) => (
              <span key={a} className="rounded-full border border-ink/10 bg-white px-3 py-1 text-xs font-medium text-ink-light">
                {a}
              </span>
            ))}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-light">
          {r.cuisines.map((c) => {
            const info = cuisine(c);
            return (
              <span key={c} className="flex items-center gap-1">
                <span>{info?.glyph}</span> {info?.label ?? c}
              </span>
            );
          })}
          <span className="flex items-center gap-1.5" title={formality?.blurb}>
            <span className="tracking-tighter text-saffron-dark">
              {'●'.repeat(r.formality)}
              <span className="text-ink/15">{'●'.repeat(5 - r.formality)}</span>
            </span>
            {formalityLabel(r.formality)}
          </span>
          {r.priceLevel && <span>{'$'.repeat(r.priceLevel)}</span>}
          {r.googleRating && (
            <span className="font-medium text-ink">
              ★ {r.googleRating.toFixed(1)} <span className="font-normal text-ink-faint">({r.googleReviewCount} Google reviews)</span>
            </span>
          )}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-6">
            {r.description && <p className="text-[15px] leading-relaxed text-ink-light">{r.description}</p>}
            <HoursTable hours={r.hours} />
            {r.reviews && r.reviews.length > 0 && (
              <div className="rounded-2xl border border-ink/10 bg-white p-5">
                <h3 className="mb-4 font-display text-base font-semibold text-ink">Reviews</h3>
                <div className="space-y-4">
                  {r.reviews.map((rev) => (
                    <div key={rev.id} className="border-b border-ink/5 pb-4 last:border-0 last:pb-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-semibold text-ink">{rev.authorName}</span>
                        <span className="text-saffron-dark">{'★'.repeat(Math.round(rev.rating))}</span>
                        <span className="ml-auto text-xs text-ink-faint">{rev.reviewTime}</span>
                      </div>
                      {rev.text && <p className="mt-1.5 text-sm leading-relaxed text-ink-light">{rev.text}</p>}
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-ink-faint">Reviews imported from Google.</p>
              </div>
            )}
          </div>

          <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            <div className="rounded-2xl border border-ink/10 bg-white p-5">
              {r.agency && (
                <div className="flex items-center gap-3 border-b border-ink/5 pb-4">
                  {r.agency.symbolPath ? (
                    <img src={r.agency.symbolPath} alt={r.agency.name} className="h-12 w-12 rounded-lg border border-ink/10 object-contain p-1" />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-ink/5 font-display text-sm font-bold text-ink">
                      {(r.agency.shortName ?? r.agency.name).slice(0, 3)}
                    </span>
                  )}
                  <div>
                    <p className="text-xs uppercase tracking-wide text-ink-faint">Certified by</p>
                    <p className="font-semibold text-ink">{r.agency.name}</p>
                    {r.agency.website && (
                      <a href={r.agency.website} target="_blank" rel="noreferrer" className="text-xs text-saffron-dark hover:underline">
                        {new URL(r.agency.website).hostname}
                      </a>
                    )}
                    {config?.showTrustPublic && r.agency.trustLevel != null && (
                      <p className="mt-1 text-xs text-ink-light" title={r.agency.trustNote ?? undefined}>
                        Trust: <span className="font-semibold text-ink">{r.agency.trustLevel}/5</span>
                        {r.agency.trustNote ? ` — ${r.agency.trustNote}` : ''}
                      </p>
                    )}
                  </div>
                </div>
              )}
              <div className="space-y-2 pt-4 text-sm text-ink-light">
                {(r.address || r.city) && (
                  <p>
                    📍 {r.address}
                    {r.address && r.city ? ', ' : ''}
                    {r.city}
                    {r.state ? `, ${r.state}` : ''} {r.zip ?? ''}
                  </p>
                )}
                {r.phone && (
                  <p>
                    📞{' '}
                    <a href={`tel:${r.phone.replace(/[^\d+]/g, '')}`} className="hover:text-ink hover:underline">
                      {r.phone}
                    </a>
                  </p>
                )}
                {r.website && (
                  <p>
                    🔗{' '}
                    <a href={r.website} target="_blank" rel="noreferrer" className="hover:text-ink hover:underline">
                      {new URL(r.website).hostname}
                    </a>
                  </p>
                )}
              </div>
              <div className="mt-4 space-y-2">
                {r.googleMapsUrl && (
                  <a
                    href={r.googleMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-ink hover:text-white"
                  >
                    Open in Google Maps ↗
                  </a>
                )}
                {r.deliveryLinks.ubereats && (
                  <a
                    href={r.deliveryLinks.ubereats}
                    target="_blank"
                    rel="noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black"
                  >
                    Order on Uber Eats ↗
                  </a>
                )}
              </div>
            </div>

            <div className="h-56 overflow-hidden rounded-2xl border border-ink/10">
              {config?.mapboxToken ? (
                <MapGL
                  mapboxAccessToken={config.mapboxToken}
                  initialViewState={{ latitude: r.lat, longitude: r.lng, zoom: 13.5 }}
                  mapStyle="mapbox://styles/mapbox/streets-v12"
                  style={{ width: '100%', height: '100%' }}
                  attributionControl={false}
                >
                  <Marker longitude={r.lng} latitude={r.lat} anchor="bottom">
                    <CuisinePin restaurant={r} />
                  </Marker>
                </MapGL>
              ) : (
                <div className="flex h-full items-center justify-center bg-saffron-tint/50 text-sm text-ink-light">
                  Map appears once a Mapbox token is set
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
