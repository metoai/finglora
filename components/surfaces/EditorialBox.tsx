'use client';

import React from 'react';

export const FINGLORA_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const FINGLORA_VIEWPORT = { once: true, amount: 0.14 } as const;

/** Berry lacquer brush underline stroke. */
export function LacquerUnderline({
  className = '',
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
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
