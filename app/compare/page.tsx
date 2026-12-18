import type { Metadata } from 'next';
import { EditorialHubShell } from '@/components/seo/EditorialHubShell';
import { COMPARE_ARTICLES, GUIDE_ARTICLES } from '@/lib/aeo-articles';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

const PAGE_TITLE = 'Compare Virtual Nail Try-On Tools (2026) | Finglora';
const PAGE_DESCRIPTION =
  'Side-by-side 2026 comparisons of Finglora, NailMock, CutieCure, YouCam Nails, Glamy, NailArtX, and Lacquergram on price, browser access, and accuracy.';

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: '/compare' },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}/compare`,
    siteName: SITE_NAME,
    type: 'website',
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function CompareHubPage() {
  return (
    <EditorialHubShell
      eyebrow="Factual Comparisons · 2026"
      title="Compare Virtual Nail Try-On Tools"
      subtitle="Transparent comparisons of browser-based AI nail try-ons, mobile apps, and live AR camera tools on real pricing, limits, and salon workflows."
      path="/compare"
      sectionLabel="Compare"
      articles={COMPARE_ARTICLES}
      crossLinks={GUIDE_ARTICLES.slice(0, 2)}
    />
  );
}
