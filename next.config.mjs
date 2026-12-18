// Proxy PostHog to the region in NEXT_PUBLIC_POSTHOG_HOST: us.i.posthog.com or eu.i.posthog.com
const posthogApiHost = new URL(process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com').hostname;
const posthogAssetHost = posthogApiHost.replace('.i.posthog.com', '-assets.i.posthog.com');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 2592000,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'xwfazcaxniogiyyaovau.supabase.co',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      { source: '/ingest/static/:path*', destination: `https://${posthogAssetHost}/static/:path*` },
      { source: '/ingest/array/:path*', destination: `https://${posthogAssetHost}/array/:path*` },
      { source: '/ingest/:path*', destination: `https://${posthogApiHost}/:path*` },
      { source: '/home', destination: '/' },
      { source: '/explore', destination: '/' },
      { source: '/gallery', destination: '/' },
      { source: '/tryon', destination: '/' },
      { source: '/try-on', destination: '/' },
      { source: '/upload', destination: '/' },
      { source: '/ai-create', destination: '/' },
      { source: '/create', destination: '/' },
      { source: '/studio', destination: '/' },
      { source: '/ask-friends', destination: '/' },
      { source: '/ask-friends/results', destination: '/' },
      { source: '/ask-friends/results/:id', destination: '/' },
      { source: '/compare', destination: '/' },
      { source: '/favorites', destination: '/' },
      { source: '/saved', destination: '/' },
      { source: '/history', destination: '/' },
      { source: '/passport', destination: '/' },
      { source: '/profile', destination: '/' },
      { source: '/account', destination: '/' },
      { source: '/onboarding', destination: '/' },
    ];
  },
  // Required to support PostHog trailing slash API requests
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
