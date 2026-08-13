import { describe, expect, it } from 'vitest'
import { ISODateTimeString } from '../date'

// Valid ISO 8601 date strings
const validDates = [
  '2025-07-31T12:34:56.789Z',
  '2025-07-31T00:00:00Z',
  '2025-07-31',
  '2025-07-31T23:59:59+00:00'
]

// Invalid date strings
const invalidDates = [
  'not-a-date',
  '',
  '2025-07-32' // invalid day (rolls over, but still not a real date)
]

describe('ISODateTimeString', () => {
  it('accepts valid ISO 8601 date strings', () => {
    for (const date of validDates) {
      const result = ISODateTimeString.safeParse(date)
      expect(result.success).toBe(true)
    }
  })

  it('rejects invalid date strings', () => {
    for (const date of invalidDates) {
      const result = ISODateTimeString.safeParse(date)
      expect(result.success).toBe(false)
    }
  })
})
