import type { Metadata } from 'next';
import { EditorialHubShell } from '@/components/seo/EditorialHubShell';
import { COMPARE_ARTICLES, GUIDE_ARTICLES } from '@/lib/aeo-articles';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

const PAGE_TITLE = 'Nail Try-On, Shape & Salon Brief Guides (2026) | Finglora';
const PAGE_DESCRIPTION =
  'Practical guides on choosing nail shapes for your fingers, testing Pinterest inspo in your browser, and building a clear spec brief for your nail technician.';

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: '/guides' },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}/guides`,
    siteName: SITE_NAME,
    type: 'website',
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function GuidesHubPage() {
  return (
    <EditorialHubShell
      eyebrow="Salon & Try-On Guides · 2026"
      title="Nail Shape, Try-On & Salon Brief Guides"
      subtitle="Clear, practical answers to help you test shades, choose flattering shapes on your real hand, and walk into your nail appointment aligned."
      path="/guides"
      sectionLabel="Guides"
      articles={GUIDE_ARTICLES}
      crossLinks={COMPARE_ARTICLES.slice(0, 2)}
    />
  );
}
