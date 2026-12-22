import type { Metadata } from 'next';
import './globals.css';
import PWAInstallBanner from '@/components/common/PWAInstallBanner';
import { JsonLd } from '@/components/seo/JsonLd';
import { PostHogProvider } from '@/components/analytics/PostHogProvider';
import {
  buildOrganizationSchema,
  buildSoftwareApplicationSchema,
  buildWebSiteSchema,
} from '@/lib/seo-schema';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

const DEFAULT_TITLE = 'Finglora | See any nail look on your hand before you book';
const DEFAULT_DESCRIPTION =
  'Upload any existing Pinterest or Instagram nail photo and transfer that exact design onto your own hand photo in seconds. Customize shades and shapes in AI Studio, ask friends to vote, and share a brief with your nail tech.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: '%s',
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    'virtual nail try on',
    'Pinterest nail try on',
    'upload nail inspiration photo',
    'AI nail design',
    'manicure preview',
    'nail art try on',
    'salon nail brief',
    'Finglora',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: 'en_US',
    type: 'website',
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  manifest: '/manifest.json',
  verification: {
    other: {
      'msvalidate.01': '955F87C2C946B8129E485C03A43CBFD6',
    },
  },
  icons: {
    icon: '/assets/finglora-o-icon.png',
    apple: '/assets/finglora-o-icon-192.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://xwfazcaxniogiyyaovau.supabase.co" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://xwfazcaxniogiyyaovau.supabase.co" />
        <meta name="theme-color" content="#E0246A" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Finglora" />
      </head>
      <body>
        <JsonLd
          data={[
            buildOrganizationSchema(),
            buildWebSiteSchema(),
            buildSoftwareApplicationSchema(),
          ]}
        />
        <PostHogProvider>
          <PWAInstallBanner />
          {children}
        </PostHogProvider>
      </body>
    </html>
  );
}
