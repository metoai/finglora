'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

let gsapRegistered = false;

/** Registers GSAP ScrollTrigger safely once in the browser. */
export function ensureGsapPlugins() {
  if (typeof window === 'undefined' || gsapRegistered) return;
  gsap.registerPlugin(ScrollTrigger);
  gsapRegistered = true;
}

/** Berry lacquer brush underline stroke, optionally drawn on scroll with GSAP. */
export function LacquerUnderline({
  className = '',
  compact = false,
  drawOnScroll = false,
}: {
  className?: string;
  compact?: boolean;
  drawOnScroll?: boolean;
}) {
  const pathRef = useRef<SVGPathElement | null>(null);

  useEffect(() => {
    const path = pathRef.current;
    if (!drawOnScroll || !path) return;

    ensureGsapPlugins();
    const length = path.getTotalLength();

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.set(path, {
        strokeDasharray: length,
        strokeDashoffset: length * 0.92,
        opacity: 0.4,
      });

      gsap.to(path, {
        strokeDashoffset: 0,
        opacity: 1,
        duration: 0.7,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: path,
          start: 'top 92%',
          once: true,
        },
      });
    });

    return () => mm.revert();
  }, [drawOnScroll]);

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 18"
      fill="none"
      className={`pointer-events-none block ${
        compact ? 'h-2 w-full' : 'h-3.5 w-44 sm:w-56'
      } ${className}`}
    >
      <path
        ref={pathRef}
        d="M4 13.5C58 5.2 145 3.6 216 9.8"
        stroke="#E0246A"
        strokeWidth={compact ? '5.5' : '4.2'}
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Curved berry arrow guiding eye from inspo Polaroids into hand stage. */
export function CurvedInspoArrow({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 68 40"
      fill="none"
      className={`pointer-events-none ${className}`}
    >
      <path
        d="M4 22C20 32 42 30 60 16"
        stroke="#E0246A"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M52 13L61.5 15.5L57.5 24.5"
        stroke="#E0246A"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Playful editorial ink burst marks beside manicure updates. */
export function InkSparkTicks({
  className = '',
  color = '#24191D',
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 36"
      fill="none"
      className={`pointer-events-none ${className}`}
    >
      <path d="M9 6L12 17" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M23 4L21 17" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M35 13L25 22" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
