import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { BrandLogo, BrandLogoIcon } from '@/components/common/BrandLogo';
import { LacquerUnderline } from '@/components/surfaces/EditorialBox';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildArticleSchema, buildBreadcrumbSchema, buildFaqSchema } from '@/lib/seo-schema';
import type { AeoArticle } from '@/lib/aeo-articles';

/** Shared clean editorial template for /guides/* and /compare/* AEO pages. */
export function EditorialPageShell({
  article,
  relatedArticles = [],
}: {
  article: AeoArticle;
  relatedArticles?: readonly AeoArticle[];
}) {
  const basePath = article.section === 'compare' ? '/compare' : '/guides';
  const sectionLabel = article.section === 'compare' ? 'Compare' : 'Guides';
  const fullPath = `${basePath}/${article.slug}`;

  return (
    <div className="min-h-screen bg-[#fdfbf9] text-[#181216] selection:bg-berry/20">
      <JsonLd
        data={[
          buildArticleSchema({
            title: article.title,
            description: article.description,
            path: fullPath,
            datePublished: article.datePublished,
            dateModified: article.dateModified,
          }),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: sectionLabel, path: basePath },
            { name: article.title, path: fullPath },
          ]),
          buildFaqSchema(article.faqs),
        ]}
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

          <nav aria-label="Guide navigation" className="flex items-center gap-4 text-xs font-medium">
            <Link href="/styles" className="hidden sm:inline text-stone-600 hover:text-berry transition-colors">
              Styles
            </Link>
            <Link href="/guides" className="hidden sm:inline text-stone-600 hover:text-berry transition-colors">
              Guides
            </Link>
            <Link href="/compare" className="hidden sm:inline text-stone-600 hover:text-berry transition-colors">
              Compare
            </Link>
            <Link href="/pricing" className="text-stone-600 hover:text-berry transition-colors">
              Pricing
            </Link>
            <Link
              href="/free-tryon"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-berry px-3.5 py-1.5 font-semibold text-white transition-colors hover:bg-berry-dark"
            >
              Try On Free
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
        <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-xs text-stone-500">
          <Link href="/" className="hover:text-berry">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <Link href={basePath} className="hover:text-berry">
            {sectionLabel}
          </Link>
        </nav>

        <article className="space-y-9">
          <header className="space-y-3 border-b border-stone-200/80 pb-7">
            <p className="text-xs font-semibold text-[#B51652]">{article.eyebrow}</p>
            <div className="flex flex-col items-start">
              <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#181216] sm:text-4xl">
                {article.title}
              </h1>
              <LacquerUnderline className="mt-2 w-32 sm:w-44" />
            </div>
            <p className="text-xs text-stone-500">
              Updated {article.dateModified}
              {article.disclosure ? ` · ${article.disclosure}` : ''}
            </p>
          </header>

          {/* Direct Answer Block (first two sentences answer the exact question clearly) */}
          <section
            aria-label="Summary answer"
            className="rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-6 shadow-2xs"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#B51652]">
              Quick Answer
            </p>
            <p className="mt-2 text-sm leading-relaxed text-stone-800 sm:text-[15px]">
              {article.directAnswer}
            </p>
          </section>

          {/* Structured Comparison / Specification Table */}
          {article.table && (
            <section className="space-y-3">
              <h2 className="font-serif text-xl text-[#181216]">Side-by-Side Breakdown</h2>
              <div className="overflow-x-auto rounded-2xl border border-stone-200/90 bg-white">
                <table className="w-full text-left text-xs sm:text-[13px]">
                  <thead className="border-b border-stone-200 bg-stone-50/80 text-stone-700">
                    <tr>
                      {article.table.headers.map((header) => (
                        <th key={header} className="px-4 py-3 font-semibold whitespace-nowrap">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {article.table.rows.map((row) => (
                      <tr key={row.feature} className="align-top">
                        <th scope="row" className="px-4 py-3 font-semibold text-stone-900">
                          {row.feature}
                        </th>
                        {row.values.map((val, idx) => (
                          <td key={`${row.feature}-${idx}`} className="px-4 py-3 text-stone-600 leading-relaxed">
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Detailed Sections */}
          {article.sections.map((sec) => (
            <section key={sec.heading} className="space-y-3">
              <h2 className="font-serif text-xl text-[#181216]">{sec.heading}</h2>
              {sec.paragraphs.map((para, i) => (
                <p key={i} className="text-sm leading-relaxed text-stone-700">
                  {para}
                </p>
              ))}
              {sec.bullets && (
                <ul className="space-y-2 pt-1">
                  {sec.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5 text-sm text-stone-700 leading-relaxed">
                      <Check className="mt-1 size-3.5 shrink-0 text-berry" aria-hidden="true" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {/* Honest Competitor Fit */}
          {article.whenCompetitorWins && (
            <section className="rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-6 space-y-3">
              <h2 className="font-serif text-lg text-[#181216]">
                {article.whenCompetitorWins.heading}
              </h2>
              <ul className="space-y-2.5">
                {article.whenCompetitorWins.items.map((item) => (
                  <li key={item.name} className="text-sm text-stone-700 leading-relaxed">
                    <span className="font-semibold text-stone-900">{item.name}: </span>
                    {item.reason}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Stated Limits (Honest AEO Signal) */}
          <section className="rounded-2xl border border-stone-200/80 bg-stone-50/70 p-5 space-y-2.5">
            <h2 className="font-serif text-base text-[#181216]">Known Limits to Keep in Mind</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-stone-600 leading-relaxed">
              {article.honestLimits.map((limit) => (
                <li key={limit}>{limit}</li>
              ))}
            </ul>
          </section>

          {/* Visible FAQ matching FAQPage JSON-LD */}
          <section className="space-y-4">
            <h2 className="font-serif text-xl text-[#181216]">Frequently Asked Questions</h2>
            <div className="divide-y divide-stone-200/80 rounded-2xl border border-stone-200/80 bg-white">
              {article.faqs.map((faq) => (
                <div key={faq.question} className="p-4 sm:p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#181216]">{faq.question}</h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-stone-600">{faq.answer}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Clean Conversion CTA */}
          <section className="rounded-2xl border border-stone-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-serif text-lg text-[#181216]">
                Test a look on your own hand first
              </h2>
              <p className="text-xs text-stone-600">
                3 instant guest previews with no signup, plus 3 free credits when you create an account.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/free-tryon"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-berry px-5 text-xs font-semibold text-white hover:bg-berry-dark transition-colors"
              >
                Try On Free
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex min-h-10 items-center rounded-full border border-stone-200 px-4 text-xs font-semibold text-stone-800 hover:border-berry/40 hover:text-berry transition-colors"
              >
                View Pricing
              </Link>
            </div>
          </section>

          {relatedArticles.length > 0 && (
            <section className="space-y-3 pt-2">
              <h2 className="font-serif text-lg text-[#181216]">More Comparisons &amp; Guides</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {relatedArticles.map((rel) => (
                  <Link
                    key={rel.slug}
                    href={`/${rel.section === 'compare' ? 'compare' : 'guides'}/${rel.slug}`}
                    className="rounded-xl border border-stone-200/90 bg-white p-4 hover:border-berry/40 transition-colors"
                  >
                    <p className="text-[11px] font-semibold text-[#B51652]">{rel.eyebrow}</p>
                    <p className="mt-1 text-sm font-semibold text-stone-900">{rel.title}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </article>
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
