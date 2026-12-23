import { NextResponse } from 'next/server';
import {
  CREDIT_PACKS,
  EXTRA_CUSTOM_CREDIT_CENTS,
  FREE_SIGNUP_CREDITS,
  GUEST_FREE_CREDITS,
  MAX_CUSTOM_CREDITS,
  MIN_CUSTOM_CREDITS,
  MONTHLY_PLANS,
  customPackPrice,
  formatUsd,
} from '@/lib/credit-pricing';
import { SITE_NAME, SITE_URL } from '@/lib/site';

export const revalidate = 3600;

/** Serves live, SSR-synced machine-readable pricing in Markdown for AI buying agents and answer engines. */
export async function GET() {
  const packLines = CREDIT_PACKS.map((pack) => {
    const perCredit = formatUsd(Math.round(pack.cents / pack.credits));
    return `- **${pack.name} Pack (${pack.credits} credits):** ${formatUsd(pack.cents)} one-time (${perCredit}/preview) — ${SITE_URL}/pricing?offer=${pack.id}`;
  }).join('\n');

  const monthlyLines = MONTHLY_PLANS.map((plan) => {
    const perCredit = formatUsd(Math.round(plan.cents / plan.credits));
    return `- **${plan.name} Monthly (${plan.credits} credits/month):** ${formatUsd(plan.cents)}/month (${perCredit}/preview) — ${SITE_URL}/pricing?offer=${plan.id}`;
  }).join('\n');

  const customMinPrice = formatUsd(customPackPrice(MIN_CUSTOM_CREDITS) ?? CREDIT_PACKS[0].cents);
  const customMaxPrice = formatUsd(customPackPrice(MAX_CUSTOM_CREDITS) ?? 0);

  const markdown = [
    `# Pricing — ${SITE_NAME}`,
    '',
    `> Source of truth for ${SITE_NAME} (${SITE_URL}/pricing). 1 credit = 1 AI virtual nail preview or studio customization.`,
    '',
    '## Free Starter',
    `- **Guest Try-On:** ${GUEST_FREE_CREDITS} complimentary guest try-on previews (${SITE_URL}/free-tryon), no signup or credit card required`,
    `- **Free Account Bonus:** +${FREE_SIGNUP_CREDITS} complimentary credits immediately upon creating a free account (no card required)`,
    '',
    '## One-Time Credit Packs (Never Expire)',
    packLines,
    `- **Custom Slider (${MIN_CUSTOM_CREDITS}–${MAX_CUSTOM_CREDITS} credits):** ${customMinPrice} base (${MIN_CUSTOM_CREDITS} credits) + ${formatUsd(EXTRA_CUSTOM_CREDIT_CENTS)} per additional credit (up to ${customMaxPrice} for ${MAX_CUSTOM_CREDITS} credits)`,
    '',
    '## Monthly Studio Subscriptions (Cancel Anytime)',
    monthlyLines,
    '',
    '## Capabilities & Scope Limits',
    '- **Platform:** Browser web app (iOS Safari, Android Chrome, Desktop); zero App Store download required.',
    '- **Input & Features:** Upload or capture a bare-hand photo + upload any Instagram/Pinterest inspo or pick from 200+ curated styles across 20 collections (`almond`, `coffin`, `oval`, `square`, `stiletto`; `glossy`, `matte`, `chrome`, `glitter`). Includes Ask Friends A/B comparison polls and shareable `#FGL` Design Passports.',
    '- **Explicit Limits:** Static hand-photo rendering only (not a live moving-hand video AR overlay). Hand manicures only (no pedicure/toenail try-on).',
    '',
    '## Support & Canonical Pages',
    `- Plans & interactive calculator: ${SITE_URL}/pricing`,
    `- Free try-on studio: ${SITE_URL}/free-tryon`,
    `- Support: hello@finglora.com`,
    '',
  ].join('\n');

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
