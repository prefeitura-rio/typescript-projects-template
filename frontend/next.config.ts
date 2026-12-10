import type { NextConfig } from 'next'

// The same protections the backend template gets from hono's secureHeaders().
const securityHeaders = [
  // Browsers must not guess a content type different from the declared one (MIME sniffing).
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Clickjacking: only same-origin pages may frame the app. The legacy header covers browsers
  // without CSP frame-ancestors support.
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  // Browsers only honour this header over HTTPS, so it is inert on http://localhost.
  { key: 'Strict-Transport-Security', value: 'max-age=15552000; includeSubDomains' },
]

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Do not announce the stack with `X-Powered-By: Next.js`.
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

export default nextConfig
