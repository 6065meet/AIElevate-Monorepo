import { describe, expect, it } from 'vitest'
import { isEmailDigestReportRoute } from './isEmailDigestReportRoute'
import { matchesRoute, requiresAuth } from './requiresAuth'

describe('matchesRoute', () => {
  it('matches static route when pathname has one trailing slash', () => {
    expect(matchesRoute('/login/', '/login')).toBe(true)
  })

  it('matches parameterized route when pathname has one trailing slash', () => {
    expect(
      matchesRoute(
        '/public/email-digest-report/report-123/',
        '/public/email-digest-report/$reportId'
      )
    ).toBe(true)
  })

  it('does not collapse multiple trailing slashes into a valid match', () => {
    expect(matchesRoute('/login//', '/login')).toBe(false)
  })
})

describe('requiresAuth', () => {
  it('returns false for canonical public email digest report route', () => {
    expect(requiresAuth('/public/email-digest-report/report-123')).toBe(false)
  })

  it('returns false for legacy public email digest report route', () => {
    expect(requiresAuth('/email-digest-report/report-123')).toBe(false)
  })

  it('returns false for canonical public email digest report route with trailing slash', () => {
    expect(requiresAuth('/public/email-digest-report/report-123/')).toBe(false)
  })

  it('returns false for unknown public-prefixed path', () => {
    expect(requiresAuth('/public/not-a-real-route')).toBe(false)
  })

  it('returns false for login route', () => {
    expect(requiresAuth('/login')).toBe(false)
  })

  it('returns false for login route with trailing slash', () => {
    expect(requiresAuth('/login/')).toBe(false)
  })

  it('returns true for protected dashboard route', () => {
    expect(requiresAuth('/dashboard')).toBe(true)
  })
})

describe('isEmailDigestReportRoute', () => {
  it('matches canonical public email digest report route', () => {
    expect(
      isEmailDigestReportRoute('/public/email-digest-report/report-123')
    ).toBe(true)
  })

  it('matches legacy email digest report route', () => {
    expect(isEmailDigestReportRoute('/email-digest-report/report-123')).toBe(
      true
    )
  })

  it('matches canonical public email digest report route with trailing slash', () => {
    expect(
      isEmailDigestReportRoute('/public/email-digest-report/report-123/')
    ).toBe(true)
  })

  it('does not match non-report route', () => {
    expect(isEmailDigestReportRoute('/dashboard')).toBe(false)
  })
})
