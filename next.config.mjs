/** @type {import('next').NextConfig} */
const PRIVATE_HEADERS = [
  { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, noimageindex' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
]

const nextConfig = {
  // standalone braucht es nur für den eigenen Container (Hetzner); Vercel baut selbst.
  ...(process.env.VERCEL ? {} : { output: 'standalone' }),
  poweredByHeader: false,
  async headers() {
    return [
      ...['/s/:rest*', '/p/:rest*', '/a/:rest*'].map((source) => ({
        source,
        headers: PRIVATE_HEADERS,
      })),
      {
        source: '/api/s/:rest*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
        ],
      },
    ]
  },
}

export default nextConfig
