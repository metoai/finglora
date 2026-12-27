const DEFAULT_SITE_URL = 'https://finglora.com';

/** Resolves the canonical public origin for metadata, sitemaps, and robots directives. */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return DEFAULT_SITE_URL;
  try {
    return new URL(raw).origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export const SITE_URL = getSiteUrl();
export const SITE_NAME = 'Finglora';
export const SITE_DOMAIN = new URL(SITE_URL).host;

/** Returns the live browser origin on the client and falls back to SITE_URL on SSR. */
export function getRuntimeOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return SITE_URL;
}

export const DEFAULT_OG_IMAGE = {
  url: '/assets/og-finglora.png',
  width: 1200,
  height: 630,
  alt: 'Finglora | See any nail look on your hand before you book',
};

/** Trims a page title cleanly at a word boundary within Bing/Google display limits. */
export function fitMetaTitle(raw: string, maxLength = 53): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;

  const brandSuffix = ` | ${SITE_NAME}`;
  if (clean.endsWith(brandSuffix) && maxLength > brandSuffix.length + 8) {
    const bodyMax = maxLength - brandSuffix.length;
    const body = clean.slice(0, clean.length - brandSuffix.length).trim();
    const sliced = body.slice(0, bodyMax);
    const lastSpace = sliced.lastIndexOf(' ');
    const trimmed = (lastSpace > 8 ? sliced.slice(0, lastSpace) : sliced).replace(/[,:;|–—-]+$/, '').trim();
    return `${trimmed}${brandSuffix}`;
  }

  const sliced = clean.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 12 ? sliced.slice(0, lastSpace) : sliced).replace(/[,:;|–—-]+$/, '').trim();
}

/** Clamps a meta description cleanly at a sentence or word boundary within maxLength. */
export function fitMetaDescription(raw: string, maxLength = 155): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;

  const withinLimit = clean.slice(0, maxLength);
  const sentenceBreak = Math.max(
    withinLimit.lastIndexOf('. '),
    withinLimit.lastIndexOf('! '),
    withinLimit.lastIndexOf('? ')
  );
  if (sentenceBreak >= Math.floor(maxLength * 0.58)) {
    return withinLimit.slice(0, sentenceBreak + 1).trim();
  }

  const sliced = clean.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = (lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced)
    .replace(/[,:;–—-]+$/, '')
    .trim();
  return `${trimmed}…`;
}
