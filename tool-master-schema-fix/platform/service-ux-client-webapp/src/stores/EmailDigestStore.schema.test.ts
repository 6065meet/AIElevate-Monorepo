import { afterEach, describe, expect, it, vi } from 'vitest'
import { EmailDigestDrawerFormSchema } from './EmailDigestStore.schema'

describe('EmailDigestDrawerFormSchema timezone validation', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function parseTimezone(value: string) {
    return EmailDigestDrawerFormSchema.safeParse({
      description: 'Test',
      emailTitle: 'Test',
      recipients: 'a@b.com',
      startOnDate: '2026-01-01',
      time: '09:00',
      timezone: value,
      frequency: 'daily',
      status: 'active',
      customDays: [],
      customInterval: 1,
      customUnit: 'week',
      customMonthlyPattern: 'dayOfMonth',
      organizationIds: ['org-1']
    })
  }

  it('accepts a valid timezone via Intl', () => {
    expect(parseTimezone('America/New_York').success).toBe(true)
  })

  it('accepts UTC', () => {
    expect(parseTimezone('UTC').success).toBe(true)
  })

  it('rejects a nonsense timezone string when Intl is available', () => {
    expect(parseTimezone('Not/A/Timezone').success).toBe(false)
  })

  it('still accepts supported timezones when Intl.DateTimeFormat throws (Intl blocked)', () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('Intl API unavailable')
    })

    // All TIMEZONE_OPTIONS values should remain valid
    expect(parseTimezone('UTC').success).toBe(true)
    expect(parseTimezone('America/New_York').success).toBe(true)
    expect(parseTimezone('Europe/London').success).toBe(true)
  })

  it('rejects an unlisted timezone when Intl.DateTimeFormat throws', () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('Intl API unavailable')
    })

    // Not in TIMEZONE_OPTIONS, so must be rejected even when Intl is blocked
    expect(parseTimezone('America/Indiana/Indianapolis').success).toBe(false)
  })

  it('rejects an empty timezone string', () => {
    expect(parseTimezone('').success).toBe(false)
  })
})
