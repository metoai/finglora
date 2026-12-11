import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo, BrandLogoIcon } from '@/components/common/BrandLogo';
import { LacquerUnderline } from '@/components/surfaces/EditorialBox';

export interface LegalSection {
  title: string;
  paragraphs: readonly string[];
}

/** Shared editorial shell for Finglora Privacy Policy and Terms of Service pages. */
export function LegalPageShell({
  eyebrow,
  title,
  updatedAt,
  activePage,
  sections,
}: {
  eyebrow: string;
  title: string;
  updatedAt: string;
  activePage: 'privacy' | 'terms';
  sections: readonly LegalSection[];
}) {
  return (
    <div className="min-h-screen bg-white text-[#181216] selection:bg-berry/20">
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            aria-label="Back to Finglora home"
            className="inline-flex items-center gap-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
          >
            <BrandLogoIcon size="sm" />
            <BrandLogo size="sm" showIcon={false} />
          </Link>

          <nav aria-label="Legal navigation" className="flex items-center gap-5 text-xs font-medium">
            <Link
              href="/privacy"
              className={`transition-colors hover:text-berry ${
                activePage === 'privacy' ? 'font-semibold text-berry' : 'text-stone-600'
              }`}
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className={`transition-colors hover:text-berry ${
                activePage === 'terms' ? 'font-semibold text-berry' : 'text-stone-600'
              }`}
            >
              Terms
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 font-semibold text-stone-800 transition-colors hover:border-berry/40 hover:text-berry"
            >
              <ArrowLeft className="size-3.5" strokeWidth={1.75} />
              Home
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="space-y-3 border-b border-stone-200/80 pb-8">
          <p className="text-xs font-semibold text-[#B51652]">{eyebrow}</p>
          <div className="flex flex-col items-start">
            <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#181216] sm:text-4xl">
              {title}
            </h1>
            <LacquerUnderline className="mt-2 w-36 sm:w-44" />
          </div>
          <p className="text-xs text-stone-500">Last updated: {updatedAt}</p>
        </div>

        <div className="mt-8 space-y-8">
          {sections.map((section, idx) => (
            <section key={section.title} className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold tracking-tight text-[#181216]">
                {idx + 1}. {section.title}
              </h2>
              <div className="space-y-2.5 text-sm leading-relaxed text-stone-600">
                {section.paragraphs.map((paragraph, pIdx) => (
                  <p key={pIdx}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>

      <footer className="border-t border-stone-200/80 bg-white py-7 text-xs text-stone-500">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-3 px-5 sm:flex-row sm:px-8">
          <p>© {new Date().getFullYear()} Finglora · finglora.com</p>
          <div className="flex flex-wrap items-center gap-5 font-medium">
            <Link href="/free-tryon" className="transition-colors hover:text-berry">
              Free Try On
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-berry">
              Privacy Policy
            </Link>
            <Link href="/terms" className="transition-colors hover:text-berry">
              Terms of Service
            </Link>
            <a href="mailto:support@finglora.com" className="transition-colors hover:text-berry">
              support@finglora.com
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
