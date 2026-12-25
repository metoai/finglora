import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BrandLogo, BrandLogoIcon } from '@/components/common/BrandLogo';
import { LacquerUnderline } from '@/components/surfaces/EditorialBox';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  ALL_PUBLIC_STYLE_CATEGORIES,
  fetchPublicStyleLooks,
  getStyleMeta,
} from '@/lib/server/public-styles';
import { buildBreadcrumbSchema, buildFaqSchema } from '@/lib/seo-schema';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

const CONFIGURED_IMAGE_HOSTS = new Set([
  'xwfazcaxniogiyyaovau.supabase.co',
  'images.unsplash.com',
]);

function isOptimizedImageSrc(src: string): boolean {
  if (src.startsWith('/')) return true;
  try {
    return CONFIGURED_IMAGE_HOSTS.has(new URL(src).hostname);
  } catch {
    return false;
  }
}

export const revalidate = 3600;

export function generateStaticParams() {
  return ALL_PUBLIC_STYLE_CATEGORIES.map((c) => ({ category: c.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const meta = getStyleMeta(category);
  if (!meta) return {};

  const title = `${meta.headline} Try-On | Finglora`;
  const description = `${meta.summary} Preview ${meta.label} looks on your hand free in browser.`;

  return {
    title,
    description,
    alternates: { canonical: `/styles/${category}` },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/styles/${category}`,
      siteName: SITE_NAME,
      type: 'website',
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function StyleCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const meta = getStyleMeta(category);
  if (!meta) notFound();

  const looks = await fetchPublicStyleLooks(category);
  const currentIdx = ALL_PUBLIC_STYLE_CATEGORIES.findIndex((c) => c.id === category);
  const safeIdx = currentIdx >= 0 ? currentIdx : 0;
  const otherCategories = Array.from({ length: 8 }, (_, offset) =>
    ALL_PUBLIC_STYLE_CATEGORIES[(safeIdx + 1 + offset) % ALL_PUBLIC_STYLE_CATEGORIES.length]
  );

  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${meta.headline} Virtual Nail Try-On`,
    description: meta.summary,
    url: `${SITE_URL}/styles/${category}`,
    isPartOf: {
      '@id': `${SITE_URL}/#website`,
    },
    publisher: {
      '@id': `${SITE_URL}/#organization`,
    },
    numberOfItems: looks.length,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: looks.length,
      itemListElement: looks.map((look, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: look.title,
        image: look.photoUrl,
        url: `${SITE_URL}/styles/${category}#${encodeURIComponent(look.passportCode)}`,
      })),
    },
  };

  return (
    <div className="min-h-screen bg-[#fdfbf9] text-[#181216] selection:bg-berry/20">
      <JsonLd
        data={[
          collectionSchema,
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Styles', path: '/styles' },
            { name: meta.label, path: `/styles/${category}` },
          ]),
          buildFaqSchema(meta.faqs),
        ]}
      />

      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <BrandLogoIcon size="sm" />
            <BrandLogo size="sm" showIcon={false} />
          </Link>

          <nav aria-label="Category navigation" className="flex items-center gap-4 text-xs font-medium">
            <Link href="/styles" className="text-stone-600 hover:text-berry">
              All Styles
            </Link>
            <Link href="/guides" className="hidden sm:inline text-stone-600 hover:text-berry">
              Guides
            </Link>
            <Link href="/compare" className="hidden sm:inline text-stone-600 hover:text-berry">
              Compare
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

      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14 space-y-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-stone-500">
          <Link href="/" className="hover:text-berry">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href="/styles" className="hover:text-berry">Styles</Link>
        </nav>

        <header className="space-y-3 border-b border-stone-200/80 pb-7">
          <p className="text-xs font-semibold text-[#B51652]">Browser Try-On Collection · 2026</p>
          <div className="flex flex-col items-start">
            <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#181216] sm:text-4xl">
              {meta.headline}: Try On Your Hand
            </h1>
            <LacquerUnderline className="mt-2 w-36 sm:w-44" />
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-stone-700">
            {meta.summary} {meta.tip}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link
              href="/free-tryon"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-berry px-5 text-xs font-semibold text-white hover:bg-berry-dark"
            >
              Try {meta.label} on My Hand Free
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/styles"
              className="inline-flex min-h-10 items-center rounded-full border border-stone-200 bg-white px-4 text-xs font-semibold text-stone-800 hover:border-berry/40"
            >
              Browse All Styles
            </Link>
          </div>
        </header>

        <section className="space-y-4">
          <h2 className="font-serif text-xl text-[#181216]">
            Curated {meta.label} Looks ({looks.length})
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {looks.map((look) => (
              <article
                key={look.id}
                className="rounded-2xl border border-stone-200/80 bg-white overflow-hidden flex flex-col justify-between"
              >
                <div className="relative aspect-[3/4] bg-stone-100 overflow-hidden">
                  <Image
                    src={look.photoUrl}
                    alt={`${look.title} ${look.shape} ${look.finish} manicure`}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    unoptimized={!isOptimizedImageSrc(look.photoUrl)}
                    className="object-cover"
                  />
                  <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 font-mono text-[10px] text-white">
                    {look.passportCode}
                  </span>
                </div>
                <div className="p-3 space-y-2">
                  <div>
                    <h3 className="text-xs font-semibold text-stone-900 truncate">{look.title}</h3>
                    <p className="text-[11px] text-stone-500 capitalize">
                      {look.shape} · {look.finish}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-stone-100 pt-2 text-[11px]">
                    <Link href="/free-tryon" className="font-semibold text-berry hover:underline">
                      Try Look
                    </Link>
                    <Link
                      href={`/p/${encodeURIComponent(look.passportCode)}`}
                      rel="nofollow"
                      className="text-stone-500 hover:text-stone-900"
                    >
                      Passport
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {meta.editorialNotes && meta.editorialNotes.length > 0 && (
          <section aria-label={`${meta.label} Editorial Notes`} className="space-y-5">
            {meta.editorialNotes.map((note) => (
              <div
                key={note.heading}
                className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 space-y-2.5"
              >
                <h2 className="font-serif text-lg sm:text-xl text-[#181216]">{note.heading}</h2>
                {note.paragraphs.map((para, idx) => (
                  <p key={idx} className="text-xs sm:text-sm leading-relaxed text-stone-700">
                    {para}
                  </p>
                ))}
              </div>
            ))}
          </section>
        )}

        <section aria-label={`${meta.label} Salon Ordering Guide`} className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-lg sm:text-xl text-[#181216]">
              How do you order {meta.label} at the salon?
            </h2>
            <Link
              href={`/guides/${meta.guideSlug}`}
              className="text-xs font-semibold text-berry hover:underline"
            >
              {meta.guideLabel} →
            </Link>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-stone-200/80 bg-white">
            <table className="w-full text-left text-xs sm:text-[13px]">
              <caption className="sr-only">
                Salon ordering specifications for {meta.label} manicures
              </caption>
              <thead className="border-b border-stone-200 bg-stone-50/80 text-stone-700">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap sm:w-52">
                    Salon Spec
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    What Works Best
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 align-top">
                <tr>
                  <th scope="row" className="px-4 py-3.5 font-semibold text-[#181216]">
                    Best shapes &amp; lengths
                  </th>
                  <td className="px-4 py-3.5 leading-relaxed text-stone-600">
                    {meta.bestShapes}
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="px-4 py-3.5 font-semibold text-[#181216]">
                    What to ask your nail tech
                  </th>
                  <td className="px-4 py-3.5 leading-relaxed text-stone-600">
                    {meta.salonRequest}
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="px-4 py-3.5 font-semibold text-[#181216]">
                    Wear &amp; grow-out notes
                  </th>
                  <td className="px-4 py-3.5 leading-relaxed text-stone-600">
                    {meta.wearNotes}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-lg text-[#181216]">Common questions about {meta.label} previews</h2>
          <div className="divide-y divide-stone-200/80 rounded-2xl border border-stone-200/80 bg-white">
            {meta.faqs.map((faq) => (
              <div key={faq.question} className="p-4 sm:p-5 space-y-1">
                <h3 className="text-sm font-semibold text-[#181216]">{faq.question}</h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-lg text-[#181216]">Explore More Nail Styles</h2>
          <div className="flex flex-wrap gap-2">
            {otherCategories.map((cat) => (
              <Link
                key={cat.id}
                href={`/styles/${cat.id}`}
                className="rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:border-berry/40 hover:text-berry"
              >
                {cat.label}
              </Link>
            ))}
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
            <Link href="/styles" className="hover:text-berry">All Styles</Link>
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
