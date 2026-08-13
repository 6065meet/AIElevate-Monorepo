import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  detectBrowserTimezone,
  formatDateTimeWithTimezone
} from './timeFormatting'

const VALID_TIMEZONES = [
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'UTC'
] as const

/** Builds a mocked Intl.DateTimeFormat that resolves to the given timeZone. */
function mockDateTimeFormatWithTimeZone(timeZone: string) {
  return {
    resolvedOptions: (): Intl.ResolvedDateTimeFormatOptions => ({
      locale: 'en-US',
      calendar: 'gregory',
      numberingSystem: 'latn',
      timeZone
    }),
    format: vi.fn(),
    formatToParts: vi.fn(),
    formatRange: vi.fn(),
    formatRangeToParts: vi.fn()
  }
}

describe('detectBrowserTimezone', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns the browser timezone when it is in the valid list', () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue(
      mockDateTimeFormatWithTimeZone('America/New_York')
    )

    expect(detectBrowserTimezone(VALID_TIMEZONES)).toBe('America/New_York')
  })

  it('returns UTC when the browser timezone is not in the valid list', () => {
    // e.g. a canonical IANA alias that our dropdown does not include
    vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue(
      mockDateTimeFormatWithTimeZone('America/Indiana/Indianapolis')
    )

    expect(detectBrowserTimezone(VALID_TIMEZONES)).toBe('UTC')
  })

  it('returns UTC when the browser returns an empty timezone string', () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue(
      mockDateTimeFormatWithTimeZone('')
    )

    expect(detectBrowserTimezone(VALID_TIMEZONES)).toBe('UTC')
  })

  it('returns UTC when Intl.DateTimeFormat throws', () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('Intl API unavailable')
    })

    expect(detectBrowserTimezone(VALID_TIMEZONES)).toBe('UTC')
  })

  it('returns UTC when no valid timezones are provided', () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue(
      mockDateTimeFormatWithTimeZone('America/New_York')
    )

    expect(detectBrowserTimezone([])).toBe('UTC')
  })
})

describe('formatDateTimeWithTimezone', () => {
  it('falls back to UTC for invalid legacy timezone strings', () => {
    const date = new Date('2026-05-05T05:30:00.000Z')

    expect(formatDateTimeWithTimezone(date, 'UTC-5')).toBe(
      'Tue, May 5, 2026 at 5:30 AM UTC'
    )
  })

  it('uses a date-specific timezone suffix when DST changes', () => {
    const summerDate = new Date('2026-07-01T12:00:00.000Z')
    const winterDate = new Date('2026-01-01T12:00:00.000Z')

    const summerDisplay = formatDateTimeWithTimezone(
      summerDate,
      'Europe/London'
    )
    const winterDisplay = formatDateTimeWithTimezone(
      winterDate,
      'Europe/London'
    )

    expect(summerDisplay).toContain('1:00 PM')
    expect(winterDisplay).toContain('12:00 PM')
    expect(summerDisplay).not.toEqual(winterDisplay)
    expect(summerDisplay).toMatch(/ (BST|GMT\+1)$/)
    expect(winterDisplay).toMatch(/ GMT$/)
  })
})
