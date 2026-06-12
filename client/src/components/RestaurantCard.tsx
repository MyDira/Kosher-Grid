import { Link } from 'react-router-dom';
import type { Restaurant } from '../lib/api';
import { CATEGORY_HEX, cuisine, formalityLabel } from '../../../shared/constants';
import { openStatusLabel } from '../../../shared/openNow';
import KosherBadge from './KosherBadge';

export default function RestaurantCard({
  restaurant: r,
  onHover,
  highlighted,
}: {
  restaurant: Restaurant;
  onHover?: (id: number | null) => void;
  highlighted?: boolean;
}) {
  const primary = cuisine(r.cuisines[0]);
  const status = openStatusLabel(r.hours);
  const photo = r.photos[0];

  return (
    <Link
      to={`/restaurant/${r.slug}`}
      onMouseEnter={() => onHover?.(r.id)}
      onMouseLeave={() => onHover?.(null)}
      className={`group flex flex-col overflow-hidden rounded-2xl bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-cardHover ${
        highlighted ? 'ring-2 ring-saffron' : ''
      }`}
    >
      <div className="relative aspect-[3/2] overflow-hidden bg-ink/5">
        <div className="absolute inset-x-0 top-0 z-10 h-1" style={{ background: CATEGORY_HEX[r.kosherCategory] }} />
        {photo ? (
          <img
            src={photo.filePath}
            alt={r.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-5xl">{primary?.glyph ?? '🍽️'}</div>
        )}
        <div className="absolute left-3 top-3 z-10">
          <KosherBadge category={r.kosherCategory} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-base font-semibold leading-snug text-ink">{r.name}</h3>
          {r.agency?.symbolPath && (
            <img
              src={r.agency.symbolPath}
              alt={r.agency.shortName ?? r.agency.name}
              title={r.agency.name}
              className="h-6 w-6 shrink-0 rounded object-contain"
            />
          )}
        </div>
        <p className="text-sm text-ink-light">
          {primary?.glyph} {primary?.label ?? r.cuisines[0]} · {formalityLabel(r.formality)}
        </p>
        {r.agency && !r.agency.symbolPath && (
          <p className="text-xs text-ink-faint">Certified by {r.agency.shortName ?? r.agency.name}</p>
        )}
        <div className="mt-auto flex items-center gap-3 pt-2 text-xs">
          <span className={`flex items-center gap-1.5 font-medium ${status.open ? 'text-pareve' : 'text-ink-faint'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${status.open ? 'bg-pareve' : 'bg-ink-faint'}`} />
            {status.label}
          </span>
          {r.priceLevel && <span className="text-ink-light">{'$'.repeat(r.priceLevel)}</span>}
          {r.googleRating && (
            <span className="ml-auto font-medium text-ink">
              ★ {r.googleRating.toFixed(1)}
              {r.googleReviewCount ? <span className="font-normal text-ink-faint"> ({r.googleReviewCount})</span> : null}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
