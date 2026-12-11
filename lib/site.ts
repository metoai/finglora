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
  alt: 'Finglora — See any nail look on your hand before you book',
};
