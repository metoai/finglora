'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { BrandLogoIcon } from '@/components/common/BrandLogo';
import { ensureGsapPlugins } from '@/components/surfaces/EditorialBox';

export interface ScrollRailSection {
  id: string;
  label: string;
}

/**
 * Desktop-only editorial section scroll rail pinned in the outer viewport gutter.
 * Rotates the miniature BrandLogoIcon smoothly via GSAP ScrollTrigger.
 */
export function LandingScrollRail({
  activeId,
  sections,
  onNavigate,
}: {
  activeId: string;
  sections: readonly ScrollRailSection[];
  onNavigate: (e: React.MouseEvent<HTMLAnchorElement>, id: string) => void;
}) {
  const emblemRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const emblem = emblemRef.current;
    if (!emblem) return;

    ensureGsapPlugins();
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(
        emblem,
        { rotation: 0 },
        {
          rotation: 360,
          ease: 'none',
          scrollTrigger: {
            trigger: document.documentElement,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.15,
          },
        }
      );
    });

    return () => mm.revert();
  }, []);

  return (
    <aside
      aria-label="Page scroll progress"
      className="hidden xl:flex fixed right-4 top-1/2 -translate-y-1/2 z-30 flex-col items-center gap-2"
    >
      <a
        href="#top"
        onClick={(e) => onNavigate(e, 'top')}
        aria-label="Scroll to top"
        className="grid size-7 place-items-center rounded-full border border-stone-200/90 bg-white/95 shadow-sm backdrop-blur-sm transition-colors hover:border-berry/45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
      >
        <span
          ref={emblemRef}
          className="inline-flex items-center justify-center will-change-transform"
        >
          <BrandLogoIcon
            size="sm"
            className="!h-3.5 !w-3.5 sm:!h-3.5 sm:!w-3.5"
          />
        </span>
      </a>

      <nav
        aria-label="Section scroll rail"
        className="flex flex-col items-center gap-2 rounded-full border border-stone-200/85 bg-white/92 px-1.5 py-2.5 shadow-sm backdrop-blur-sm"
      >
        {sections.map(({ id, label }) => {
          const isActive = activeId === id;
          return (
            <a
              key={id}
              href={id === 'top' ? '#top' : `#${id}`}
              onClick={(e) => onNavigate(e, id)}
              aria-label={`Jump to ${label}`}
              aria-current={isActive ? 'location' : undefined}
              className="group relative flex items-center justify-center p-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
            >
              <span
                className={`block w-1.5 rounded-full transition-all duration-300 ${
                  isActive
                    ? 'h-4 bg-berry shadow-[0_0_8px_rgba(224,36,106,0.35)]'
                    : 'h-1.5 bg-stone-300 group-hover:bg-berry/65'
                }`}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-5 whitespace-nowrap rounded-md border border-stone-200/90 bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-[#181216] opacity-0 shadow-sm backdrop-blur-sm transition-all duration-150 translate-x-1 group-hover:translate-x-0 group-hover:opacity-100"
              >
                {label}
              </span>
            </a>
          );
        })}
      </nav>
    </aside>
  );
}
