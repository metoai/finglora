import { ArrowRight } from 'lucide-react';

const SAMPLE_LOOKS: readonly [string, string] = [
  '/assets/designs/glazed_pearl_almond_01.webp',
  '/assets/designs/french_cherry_wine_04.webp',
];

export function AskFriendsCard({
  onCompare,
  photos = SAMPLE_LOOKS,
}: {
  onCompare: () => void;
  photos?: readonly [string, string];
}) {
  return (
    <button
      type="button"
      onClick={onCompare}
      className="group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-2xl border border-pink-100 bg-[#FFF9FB] p-2.5 text-left hover:border-pink-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry sm:gap-4 sm:p-3.5"
    >
      <span aria-hidden="true" className="isolate flex items-center py-0.5 pl-0.5 pr-1">
        {photos.map((photo, index) => (
          <span
            key={index}
            className={`relative block h-12 w-8 shrink-0 overflow-hidden rounded-lg border-2 border-white bg-berry-soft shadow-sm sm:h-14 sm:w-10 ${index === 0 ? '-rotate-6' : '-ml-1 rotate-6'}`}
          >
            <img src={photo} alt={`Nail look option ${index === 0 ? 'A' : 'B'}`} width={40} height={56} loading="lazy" className="size-full object-cover" />
            <span className="absolute bottom-0.5 left-0.5 grid size-3.5 place-items-center rounded-full bg-white text-[8px] font-bold text-berry-dark">
              {index === 0 ? 'A' : 'B'}
            </span>
          </span>
        ))}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-stone-950">Ask Friends</span>
        <span className="mt-0.5 block text-xs leading-snug text-stone-600">Let friends vote on two looks.</span>
      </span>
      <span className="inline-flex min-h-10 items-center gap-1 whitespace-nowrap rounded-full bg-berry-soft px-2.5 text-xs font-semibold text-berry-dark group-hover:bg-pink-100">
        Compare <ArrowRight aria-hidden="true" className="size-3.5" />
      </span>
    </button>
  );
}
