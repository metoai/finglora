import type { Metadata } from 'next';
import Link from 'next/link';
import { PricingSurface } from '@/components/surfaces/PricingSurface';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  CREDIT_PACKS,
  FREE_SIGNUP_CREDITS,
  GUEST_FREE_CREDITS,
  MAX_CUSTOM_CREDITS,
  MIN_CUSTOM_CREDITS,
  MONTHLY_PLANS,
  customPackPrice,
  formatUsd,
} from '@/lib/credit-pricing';
import { buildPricingCatalogSchema } from '@/lib/seo-schema';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

const PAGE_TITLE = 'Plans & Credits | Finglora';
const PAGE_DESCRIPTION =
  'Compare Finglora virtual nail try-on credit packs from $3.99 and monthly studio plans. Start with 3 free guest previews and 3 signup credits.';

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: '/pricing',
    types: {
      'text/markdown': '/pricing.md',
    },
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}/pricing`,
    siteName: SITE_NAME,
    type: 'website',
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function PricingPage() {
  const customMin = formatUsd(customPackPrice(MIN_CUSTOM_CREDITS) ?? CREDIT_PACKS[0].cents);
  const customMax = formatUsd(customPackPrice(MAX_CUSTOM_CREDITS) ?? 0);

  return (
    <>
      <JsonLd data={buildPricingCatalogSchema()} />
      <PricingSurface />

      <section
        aria-label="Pricing specifications table"
        className="border-t border-stone-200/80 bg-[#fdfbf9] text-[#181216]"
      >
        <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8 space-y-4">
          <div className="space-y-1">
            <h2 className="font-serif text-lg sm:text-xl text-[#181216]">
              How much does each Finglora credit pack or monthly plan cost?
            </h2>
            <p className="text-xs sm:text-sm text-stone-600">
              One credit generates one AI virtual try-on or studio customization. Guests get {GUEST_FREE_CREDITS} previews free, plus {FREE_SIGNUP_CREDITS} signup credits with no card.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-stone-200/90 bg-white">
            <table className="w-full text-left text-xs sm:text-[13px]">
              <caption className="sr-only">Finglora virtual nail try-on plans and credit packs pricing</caption>
              <thead className="border-b border-stone-200 bg-stone-50/80 text-stone-700">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Option</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Type</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Credits</th>
                  <th scope="col" className="px-4 py-3 font-semibold">USD Price</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Per Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                <tr>
                  <th scope="row" className="px-4 py-3 font-semibold text-stone-900">Starter Free</th>
                  <td className="px-4 py-3 text-stone-600">Guest + Free account</td>
                  <td className="px-4 py-3 text-stone-600">{GUEST_FREE_CREDITS} guest + {FREE_SIGNUP_CREDITS} signup</td>
                  <td className="px-4 py-3 text-stone-900 font-medium">$0.00</td>
                  <td className="px-4 py-3 text-stone-600">Free</td>
                </tr>
                {CREDIT_PACKS.map((pack) => (
                  <tr key={pack.id} id={pack.id}>
                    <th scope="row" className="px-4 py-3 font-semibold text-stone-900">{pack.name} Pack</th>
                    <td className="px-4 py-3 text-stone-600">One-time (never expires)</td>
                    <td className="px-4 py-3 text-stone-600">{pack.credits} credits</td>
                    <td className="px-4 py-3 text-stone-900 font-medium">{formatUsd(pack.cents)}</td>
                    <td className="px-4 py-3 text-stone-600">{formatUsd(Math.round(pack.cents / pack.credits))}</td>
                  </tr>
                ))}
                <tr>
                  <th scope="row" className="px-4 py-3 font-semibold text-stone-900">Custom Slider</th>
                  <td className="px-4 py-3 text-stone-600">One-time (custom amount)</td>
                  <td className="px-4 py-3 text-stone-600">{MIN_CUSTOM_CREDITS}-{MAX_CUSTOM_CREDITS} credits</td>
                  <td className="px-4 py-3 text-stone-900 font-medium">{customMin} to {customMax}</td>
                  <td className="px-4 py-3 text-stone-600">From $0.33</td>
                </tr>
                {MONTHLY_PLANS.map((plan) => (
                  <tr key={plan.id} id={plan.id}>
                    <th scope="row" className="px-4 py-3 font-semibold text-stone-900">{plan.name} Plan</th>
                    <td className="px-4 py-3 text-stone-600">Monthly (cancel anytime)</td>
                    <td className="px-4 py-3 text-stone-600">{plan.credits} credits/mo</td>
                    <td className="px-4 py-3 text-stone-900 font-medium">{formatUsd(plan.cents)}/mo</td>
                    <td className="px-4 py-3 text-stone-600">{formatUsd(Math.round(plan.cents / plan.credits))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-stone-700 pt-1">
            <Link href="/free-tryon" className="underline underline-offset-2 hover:text-berry">
              Start with 3 free guest try-ons
            </Link>
            <Link href="/styles" className="underline underline-offset-2 hover:text-berry">
              Explore all nail collections
            </Link>
            <Link href="/pricing.md" className="underline underline-offset-2 hover:text-berry">
              Machine-readable pricing.md
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
