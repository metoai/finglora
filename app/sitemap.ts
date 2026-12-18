import type { MetadataRoute } from 'next';
import { EXPLORE_CATEGORIES } from '@/constants/explore-categories';
import { ALL_COMPARE_SLUGS, ALL_GUIDE_SLUGS, getCompareArticle, getGuideArticle } from '@/lib/aeo-articles';
import { SITE_URL } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const coreRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: '2026-12-18',
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${SITE_URL}/free-tryon`,
      lastModified: '2026-12-18',
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/styles`,
      lastModified: '2026-12-18',
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/pricing`,
      lastModified: '2026-12-18',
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
      lastModified: '2026-12-18',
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

  const styleRoutes: MetadataRoute.Sitemap = EXPLORE_CATEGORIES.map((cat) => ({
    url: `${SITE_URL}/styles/${cat.id}`,
    lastModified: '2026-12-18',
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  const compareRoutes: MetadataRoute.Sitemap = ALL_COMPARE_SLUGS.map((slug) => ({
    url: `${SITE_URL}/compare/${slug}`,
    lastModified: getCompareArticle(slug)?.dateModified || '2026-12-18',
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  const guideRoutes: MetadataRoute.Sitemap = ALL_GUIDE_SLUGS.map((slug) => ({
    url: `${SITE_URL}/guides/${slug}`,
    lastModified: getGuideArticle(slug)?.dateModified || '2026-12-18',
    changeFrequency: 'monthly',
    priority: 0.75,
  }));

  return [...coreRoutes, ...styleRoutes, ...compareRoutes, ...guideRoutes];
}
