import { buildEmailDigestReportUrl } from '@/src/lib/helpers/buildEmailDigestReportUrl'

describe('buildEmailDigestReportUrl', () => {
  const REPORT_ID = 'report-abc-123'
  const ACCESS_TOKEN = 'a1b2c3d4e5f6'

  it('builds the correct URL with all query params', () => {
    const result = buildEmailDigestReportUrl(
      'http://localhost:5173',
      REPORT_ID,
      ACCESS_TOKEN
    )
    expect(result).toBe(
      `http://localhost:5173/public/email-digest-report/${REPORT_ID}?access_token=${ACCESS_TOKEN}&print=true`
    )
  })

  it('normalises a base URL with a trailing slash', () => {
    const result = buildEmailDigestReportUrl(
      'http://localhost:5173/',
      REPORT_ID,
      ACCESS_TOKEN
    )
    expect(result).toBe(
      `http://localhost:5173/public/email-digest-report/${REPORT_ID}?access_token=${ACCESS_TOKEN}&print=true`
    )
  })

  it('percent-encodes special characters in access_token', () => {
    const tokenWithSpecialChars = 'tok+en/with=special&chars'
    const result = buildEmailDigestReportUrl(
      'http://localhost:5173',
      REPORT_ID,
      tokenWithSpecialChars
    )
    const parsed = new URL(result)
    // searchParams.get() automatically decodes — round-trip must be lossless
    expect(parsed.searchParams.get('access_token')).toBe(tokenWithSpecialChars)
    expect(parsed.searchParams.get('print')).toBe('true')
  })

  it('works with a non-localhost base URL', () => {
    const result = buildEmailDigestReportUrl(
      'https://app.example.com',
      REPORT_ID,
      ACCESS_TOKEN
    )
    expect(result).toBe(
      `https://app.example.com/public/email-digest-report/${REPORT_ID}?access_token=${ACCESS_TOKEN}&print=true`
    )
  })
})
