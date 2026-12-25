import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BrandLogo, BrandLogoIcon } from '@/components/common/BrandLogo';
import { LacquerUnderline } from '@/components/surfaces/EditorialBox';
import { JsonLd } from '@/components/seo/JsonLd';
import { EXPLORE_CATEGORIES } from '@/constants/explore-categories';
import { getStyleMeta, SEASONAL_STYLE_CATEGORIES } from '@/lib/server/public-styles';
import { buildBreadcrumbSchema } from '@/lib/seo-schema';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

const PAGE_TITLE = 'Virtual Nail Styles, Christmas Sets & Categories | Finglora';
const PAGE_DESCRIPTION =
  'Browse Christmas holiday nails, Quiet Luxury Soap, Velvet Cat-Eye, Micro French, Chrome, and 20+ nail collections, and try any look on your hand free.';

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: '/styles' },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}/styles`,
    siteName: SITE_NAME,
    type: 'website',
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function StylesHubPage() {
  const seasonal = SEASONAL_STYLE_CATEGORIES;
  const editorial = EXPLORE_CATEGORIES.filter((c) => c.group === 'editorial');
  const classic = EXPLORE_CATEGORIES.filter((c) => c.group === 'classic');

  return (
    <div className="min-h-screen bg-[#fdfbf9] text-[#181216] selection:bg-berry/20">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Styles', path: '/styles' },
        ])}
      />

      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <BrandLogoIcon size="sm" />
            <BrandLogo size="sm" showIcon={false} />
          </Link>

          <nav aria-label="Styles navigation" className="flex items-center gap-4 text-xs font-medium">
            <Link href="/styles" className="font-semibold text-berry">
              Styles
            </Link>
            <Link href="/guides" className="hidden sm:inline text-stone-600 hover:text-berry">
              Guides
            </Link>
            <Link href="/compare" className="hidden sm:inline text-stone-600 hover:text-berry">
              Compare
            </Link>
            <Link href="/pricing" className="text-stone-600 hover:text-berry">
              Pricing
            </Link>
            <Link
              href="/free-tryon"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-berry px-3.5 py-1.5 font-semibold text-white hover:bg-berry-dark"
            >
              Try On Free
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-12 sm:px-8 space-y-10">
        <div className="space-y-3 border-b border-stone-200/80 pb-8">
          <p className="text-xs font-semibold text-[#B51652]">200+ Curated Sets · Classic, Editorial &amp; Holiday</p>
          <div className="flex flex-col items-start">
            <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#181216] sm:text-4xl">
              Virtual Nail Styles &amp; Manicure Collections (2026)
            </h1>
            <LacquerUnderline className="mt-2 w-36 sm:w-48" />
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-stone-600">
            Browse holiday editions alongside 20 classic and editorial nail categories. Pick any collection below to inspect real #FGL designs and test them directly on your own hand photo in Safari or Chrome.
          </p>
        </div>

        <section className="space-y-4">
          <h2 className="font-serif text-xl text-[#181216]">Christmas &amp; Holiday Nails</h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {seasonal.map((cat) => {
              const meta = getStyleMeta(cat.id);
              return (
                <Link
                  key={cat.id}
                  href={`/styles/${cat.id}`}
                  className="rounded-2xl border border-berry/25 bg-white p-5 space-y-2 hover:border-berry/60 transition-colors"
                >
                  <h3 className="font-serif text-lg text-[#181216]">{meta?.headline || cat.label}</h3>
                  <p className="text-xs leading-relaxed text-stone-600">{meta?.summary}</p>
                  <p className="text-[11px] font-semibold text-berry pt-1">Browse seasonal looks →</p>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-serif text-xl text-[#181216]">2026 Editorial Collection</h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {editorial.map((cat) => {
              const meta = getStyleMeta(cat.id);
              return (
                <Link
                  key={cat.id}
                  href={`/styles/${cat.id}`}
                  className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-2 hover:border-berry/40 transition-colors"
                >
                  <h3 className="font-serif text-lg text-[#181216]">{meta?.headline || cat.label}</h3>
                  <p className="text-xs leading-relaxed text-stone-600">{meta?.summary}</p>
                  <p className="text-[11px] font-semibold text-berry pt-1">Browse 10+ looks →</p>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-serif text-xl text-[#181216]">Classic &amp; Signature Categories</h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {classic.map((cat) => {
              const meta = getStyleMeta(cat.id);
              return (
                <Link
                  key={cat.id}
                  href={`/styles/${cat.id}`}
                  className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-2 hover:border-berry/40 transition-colors"
                >
                  <h3 className="font-serif text-lg text-[#181216]">{meta?.headline || cat.label}</h3>
                  <p className="text-xs leading-relaxed text-stone-600">{meta?.summary}</p>
                  <p className="text-[11px] font-semibold text-berry pt-1">Browse 10+ looks →</p>
                </Link>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200/80 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-stone-500 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-1.5 font-medium hover:text-berry">
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back to Finglora
          </Link>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/free-tryon" className="hover:text-berry">Free Try-On</Link>
            <Link href="/pricing" className="hover:text-berry">Pricing</Link>
            <Link href="/compare" className="hover:text-berry">Compare</Link>
            <Link href="/guides" className="hover:text-berry">Guides</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
