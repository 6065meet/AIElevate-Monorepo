import { describe, expect, it } from 'vitest'
import { DateRangeSchema, FlexibleDateSchema } from './dates'

describe('DateRangeSchema', () => {
  it('should validate valid date ranges without transformation', () => {
    const validDateRange = {
      start: '2023-12-01',
      end: '2023-12-31'
    }

    const result = DateRangeSchema.safeParse(validDateRange)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.start).toBe('2023-12-01')
      expect(result.data.end).toBe('2023-12-31')
    }
  })

  it('should validate same start and end dates', () => {
    const sameDateRange = {
      start: '2023-12-15',
      end: '2023-12-15'
    }

    const result = DateRangeSchema.safeParse(sameDateRange)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.start).toBe('2023-12-15')
      expect(result.data.end).toBe('2023-12-15')
    }
  })

  it('should reject invalid date formats', () => {
    const invalidFormats = [
      { start: '2023/12/01', end: '2023-12-31' },
      { start: '2023-12-1', end: '2023-12-31' },
      { start: '2023-12-01', end: '23-12-31' },
      { start: '12-01-2023', end: '12-31-2023' },
      { start: '2023-12-01T00:00:00Z', end: '2023-12-31' },
      { start: 'invalid-date', end: '2023-12-31' },
      { start: '', end: '2023-12-31' },
      { start: '2023-12-01', end: '' }
    ]

    invalidFormats.forEach(invalidFormat => {
      const result = DateRangeSchema.safeParse(invalidFormat)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(
          result.error.issues.some(issue =>
            issue.message.includes('Invalid date (YYYY-MM-DD)')
          )
        ).toBe(true)
      }
    })
  })

  it('should reject invalid calendar dates', () => {
    const invalidCalendarDates = [
      { start: '2023-02-30', end: '2023-12-31' }, // Invalid February date
      { start: '2023-04-31', end: '2023-12-31' }, // Invalid April date
      { start: '2023-13-01', end: '2023-12-31' }, // Invalid month
      { start: '2023-12-01', end: '2023-02-30' }, // Invalid end date
      { start: '2023-12-01', end: '2023-13-01' } // Invalid end month
    ]

    invalidCalendarDates.forEach(invalidDate => {
      const result = DateRangeSchema.safeParse(invalidDate)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(
          result.error.issues.some(
            issue =>
              issue.message.includes('Invalid start date') ||
              issue.message.includes('Invalid end date')
          )
        ).toBe(true)
      }
    })
  })

  it('should reject start date after end date', () => {
    const invalidRanges = [
      { start: '2023-12-31', end: '2023-12-01' },
      { start: '2024-01-01', end: '2023-12-31' },
      { start: '2023-12-15', end: '2023-12-14' }
    ]

    invalidRanges.forEach(invalidRange => {
      const result = DateRangeSchema.safeParse(invalidRange)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain(
          '`start` must be <= `end`'
        )
      }
    })
  })

  it('should reject missing required fields', () => {
    const incompleteRanges = [
      { start: '2023-12-01' }, // Missing end
      { end: '2023-12-31' }, // Missing start
      {}, // Missing both
      null, // Null value
      undefined // Undefined value
    ]

    incompleteRanges.forEach(incompleteRange => {
      const result = DateRangeSchema.safeParse(incompleteRange)
      expect(result.success).toBe(false)
    })
  })

  it('should handle leap year dates correctly', () => {
    const validLeapYear = { start: '2024-02-29', end: '2024-12-31' } // Valid leap year date
    const invalidLeapYear = { start: '2023-02-29', end: '2023-12-31' } // Invalid non-leap year date

    const validResult = DateRangeSchema.safeParse(validLeapYear)
    expect(validResult.success).toBe(true)

    const invalidResult = DateRangeSchema.safeParse(invalidLeapYear)
    expect(invalidResult.success).toBe(false)
    if (!invalidResult.success) {
      expect(
        invalidResult.error.issues.some(issue =>
          issue.message.includes('Invalid start date')
        )
      ).toBe(true)
    }
  })
})

describe('FlexibleDateSchema', () => {
  it('should transform YYYY-MM-DD to midnight UTC', () => {
    const result = FlexibleDateSchema.parse('2024-01-15')
    expect(result).toBe('2024-01-15T00:00:00Z')
  })

  it('should add Z to datetime without timezone', () => {
    const result = FlexibleDateSchema.parse('2024-01-15T10:30:00')
    expect(result).toBe('2024-01-15T10:30:00Z')
  })

  it('should preserve datetime with UTC timezone', () => {
    const result = FlexibleDateSchema.parse('2024-01-15T10:30:00Z')
    expect(result).toBe('2024-01-15T10:30:00Z')
  })

  it('should preserve datetime with offset timezone', () => {
    const result = FlexibleDateSchema.parse('2024-01-15T10:30:00-05:00')
    expect(result).toBe('2024-01-15T10:30:00-05:00')
  })

  it('should preserve datetime with positive offset timezone', () => {
    const result = FlexibleDateSchema.parse('2024-01-15T10:30:00+02:00')
    expect(result).toBe('2024-01-15T10:30:00+02:00')
  })

  it('should handle ISO 8601 with milliseconds', () => {
    const result = FlexibleDateSchema.parse('2024-01-15T10:30:00.123Z')
    expect(result).toBe('2024-01-15T10:30:00.123Z')
  })

  it('should reject invalid date strings', () => {
    const invalidDates = [
      'invalid-date',
      '2024-13-01', // Invalid month
      '2024-02-30', // Invalid day
      '2024/01/15', // Wrong format
      '',
      'not-a-date'
    ]

    invalidDates.forEach(invalidDate => {
      const result = FlexibleDateSchema.safeParse(invalidDate)
      expect(result.success).toBe(false)
    })
  })

  it('should handle leap year dates', () => {
    const leapYearDate = FlexibleDateSchema.parse('2024-02-29')
    expect(leapYearDate).toBe('2024-02-29T00:00:00Z')

    const nonLeapYearResult = FlexibleDateSchema.safeParse('2023-02-29')
    expect(nonLeapYearResult.success).toBe(false)
  })

  it('should handle edge case dates', () => {
    const startOfYear = FlexibleDateSchema.parse('2024-01-01')
    expect(startOfYear).toBe('2024-01-01T00:00:00Z')

    const endOfYear = FlexibleDateSchema.parse('2024-12-31')
    expect(endOfYear).toBe('2024-12-31T00:00:00Z')
  })
})
