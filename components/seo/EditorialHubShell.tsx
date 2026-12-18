import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BrandLogo, BrandLogoIcon } from '@/components/common/BrandLogo';
import { LacquerUnderline } from '@/components/surfaces/EditorialBox';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildBreadcrumbSchema } from '@/lib/seo-schema';
import type { AeoArticle } from '@/lib/aeo-articles';

/** Shared index hub page for /compare and /guides collections. */
export function EditorialHubShell({
  eyebrow,
  title,
  subtitle,
  path,
  sectionLabel,
  articles,
  crossLinks,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  path: '/compare' | '/guides';
  sectionLabel: 'Compare' | 'Guides';
  articles: readonly AeoArticle[];
  crossLinks: readonly AeoArticle[];
}) {
  return (
    <div className="min-h-screen bg-[#fdfbf9] text-[#181216] selection:bg-berry/20">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: sectionLabel, path },
        ])}
      />

      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/"
            aria-label="Back to Finglora home"
            className="inline-flex items-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
          >
            <BrandLogoIcon size="sm" />
            <BrandLogo size="sm" showIcon={false} />
          </Link>

          <nav aria-label="Hub navigation" className="flex items-center gap-4 text-xs font-medium">
            <Link
              href="/guides"
              className={path === '/guides' ? 'font-semibold text-berry' : 'text-stone-600 hover:text-berry'}
            >
              Guides
            </Link>
            <Link
              href="/compare"
              className={path === '/compare' ? 'font-semibold text-berry' : 'text-stone-600 hover:text-berry'}
            >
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

      <main className="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16 space-y-10">
        <div className="space-y-3 border-b border-stone-200/80 pb-8">
          <p className="text-xs font-semibold text-[#B51652]">{eyebrow}</p>
          <div className="flex flex-col items-start">
            <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#181216] sm:text-4xl">
              {title}
            </h1>
            <LacquerUnderline className="mt-2 w-32 sm:w-44" />
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-stone-600">{subtitle}</p>
        </div>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {articles.map((article) => (
            <Link
              key={article.slug}
              href={`${path}/${article.slug}`}
              className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-2 hover:border-berry/40 transition-colors"
            >
              <p className="text-[11px] font-semibold text-[#B51652]">{article.eyebrow}</p>
              <h2 className="font-serif text-lg text-[#181216]">{article.title}</h2>
              <p className="text-xs leading-relaxed text-stone-600">{article.description}</p>
            </Link>
          ))}
        </section>

        {crossLinks.length > 0 && (
          <section className="space-y-3 pt-2">
            <h2 className="font-serif text-lg text-[#181216]">
              {path === '/compare' ? 'Practical Try-On Guides' : 'Virtual Nail Tool Comparisons'}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {crossLinks.map((item) => (
                <Link
                  key={item.slug}
                  href={`/${item.section === 'compare' ? 'compare' : 'guides'}/${item.slug}`}
                  className="rounded-xl border border-stone-200/80 bg-white p-4 hover:border-berry/40 transition-colors"
                >
                  <p className="text-[11px] font-semibold text-[#B51652]">{item.eyebrow}</p>
                  <p className="mt-1 text-sm font-semibold text-stone-900">{item.title}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-stone-200/80 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-stone-500 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-1.5 font-medium hover:text-berry">
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back to Finglora
          </Link>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/free-tryon" className="hover:text-berry">Free Try-On</Link>
            <Link href="/pricing" className="hover:text-berry">Pricing</Link>
            <Link href="/guides" className="hover:text-berry">Guides</Link>
            <Link href="/compare" className="hover:text-berry">Compare</Link>
            <Link href="/privacy" className="hover:text-berry">Privacy</Link>
            <Link href="/terms" className="hover:text-berry">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
