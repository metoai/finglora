/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  skipTrailingSlashRedirect: true,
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
      { source: '/ingest/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/ingest/decide', destination: 'https://us.i.posthog.com/decide' },
      { source: '/ingest/:path*', destination: 'https://us.i.posthog.com/:path*' },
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
};

export default nextConfig;
