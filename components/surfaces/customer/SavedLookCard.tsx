import { ArrowRight, Heart } from 'lucide-react';
import { EDITORIAL_ASSET_PHOTOS, sanitizeEditorialPhotoUrl } from '@/constants/nail-data';
import type { ExploreDesignSet } from '@/types/nail';

export function SavedLookCard({
  look,
  index,
  onTryOn,
  onToggleSaved,
}: {
  look: ExploreDesignSet;
  index: number;
  onTryOn?: () => void;
  onToggleSaved?: () => void;
}) {
  const details = [look.nails?.middle?.finish, look.nails?.middle?.shape].filter(Boolean).join(' · ');
  const photo = sanitizeEditorialPhotoUrl(look.photoUrl, index);
  const fallback = EDITORIAL_ASSET_PHOTOS[index % EDITORIAL_ASSET_PHOTOS.length];

  return (
    <article className="relative min-w-0 rounded-2xl border border-stone-200/90 bg-white">
      <button
        type="button"
        onClick={onTryOn}
        disabled={!onTryOn}
        aria-label={`Try on ${look.title}`}
        className="group flex h-full w-full min-w-0 flex-col overflow-hidden rounded-[inherit] text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
      >
        <span className="relative block aspect-[4/5] w-full shrink-0 overflow-hidden bg-stone-100">
          <img
            src={photo}
            alt=""
            width={320}
            height={400}
            loading="lazy"
            onError={(event) => {
              if (event.currentTarget.getAttribute('src') !== fallback) event.currentTarget.src = fallback;
            }}
            className="absolute inset-0 size-full object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105"
          />
        </span>
        <span className="flex w-full flex-1 flex-col px-2.5 pt-2.5 sm:px-3.5">
          <span className="line-clamp-2 text-sm font-semibold leading-snug text-stone-950 [overflow-wrap:anywhere]">
            {look.title}
          </span>
          {details && <span className="mt-1 block text-xs capitalize text-stone-600">{details}</span>}
          <span className="mt-auto flex min-h-11 items-center justify-between gap-1 pt-1 text-xs font-semibold text-berry-dark">
            Try On <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
          </span>
        </span>
      </button>
      {onToggleSaved && (
        <button
          type="button"
          aria-label={look.isSaved ? `Remove ${look.title} from Saved` : `Save ${look.title}`}
          aria-pressed={look.isSaved}
          onClick={onToggleSaved}
          className="absolute right-2 top-2 grid size-11 place-items-center rounded-full border border-white/70 bg-white/95 text-berry-dark shadow-sm hover:bg-berry-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
        >
          <Heart aria-hidden="true" className={`size-4 ${look.isSaved ? 'fill-current' : ''}`} />
        </button>
      )}
    </article>
  );
}
