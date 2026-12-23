import type { Metadata } from 'next';
import { PricingSurface } from '@/components/surfaces/PricingSurface';
import { JsonLd } from '@/components/seo/JsonLd';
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
  return (
    <>
      <JsonLd data={buildPricingCatalogSchema()} />
      <PricingSurface />
    </>
  );
}
