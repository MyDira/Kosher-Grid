import { useEffect, useState } from 'react';
import type { Photo } from '../../../shared/types';

export default function Gallery({ photos, name }: { photos: Photo[]; name: string }) {
  const [lightbox, setLightbox] = useState<number | null>(null);

  useEffect(() => {
    if (lightbox == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowRight') setLightbox((i) => (i == null ? null : (i + 1) % photos.length));
      if (e.key === 'ArrowLeft') setLightbox((i) => (i == null ? null : (i - 1 + photos.length) % photos.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, photos.length]);

  if (photos.length === 0) {
    return (
      <div className="flex aspect-[3/1] items-center justify-center rounded-2xl bg-ink/5 text-5xl">🍽️</div>
    );
  }

  const thumbs = photos.slice(1, 5);

  return (
    <>
      <div className="grid grid-cols-1 gap-2 overflow-hidden rounded-2xl md:grid-cols-2">
        <button onClick={() => setLightbox(0)} className="group relative aspect-[4/3] md:aspect-auto md:h-full">
          <img src={photos[0].filePath} alt={name} className="h-full w-full object-cover transition group-hover:brightness-95" />
        </button>
        {thumbs.length > 0 && (
          <div className="hidden grid-cols-2 gap-2 md:grid">
            {thumbs.map((p, i) => (
              <button key={p.id} onClick={() => setLightbox(i + 1)} className="group relative aspect-[4/3]">
                <img src={p.filePath} alt={`${name} photo ${i + 2}`} className="h-full w-full object-cover transition group-hover:brightness-95" />
                {i === thumbs.length - 1 && photos.length > 5 && (
                  <span className="absolute inset-0 flex items-center justify-center bg-ink/50 font-display text-lg font-semibold text-white">
                    +{photos.length - 5} photos
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {lightbox != null && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4" onClick={() => setLightbox(null)}>
          <button className="absolute right-5 top-5 text-3xl text-white/80 hover:text-white" aria-label="Close">✕</button>
          {photos.length > 1 && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); setLightbox((lightbox - 1 + photos.length) % photos.length); }}
                className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-2xl text-white hover:bg-white/20"
                aria-label="Previous photo"
              >‹</button>
              <button
                onClick={(e) => { e.stopPropagation(); setLightbox((lightbox + 1) % photos.length); }}
                className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-2xl text-white hover:bg-white/20"
                aria-label="Next photo"
              >›</button>
            </>
          )}
          <img
            src={photos[lightbox].filePath}
            alt={`${name} photo ${lightbox + 1}`}
            className="max-h-[85vh] max-w-full rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <p className="mt-3 text-xs text-white/60">
            {lightbox + 1} / {photos.length}
            {photos[lightbox].attribution ? ` · Photo: ${photos[lightbox].attribution} (via Google)` : ''}
          </p>
        </div>
      )}
    </>
  );
}
