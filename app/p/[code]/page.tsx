import { cache } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildBreadcrumbSchema } from '@/lib/seo-schema';
import { fetchCuratedPassportSummaryList, getStyleMeta, isOptimizedImageSrc } from '@/lib/server/public-styles';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL, fitMetaDescription, fitMetaTitle } from '@/lib/site';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type { Finger, NailDesign } from '@/types/nail';

export const revalidate = 3600;

export async function generateStaticParams() {
  const curated = await fetchCuratedPassportSummaryList();
  return curated.map((item) => ({ code: item.passportCode }));
}

const FINGER_ORDER: readonly { key: Finger; label: string }[] = [
  { key: 'thumb', label: 'Thumb' },
  { key: 'index', label: 'Index' },
  { key: 'middle', label: 'Middle' },
  { key: 'ring', label: 'Ring' },
  { key: 'pinky', label: 'Pinky' },
];

interface PassportRow {
  id: string;
  passport_code: string;
  title: string;
  category: string;
  photo_url: string | null;
  nails: Partial<Record<Finger, NailDesign>> | null;
  is_curated: boolean;
}

const fetchPassportByCode = cache(async (rawCode: string): Promise<PassportRow | null> => {
  const cleanCode = rawCode.trim().replace(/^#/, '').toUpperCase();
  if (!/^[A-Z0-9-]{1,32}$/.test(cleanCode)) return null;

  const lookupCodes = cleanCode.startsWith('FGL-') ? [cleanCode] : [`FGL-${cleanCode}`, cleanCode];
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (supabaseUrl && anonKey) {
    try {
      const encoded = lookupCodes.map((c) => encodeURIComponent(c)).join(',');
      const endpoint =
        `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/nail_sets` +
        `?select=id,passport_code,title,category,photo_url,nails,is_curated` +
        `&passport_code=in.(${encoded})&limit=1`;
      const res = await fetch(endpoint, {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        next: { revalidate: 3600 },
      });
      if (res.ok) {
        const rows = (await res.json()) as PassportRow[];
        if (Array.isArray(rows) && rows[0]) {
          return rows[0];
        }
      }
    } catch {
      // Fallback to request-scoped client below
    }
  }

  try {
    const supabase = await getSupabaseServerClient();
    const { data } = await supabase
      .from('nail_sets')
      .select('id, passport_code, title, category, photo_url, nails, is_curated')
      .in('passport_code', lookupCodes)
      .limit(1)
      .maybeSingle();

    if (data) {
      return {
        ...data,
        nails: data.nails as Partial<Record<Finger, NailDesign>> | null,
        is_curated: Boolean(data.is_curated),
      };
    }
  } catch {
    // Fallback cleanly
  }

  return null;
});

function getRefNail(nails: Partial<Record<Finger, NailDesign>> | null) {
  return nails?.middle || nails?.index || nails?.thumb || null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const matchedSet = await fetchPassportByCode(code);

  if (!matchedSet || !matchedSet.is_curated) {
    return {
      title: 'Nail Design Passport | Finglora',
      description: 'View shared manicure specs and try the look on your own hand in Finglora.',
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const refNail = getRefNail(matchedSet.nails);
  const shape = refNail?.shape || 'almond';
  const length = refNail?.length || 'medium';
  const finish = refNail?.finish || 'glossy';
  const styleMeta = getStyleMeta(matchedSet.category);
  const categoryLabel = styleMeta?.label || matchedSet.category;
  const noteText =
    refNail?.clientNote ||
    `${shape} shape, ${length} length with a ${finish} finish.`;

  const codeTitle = `${matchedSet.title} (${matchedSet.passport_code}) | ${SITE_NAME}`;
  const fallbackTitle = `${matchedSet.title} | ${SITE_NAME}`;
  const pageTitle = fitMetaTitle(codeTitle.length <= 53 ? codeTitle : fallbackTitle, 53);
  const pageDescription = fitMetaDescription(
    `${categoryLabel} manicure ${matchedSet.passport_code}: ${noteText} Try on your hand free in browser.`,
    155
  );
  const canonicalPath = `/p/${encodeURIComponent(matchedSet.passport_code)}`;
  const ogImage = matchedSet.photo_url
    ? { url: matchedSet.photo_url, alt: `${matchedSet.title} ${shape} ${finish} manicure` }
    : DEFAULT_OG_IMAGE;

  return {
    title: pageTitle,
    description: pageDescription,
    alternates: { canonical: canonicalPath },
    robots: { index: true, follow: true },
    openGraph: {
      title: pageTitle,
      description: pageDescription,
      url: `${SITE_URL}${canonicalPath}`,
      siteName: SITE_NAME,
      type: 'article',
      images: [ogImage],
    },
    twitter: {
      card: 'summary_large_image',
      title: pageTitle,
      description: pageDescription,
      images: [ogImage],
    },
  };
}

export default async function SharedPassportPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const matchedSet = await fetchPassportByCode(code);

  const nails = matchedSet?.nails || null;
  const refNail = getRefNail(nails);
  const shape = refNail?.shape || 'almond';
  const length = refNail?.length || 'medium';
  const finish = refNail?.finish || 'glossy';
  const styleMeta = matchedSet ? getStyleMeta(matchedSet.category) : null;

  const colors = nails
    ? Array.from(
        new Set(
          Object.values(nails)
            .flatMap((n) => [n?.baseColor, n?.accentColor])
            .filter((c): c is string => typeof c === 'string' && /^#[0-9A-Fa-f]{3,8}$/.test(c))
        )
      ).slice(0, 4)
    : [];

  const description =
    refNail?.clientNote ||
    `${shape} shape, ${length} length with a ${finish} finish.`;

  const fingerRows = nails
    ? FINGER_ORDER.map(({ key, label }) => ({ label, data: nails[key] })).filter((item) => item.data)
    : [];

  const curatedSchemas =
    matchedSet && matchedSet.is_curated
      ? [
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Styles', path: '/styles' },
            ...(styleMeta ? [{ name: styleMeta.label, path: `/styles/${matchedSet.category}` }] : []),
            { name: matchedSet.title, path: `/p/${encodeURIComponent(matchedSet.passport_code)}` },
          ]),
          ...(matchedSet.photo_url
            ? [
                {
                  '@context': 'https://schema.org',
                  '@type': 'ImageObject',
                  name: `${matchedSet.title} (${matchedSet.passport_code})`,
                  contentUrl: matchedSet.photo_url,
                  caption: `${matchedSet.title}: ${shape} ${length} ${finish} manicure`,
                  representativeOfPage: true,
                },
              ]
            : []),
        ]
      : null;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1A1C] flex flex-col justify-between p-4 sm:p-6">
      {curatedSchemas && <JsonLd data={curatedSchemas} />}

      <header className="w-full max-w-lg mx-auto flex items-center justify-between py-2">
        <Link href="/" className="inline-flex items-center">
          <BrandLogo size="sm" />
        </Link>
        <Link
          href={matchedSet ? `/tryon?passport=${encodeURIComponent(matchedSet.passport_code)}` : '/free-tryon'}
          className="h-9 px-3.5 rounded-full bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Try On</span>
        </Link>
      </header>

      <main className="w-full max-w-lg mx-auto my-6 space-y-5">
        {matchedSet ? (
          <>
            {matchedSet.is_curated && (
              <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                <Link href="/" className="hover:text-berry">Home</Link>
                <span aria-hidden="true">/</span>
                <Link href="/styles" className="hover:text-berry">Styles</Link>
                {styleMeta && (
                  <>
                    <span aria-hidden="true">/</span>
                    <Link href={`/styles/${matchedSet.category}`} className="hover:text-berry">
                      {styleMeta.label}
                    </Link>
                  </>
                )}
              </nav>
            )}

            <article className="bg-white rounded-3xl border border-stone-200/80 shadow-sm overflow-hidden">
              {matchedSet.photo_url && (
                <div className="relative aspect-[3/4] w-full bg-stone-100 overflow-hidden">
                  <Image
                    src={matchedSet.photo_url}
                    alt={`${matchedSet.title} ${shape} ${finish} manicure`}
                    fill
                    sizes="(max-width: 640px) 100vw, 512px"
                    priority
                    unoptimized={!isOptimizedImageSrc(matchedSet.photo_url)}
                    className="object-cover"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-black/65 px-2.5 py-0.5 font-mono text-[11px] text-white">
                    {matchedSet.passport_code}
                  </span>
                </div>
              )}

              <div className="p-5 sm:p-6 space-y-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-stone-500">
                    {styleMeta ? `${styleMeta.label} · Salon Spec` : 'Nail Tech Spec'}
                  </p>
                  <h1 className="font-serif text-xl sm:text-2xl font-medium text-stone-900">
                    {matchedSet.title}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-stone-200/80 text-stone-700 capitalize">
                    Shape: <strong className="font-semibold text-stone-900">{shape}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-stone-200/80 text-stone-700 capitalize">
                    Length: <strong className="font-semibold text-stone-900">{length}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-stone-200/80 text-stone-700 capitalize">
                    Finish: <strong className="font-semibold text-stone-900">{finish}</strong>
                  </span>
                </div>

                {colors.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {colors.map((hex) => (
                      <div
                        key={hex}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-50 border border-stone-200/80 text-[11px] font-mono text-stone-700"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: hex }}
                        />
                        <span>{hex}</span>
                      </div>
                    ))}
                  </div>
                )}

                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed pt-2 border-t border-stone-100">
                  {description}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Link
                    href={`/tryon?passport=${encodeURIComponent(matchedSet.passport_code)}`}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#E0246A] hover:bg-[#BE185D] px-4 text-xs font-semibold text-white transition"
                  >
                    Try On My Hand Free
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                  {styleMeta && (
                    <Link
                      href={`/styles/${matchedSet.category}`}
                      className="inline-flex min-h-10 items-center rounded-full border border-stone-200 bg-white px-4 text-xs font-semibold text-stone-800 hover:border-berry/40 transition"
                    >
                      More {styleMeta.label}
                    </Link>
                  )}
                </div>
              </div>
            </article>

            {fingerRows.length > 0 && (
              <section className="rounded-2xl border border-stone-200/80 bg-white overflow-hidden">
                <h2 className="px-5 pt-4 pb-2 font-serif text-base text-stone-900">
                  What are the finger-by-finger specs for {matchedSet.passport_code}?
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <caption className="sr-only">
                      Per-finger manicure specifications for {matchedSet.title}
                    </caption>
                    <thead className="border-y border-stone-200 bg-stone-50/80 text-stone-600">
                      <tr>
                        <th scope="col" className="px-4 py-2.5 font-semibold">Finger</th>
                        <th scope="col" className="px-4 py-2.5 font-semibold">Shape</th>
                        <th scope="col" className="px-4 py-2.5 font-semibold">Length</th>
                        <th scope="col" className="px-4 py-2.5 font-semibold">Finish</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 capitalize">
                      {fingerRows.map(({ label, data }) => (
                        <tr key={label}>
                          <th scope="row" className="px-4 py-2.5 font-semibold text-stone-900">{label}</th>
                          <td className="px-4 py-2.5 text-stone-600">{data?.shape || shape}</td>
                          <td className="px-4 py-2.5 text-stone-600">{data?.length || length}</td>
                          <td className="px-4 py-2.5 text-stone-600">{data?.finish || finish}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {matchedSet.is_curated && styleMeta && (
              <section className="rounded-2xl border border-stone-200/80 bg-white p-5 space-y-2">
                <h2 className="font-serif text-base text-stone-900">
                  How should you ask your nail tech for this look?
                </h2>
                <p className="text-xs leading-relaxed text-stone-600">
                  {styleMeta.salonRequest}
                </p>
                <p className="text-xs leading-relaxed text-stone-600">
                  {styleMeta.wearNotes}
                </p>
                <div className="pt-1 flex flex-wrap gap-4 text-xs font-medium text-berry">
                  <Link href={`/guides/${styleMeta.guideSlug}`} className="underline underline-offset-2">
                    {styleMeta.guideLabel}
                  </Link>
                  <Link href="/free-tryon" className="underline underline-offset-2">
                    Free Browser Try-On
                  </Link>
                </div>
              </section>
            )}
          </>
        ) : (
          <div className="bg-white rounded-3xl border border-stone-200/80 p-8 text-center space-y-3">
            <h1 className="font-serif text-xl font-medium text-stone-900">
              This design isn&apos;t available
            </h1>
            <p className="text-xs text-stone-500">
              Check the link or explore a new look in Finglora.
            </p>
            <div className="pt-1">
              <Link
                href="/free-tryon"
                className="h-10 px-5 rounded-xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
              >
                <span>Open Virtual Try-On</span>
              </Link>
            </div>
          </div>
        )}
      </main>

      <footer className="w-full max-w-lg mx-auto text-center text-[11px] text-stone-500 py-2">
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link href="/styles" className="hover:text-berry">Styles</Link>
          <Link href="/free-tryon" className="hover:text-berry">Free Try-On</Link>
          <Link href="/pricing" className="hover:text-berry">Pricing</Link>
          <Link href="/guides" className="hover:text-berry">Guides</Link>
        </div>
      </footer>
    </div>
  );
}
