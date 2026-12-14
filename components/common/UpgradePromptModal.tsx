'use client';

import Link from 'next/link';
import { useEffect, useId } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { CREDIT_PACKS, MONTHLY_PLANS, formatUsd } from '@/lib/credit-pricing';

export function UpgradePromptModal({
  isOpen,
  mode,
  freeCredits = 3,
  onSkip,
  onPrimaryAction,
  pricingHref = '/pricing',
}: {
  isOpen: boolean;
  mode: 'post-signup' | 'post-free-tryon';
  freeCredits?: number;
  onSkip: () => void;
  onPrimaryAction?: () => void;
  pricingHref?: string;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onSkip]);

  if (!isOpen) return null;

  const isGuestPreview = mode === 'post-free-tryon';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs animate-in fade-in duration-200">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-sm rounded-3xl border border-stone-200/90 bg-white p-6 text-center shadow-2xl space-y-5"
      >
        <button
          type="button"
          onClick={onSkip}
          aria-label="Skip for now"
          className="absolute right-4 top-4 grid size-8 place-items-center rounded-full bg-stone-100 text-stone-600 transition hover:bg-stone-200 cursor-pointer"
        >
          <X className="size-4" />
        </button>

        <div className="space-y-2 pt-1">
          <span className="inline-flex items-center rounded-full border border-[#E0246A]/20 bg-[#FDF2F8] px-3 py-1 text-[11px] font-semibold text-[#B51652]">
            {isGuestPreview ? 'Free preview complete' : `${freeCredits} free credits ready`}
          </span>
          <h2 id={titleId} className="font-serif text-2xl font-normal tracking-tight text-stone-900">
            Want more credits or a plan?
          </h2>
          <p className="mx-auto max-w-xs text-xs leading-relaxed text-stone-600">
            {isGuestPreview
              ? `Create a free account for ${freeCredits} more try-ons, or see one-time packs (from ${formatUsd(CREDIT_PACKS[0].cents)}) and monthly plans.`
              : `Your ${freeCredits} free credits are active. Pick up extra packs from ${formatUsd(CREDIT_PACKS[0].cents)} or monthly plans from ${formatUsd(MONTHLY_PLANS[0].cents)}/mo anytime.`}
          </p>
        </div>

        <div className="space-y-2">
          {isGuestPreview && onPrimaryAction ? (
            <>
              <button
                type="button"
                onClick={onPrimaryAction}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#E0246A] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#BE185D] cursor-pointer"
              >
                <span>Claim {freeCredits} Free Credits</span>
                <ArrowRight className="size-4" />
              </button>
              <Link
                href={pricingHref}
                onClick={onSkip}
                className="flex min-h-10 w-full items-center justify-center rounded-full border border-stone-200 bg-white px-4 text-xs font-semibold text-stone-800 transition hover:bg-stone-50"
              >
                View Plans &amp; Credits
              </Link>
            </>
          ) : (
            <Link
              href={pricingHref}
              onClick={onSkip}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#E0246A] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#BE185D]"
            >
              <span>View Plans &amp; Credits</span>
              <ArrowRight className="size-4" />
            </Link>
          )}

          <button
            type="button"
            onClick={onSkip}
            className="inline-flex min-h-9 w-full items-center justify-center rounded-full text-xs font-medium text-stone-500 transition hover:text-stone-900 cursor-pointer"
          >
            Skip for now
          </button>
        </div>
      </section>
    </div>
  );
}
