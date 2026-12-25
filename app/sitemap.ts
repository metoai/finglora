import type { MetadataRoute } from 'next';
import { ALL_COMPARE_SLUGS, ALL_GUIDE_SLUGS, getCompareArticle, getGuideArticle } from '@/lib/aeo-articles';
import {
  ALL_PUBLIC_STYLE_CATEGORIES,
  fetchCuratedPassportSummaryList,
} from '@/lib/server/public-styles';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const coreRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: '2026-12-25',
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${SITE_URL}/free-tryon`,
      lastModified: '2026-12-25',
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/styles`,
      lastModified: '2026-12-25',
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/pricing`,
      lastModified: '2026-12-25',
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/compare`,
      lastModified: '2026-12-18',
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/guides`,
      lastModified: '2026-12-23',
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: '2026-12-15',
      changeFrequency: 'monthly',
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/terms`,
      lastModified: '2026-12-15',
      changeFrequency: 'monthly',
      priority: 0.4,
    },
  ];

  const styleRoutes: MetadataRoute.Sitemap = ALL_PUBLIC_STYLE_CATEGORIES.map((cat) => ({
    url: `${SITE_URL}/styles/${cat.id}`,
    lastModified: '2026-12-25',
    changeFrequency: 'weekly',
    priority: cat.id === 'christmas' ? 0.9 : 0.85,
  }));

  const compareRoutes: MetadataRoute.Sitemap = ALL_COMPARE_SLUGS.map((slug) => ({
    url: `${SITE_URL}/compare/${slug}`,
    lastModified: getCompareArticle(slug)?.dateModified || '2026-12-23',
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  const guideRoutes: MetadataRoute.Sitemap = ALL_GUIDE_SLUGS.map((slug) => ({
    url: `${SITE_URL}/guides/${slug}`,
    lastModified: getGuideArticle(slug)?.dateModified || '2026-12-23',
    changeFrequency: 'monthly',
    priority: 0.75,
  }));

  const curatedPassports = await fetchCuratedPassportSummaryList();
  const passportRoutes: MetadataRoute.Sitemap = curatedPassports.map((item) => ({
    url: `${SITE_URL}/p/${encodeURIComponent(item.passportCode)}`,
    lastModified: '2026-12-25',
    changeFrequency: 'monthly',
    priority: 0.65,
  }));

  return [...coreRoutes, ...styleRoutes, ...compareRoutes, ...guideRoutes, ...passportRoutes];
}
