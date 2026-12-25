import type { Metadata } from 'next';
import Link from 'next/link';
import { FreeTryOn } from '@/components/surfaces/customer/FreeTryOn';
import { JsonLd } from '@/components/seo/JsonLd';
import { CREDIT_PACKS, MONTHLY_PLANS, formatUsd } from '@/lib/credit-pricing';
import { buildFaqSchema, type FaqEntry } from '@/lib/seo-schema';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

const PAGE_TITLE = 'Free Virtual Nail Try On | Finglora';
const PAGE_DESCRIPTION =
  'Upload your bare-hand photo and try trending nail shades, almond silhouettes, and custom finishes free before visiting the salon.';

const TRYON_FAQS: readonly FaqEntry[] = [
  {
    question: 'Do I need to download an app or enter a credit card to try nails on my hand?',
    answer:
      'No. Finglora runs directly inside Safari, Chrome, or desktop browsers with no app download required. You get 3 complimentary guest previews immediately and 3 free credits when you create a free account.',
  },
  {
    question: 'Does Finglora use a live moving camera filter or a still hand photo?',
    answer:
      'Finglora renders generative previews onto a still bare-hand photo (uploaded, pasted, or snapped via camera) so nail length, extensions, reflections, and chrome or cat-eye finishes map accurately onto your skin tone.',
  },
  {
    question: 'Can I upload my own Instagram or Pinterest nail photo?',
    answer:
      'Yes. In step 1 you can pick a curated nail look or upload, drop, or Ctrl/Cmd+V paste any inspiration image from Pinterest or Instagram, then apply it directly to your hand photo.',
  },
  {
    question: 'What nail shapes and finishes are supported?',
    answer:
      'Finglora supports almond, oval, coffin, square, and stiletto nail shapes across short, medium, and long lengths, with glossy, matte, chrome glaze, glitter, and cat-eye finishes.',
  },
];

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: '/free-tryon',
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}/free-tryon`,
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

export default function FreeTryOnPage() {
  return (
    <>
      <JsonLd data={buildFaqSchema(TRYON_FAQS)} />
      <FreeTryOn />

      <section
        aria-label="How Finglora browser virtual nail try-on works"
        className="border-t border-stone-200/80 bg-[#fdfbf9] text-[#181216]"
      >
        <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8 space-y-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-2.5">
              <h2 className="font-serif text-lg text-[#181216]">
                Finglora Free Try-On at a Glance
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-stone-600">
                Upload or capture a clear photo of your bare hand in natural light, pick a curated manicure or upload any Pinterest or Instagram inspiration photo, and see exact shades and shapes on your real fingers before your salon visit.
              </p>
              <ul className="space-y-1 text-xs text-stone-600 pt-1">
                <li>· Works in iOS Safari, Android Chrome, and desktop browsers (zero download)</li>
                <li>· Free starter allowance: 3 guest try-ons + 3 free signup credits</li>
                <li>· Exportable #FGL Design Passport specs for your nail technician</li>
                <li>· Hand manicures only (static photo rendering, not live AR video or toenails)</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-2.5">
              <h2 className="font-serif text-lg text-[#181216]">
                Helpful Guides &amp; Comparisons
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-stone-600">
                Unsure which silhouette suits your nail beds, or comparing browser tools before booking? Explore detailed specs and side-by-side tables:
              </p>
              <ul className="space-y-2 text-xs font-medium text-stone-800 pt-1">
                <li>
                  <Link href="/guides/how-to-preview-nail-shapes-on-your-hand" className="hover:text-berry underline underline-offset-2">
                    How to know which nail shape suits your fingers before booking
                  </Link>
                </li>
                <li>
                  <Link href="/guides/browser-nail-try-on-pinterest-to-hand" className="hover:text-berry underline underline-offset-2">
                    How to preview Pinterest nail inspo on your hand
                  </Link>
                </li>
                <li>
                  <Link href="/compare/best-web-nail-try-on-no-app" className="hover:text-berry underline underline-offset-2">
                    Best virtual nail try-on websites without an app download (2026)
                  </Link>
                </li>
                <li>
                  <Link href="/pricing" className="hover:text-berry underline underline-offset-2">
                    Compare credit packs ({formatUsd(CREDIT_PACKS[0].cents)}+) and monthly studio plans ({formatUsd(MONTHLY_PLANS[0].cents)}/mo+)
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-serif text-lg text-[#181216]">
              How does browser virtual nail try-on work on Finglora?
            </h2>
            <div className="overflow-x-auto rounded-2xl border border-stone-200/90 bg-white">
              <table className="w-full text-left text-xs sm:text-[13px]">
                <caption className="sr-only">Finglora free browser virtual nail try-on specifications</caption>
                <thead className="border-b border-stone-200 bg-stone-50/80 text-stone-700">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">Feature</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Included in Free Try-On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  <tr>
                    <th scope="row" className="px-4 py-3 font-semibold text-stone-900">Device &amp; install</th>
                    <td className="px-4 py-3 text-stone-600">iOS Safari, Android Chrome, desktop browser (no app download)</td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-3 font-semibold text-stone-900">Free starter credits</th>
                    <td className="px-4 py-3 text-stone-600">3 guest previews + 3 free account credits (no card required)</td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-3 font-semibold text-stone-900">Inspo input</th>
                    <td className="px-4 py-3 text-stone-600">Curated library or upload/paste any Pinterest or Instagram nail photo</td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-3 font-semibold text-stone-900">Shapes &amp; finishes</th>
                    <td className="px-4 py-3 text-stone-600">Almond, oval, coffin, square, stiletto; glossy, matte, chrome, cat-eye, glitter</td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-3 font-semibold text-stone-900">Scope limits</th>
                    <td className="px-4 py-3 text-stone-600">Static hand-photo rendering only (no live moving AR video or pedicures)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-serif text-lg text-[#181216]">Try-on questions &amp; answers</h2>
            <div className="divide-y divide-stone-200/80 rounded-2xl border border-stone-200/80 bg-white">
              {TRYON_FAQS.map((faq) => (
                <div key={faq.question} className="p-4 sm:p-5 space-y-1">
                  <h3 className="text-xs sm:text-sm font-semibold text-[#181216]">{faq.question}</h3>
                  <p className="text-xs leading-relaxed text-stone-600">{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
