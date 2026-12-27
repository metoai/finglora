import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EditorialPageShell } from '@/components/seo/EditorialPageShell';
import {
  ALL_COMPARE_SLUGS,
  COMPARE_ARTICLES,
  GUIDE_ARTICLES,
  getCompareArticle,
} from '@/lib/aeo-articles';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL, fitMetaDescription } from '@/lib/site';

export function generateStaticParams() {
  return ALL_COMPARE_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getCompareArticle(slug);
  if (!article) return {};

  const description = fitMetaDescription(article.description, 155);

  return {
    title: article.seoTitle,
    description,
    alternates: { canonical: `/compare/${article.slug}` },
    openGraph: {
      title: article.seoTitle,
      description,
      url: `${SITE_URL}/compare/${article.slug}`,
      siteName: SITE_NAME,
      type: 'article',
      publishedTime: article.datePublished,
      modifiedTime: article.dateModified,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title: article.seoTitle,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function CompareArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getCompareArticle(slug);
  if (!article) notFound();

  const related = [
    ...COMPARE_ARTICLES.filter((a) => a.slug !== article.slug),
    GUIDE_ARTICLES[0],
  ].slice(0, 4);

  return <EditorialPageShell article={article} relatedArticles={related} />;
}
