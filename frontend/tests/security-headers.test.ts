import { describe, expect, it } from 'vitest'
import nextConfig from '../next.config'

type HeaderRule = Awaited<ReturnType<NonNullable<typeof nextConfig.headers>>>[number]

// Header values the template must send on every route; the backend's secureHeaders() sends
// the same values for the headers they have in common.
const requiredHeaders: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': "frame-ancestors 'self'",
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=15552000; includeSubDomains',
}

async function loadRules(): Promise<HeaderRule[]> {
  expect(nextConfig.headers, 'next.config.ts must define headers()').toBeTypeOf('function')
  return (await nextConfig.headers?.()) ?? []
}

describe('next.config.ts security headers', () => {
  it('does not announce the stack with X-Powered-By', () => {
    expect(nextConfig.poweredByHeader).toBe(false)
  })

  it('applies the security headers to every route', async () => {
    const rules = await loadRules()

    const catchAll = rules.filter((rule) => rule.source === '/:path*')
    expect(catchAll, "headers() must have a rule whose source is '/:path*'").toHaveLength(1)

    const sent = Object.fromEntries((catchAll[0]?.headers ?? []).map((h) => [h.key, h.value]))
    expect(sent).toMatchObject(requiredHeaders)
  })

  it('does not exempt any route from the security headers', async () => {
    const rules = await loadRules()

    // A has/missing condition or a narrower source would leave routes unprotected.
    for (const rule of rules) {
      expect(rule.source).toBe('/:path*')
      expect(rule.has).toBeUndefined()
      expect(rule.missing).toBeUndefined()
    }
  })

  it('sends each header once', async () => {
    const rules = await loadRules()
    const keys = rules.flatMap((rule) => rule.headers.map((h) => h.key.toLowerCase()))

    expect(new Set(keys).size).toBe(keys.length)
  })
})
