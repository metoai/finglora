import type { Metadata } from 'next';
import { FreeTryOn } from '@/components/surfaces/customer/FreeTryOn';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

const PAGE_TITLE = 'Free Virtual Nail Try On | Finglora';
const PAGE_DESCRIPTION =
  'Upload your bare-hand photo and try trending nail shades, almond silhouettes, and custom finishes free before visiting the salon.';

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
  return <FreeTryOn />;
}
