import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/free-tryon', '/styles', '/pricing', '/pricing.md', '/compare', '/guides', '/llms.txt', '/privacy', '/terms'],
        disallow: ['/api/', '/auth/', '/ops-9f3k-vault', '/p/', '/poll/', '/look'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
