import { CalendarDate, parseDate } from '@internationalized/date'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
  EMPTY_VALUE_DISPLAY
} from '@/service-design-system'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import { createTestContext } from '@/src/test/createTestContext'
import {
  areDateValueRangesEqual,
  dateFormatter,
  dateStringToCalendarDate,
  dateStringToNativeDate,
  dateValueDateToISODateString,
  dateValueToISODateTime,
  dateValueToNativeDate,
  formatDateOrNull,
  formatIsoCalendarDateOrNull,
  formatIsoDateOrNull,
  getBrowserTimezone,
  getLabelOrTriggerLabel,
  getMatchingStandardDateRangeId,
  getNativeDateRangeForDisplay,
  getTranslatedRanges,
  isoStringToDateOrNull,
  nativeDateToISODateString,
  parseListParamsDateRangeValues
} from '../dates'

describe('Date Helper Functions', () => {
  const testContext = createTestContext()
  let i18nHelpers: I18nHelpers

  beforeEach(() => {
    testContext.restoreAll()
    i18nHelpers = testContext.createEnvironment().i18n.i18nHelpers
  })

  describe('dateFormatter', () => {
    it('should format valid ISO date with default format', () => {
      const formatter = dateFormatter('2023-01-15T10:30:00Z')
      expect(formatter.display()).toBe('01/15/2023')
    })

    it('should format with custom format', () => {
      const formatter = dateFormatter('2023-01-15T10:30:00Z')
      expect(formatter.display('yyyy-MM-dd')).toBe('2023-01-15')
    })

    it('should format with various custom formats', () => {
      const formatter = dateFormatter('2023-01-15T10:30:00Z')
      expect(formatter.display('MMMM dd, yyyy')).toBe('January 15, 2023')
      expect(formatter.display('dd/MM/yyyy')).toBe('15/01/2023')
    })

    it('should return fallback for invalid date', () => {
      const formatter = dateFormatter('invalid-date')
      expect(formatter.display()).toBe(EMPTY_VALUE_DISPLAY)
    })

    it('should return custom fallback for undefined date', () => {
      const formatter = dateFormatter(undefined, 'N/A')
      expect(formatter.display()).toBe('N/A')
    })

    it('should return fallback for empty string', () => {
      const formatter = dateFormatter('')
      expect(formatter.display()).toBe(EMPTY_VALUE_DISPLAY)
    })
  })

  describe('formatIsoDateOrNull', () => {
    it('should format valid ISO date with default format', () => {
      expect(formatIsoDateOrNull('2026-04-02T12:00:00.000Z')).toBe('04/02/2026')
    })

    it('should return null for invalid ISO date', () => {
      expect(formatIsoDateOrNull('not-a-date')).toBeNull()
    })

    it('should return null when value is missing', () => {
      expect(formatIsoDateOrNull(undefined)).toBeNull()
      expect(formatIsoDateOrNull('')).toBeNull()
    })
  })

  describe('formatIsoCalendarDateOrNull', () => {
    // Tests run with `Settings.defaultZone = 'America/New_York'` (see
    // src/test/test-setup.ts). A `T00:00:00Z` calendar-date value is 19:00 the
    // previous day in that zone, so it is the exact case where the local-zone
    // helper (formatIsoDateOrNull) would shift and the calendar-date helper
    // must not.
    it('renders the calendar day regardless of local timezone', () => {
      expect(formatIsoCalendarDateOrNull('2023-01-01T00:00:00.000Z')).toBe(
        '01/01/2023'
      )
    })

    it('does not exhibit the local-zone one-day skew that formatIsoDateOrNull has', () => {
      // Locks in the calendar-date fix: the local-zone helper renders the
      // previous day in America/New_York, while the calendar-date helper keeps
      // the day the value was authored on.
      expect(formatIsoDateOrNull('2023-01-01T00:00:00.000Z')).toBe('12/31/2022')
      expect(formatIsoCalendarDateOrNull('2023-01-01T00:00:00.000Z')).toBe(
        '01/01/2023'
      )
    })

    it('accepts a bare YYYY-MM-DD string', () => {
      expect(formatIsoCalendarDateOrNull('2023-06-15')).toBe('06/15/2023')
    })

    it('supports a custom format', () => {
      expect(
        formatIsoCalendarDateOrNull('2023-06-15T00:00:00.000Z', 'yyyy-MM-dd')
      ).toBe('2023-06-15')
    })

    it('returns null for invalid or missing values', () => {
      expect(formatIsoCalendarDateOrNull('not-a-date')).toBeNull()
      expect(formatIsoCalendarDateOrNull(undefined)).toBeNull()
      expect(formatIsoCalendarDateOrNull('')).toBeNull()
    })
  })

  describe('isoStringToDateOrNull', () => {
    it('should parse valid ISO date values', () => {
      expect(isoStringToDateOrNull('2026-04-02T12:00:00.000Z')).toBeInstanceOf(
        Date
      )
    })

    it('should return null for invalid or missing values', () => {
      expect(isoStringToDateOrNull('not-a-date')).toBeNull()
      expect(isoStringToDateOrNull(undefined)).toBeNull()
      expect(isoStringToDateOrNull('')).toBeNull()
    })
  })

  describe('formatDateOrNull', () => {
    it('should format valid Date values', () => {
      expect(formatDateOrNull(new Date('2026-04-02T12:00:00.000Z'))).toBe(
        '04/02/2026'
      )
    })

    it('should return null for invalid or missing dates', () => {
      expect(formatDateOrNull(new Date('invalid-date'))).toBeNull()
      expect(formatDateOrNull(null)).toBeNull()
      expect(formatDateOrNull(undefined)).toBeNull()
    })
  })

  describe('displayDateTime', () => {
    it('should format date with standard datetime format', () => {
      const formatter = dateFormatter('2024-01-15T15:30:00Z')
      // 2024-01-15T15:30:00Z in America/New_York (EST, UTC-5) = 10:30 AM
      expect(formatter.displayDateTime()).toBe('01/15/2024, 10:30 AM')
    })

    it('should return fallback for invalid date', () => {
      const formatter = dateFormatter('invalid-date')
      expect(formatter.displayDateTime()).toBe(EMPTY_VALUE_DISPLAY)
    })

    it('should return fallback for undefined date', () => {
      const formatter = dateFormatter(undefined)
      expect(formatter.displayDateTime()).toBe(EMPTY_VALUE_DISPLAY)
    })

    it('should handle PM times correctly', () => {
      const formatter = dateFormatter('2024-01-15T23:59:00Z')
      // 2024-01-15T23:59:00Z in America/New_York (EST, UTC-5) = 6:59 PM
      expect(formatter.displayDateTime()).toBe('01/15/2024, 6:59 PM')
    })
  })

  describe('displayCalendarDate', () => {
    it('formats the calendar day even for UTC-midnight ISO strings', () => {
      // In America/New_York, `.display()` would return '12/31/2022' for this
      // value; `.displayCalendarDate()` must not shift by zone.
      const formatter = dateFormatter('2023-01-01T00:00:00.000Z')
      expect(formatter.displayCalendarDate()).toBe('01/01/2023')
    })

    it('accepts a bare YYYY-MM-DD input', () => {
      const formatter = dateFormatter('2023-06-15')
      expect(formatter.displayCalendarDate()).toBe('06/15/2023')
    })

    it('supports a custom format', () => {
      const formatter = dateFormatter('2023-06-15T00:00:00.000Z')
      expect(formatter.displayCalendarDate('yyyy-MM-dd')).toBe('2023-06-15')
    })

    it('returns default fallback for invalid date', () => {
      const formatter = dateFormatter('invalid-date')
      expect(formatter.displayCalendarDate()).toBe(EMPTY_VALUE_DISPLAY)
    })

    it('returns custom fallback for undefined date', () => {
      const formatter = dateFormatter(undefined, 'N/A')
      expect(formatter.displayCalendarDate()).toBe('N/A')
    })

    it('returns default fallback for empty string', () => {
      const formatter = dateFormatter('')
      expect(formatter.displayCalendarDate()).toBe(EMPTY_VALUE_DISPLAY)
    })
  })

  describe('dateValueDateToISODateString', () => {
    it('should convert DateValue to ISO string', () => {
      const dateValue = parseDate('2023-01-15')
      const result = dateValueDateToISODateString(dateValue)
      expect(result).toBe('2023-01-15')
    })

    it('should pad single digit months and days', () => {
      const dateValue = parseDate('2023-01-05')
      const result = dateValueDateToISODateString(dateValue)
      expect(result).toBe('2023-01-05')
    })

    it('should handle years with fewer than 4 digits', () => {
      const dateValue = new CalendarDate(23, 1, 15)
      const result = dateValueDateToISODateString(dateValue)
      expect(result).toBe('0023-01-15')
    })
  })

  describe('dateValueToISODateTime', () => {
    it('should convert DateValue to ISO datetime string with UTC timezone', () => {
      const dateValue = parseDate('2023-01-15')
      const result = dateValueToISODateTime(dateValue)
      expect(result).toBe('2023-01-15T00:00:00.000Z')
    })

    it('should pad single digit months', () => {
      const dateValue = parseDate('2023-01-15')
      const result = dateValueToISODateTime(dateValue)
      expect(result).toBe('2023-01-15T00:00:00.000Z')
    })

    it('should pad single digit days', () => {
      const dateValue = parseDate('2023-12-05')
      const result = dateValueToISODateTime(dateValue)
      expect(result).toBe('2023-12-05T00:00:00.000Z')
    })

    it('should pad both single digit month and day', () => {
      const dateValue = parseDate('2023-01-05')
      const result = dateValueToISODateTime(dateValue)
      expect(result).toBe('2023-01-05T00:00:00.000Z')
    })

    it('should handle years with fewer than 4 digits', () => {
      const dateValue = new CalendarDate(23, 1, 15)
      const result = dateValueToISODateTime(dateValue)
      expect(result).toBe('0023-01-15T00:00:00.000Z')
    })

    it('should handle 1-digit years', () => {
      const dateValue = new CalendarDate(5, 6, 20)
      const result = dateValueToISODateTime(dateValue)
      expect(result).toBe('0005-06-20T00:00:00.000Z')
    })

    it('should handle 2-digit years', () => {
      const dateValue = new CalendarDate(99, 12, 31)
      const result = dateValueToISODateTime(dateValue)
      expect(result).toBe('0099-12-31T00:00:00.000Z')
    })

    it('should handle 3-digit years', () => {
      const dateValue = new CalendarDate(999, 7, 4)
      const result = dateValueToISODateTime(dateValue)
      expect(result).toBe('0999-07-04T00:00:00.000Z')
    })

    it('should set time to midnight UTC (00:00:00.000Z)', () => {
      const dateValue = parseDate('2023-06-15')
      const result = dateValueToISODateTime(dateValue)
      expect(result).toContain('T00:00:00.000Z')
    })

    it('should handle end of year dates', () => {
      const dateValue = parseDate('2023-12-31')
      const result = dateValueToISODateTime(dateValue)
      expect(result).toBe('2023-12-31T00:00:00.000Z')
    })

    it('should handle beginning of year dates', () => {
      const dateValue = parseDate('2023-01-01')
      const result = dateValueToISODateTime(dateValue)
      expect(result).toBe('2023-01-01T00:00:00.000Z')
    })

    it('should handle leap year dates', () => {
      const dateValue = parseDate('2024-02-29')
      const result = dateValueToISODateTime(dateValue)
      expect(result).toBe('2024-02-29T00:00:00.000Z')
    })

    it('should handle dates with all single digits', () => {
      const dateValue = new CalendarDate(2023, 1, 1)
      const result = dateValueToISODateTime(dateValue)
      expect(result).toBe('2023-01-01T00:00:00.000Z')
    })

    it('should handle dates with all double digits', () => {
      const dateValue = parseDate('2023-11-22')
      const result = dateValueToISODateTime(dateValue)
      expect(result).toBe('2023-11-22T00:00:00.000Z')
    })
  })

  describe('getBrowserTimezone', () => {
    it('should return a timezone string', () => {
      const timezone = getBrowserTimezone()
      expect(typeof timezone).toBe('string')
      expect(timezone.length).toBeGreaterThan(0)
      // Should be something like 'America/New_York' or 'UTC'
      expect(timezone).toMatch(/^[A-Za-z_/]+$/)
    })
  })

  describe('dateValueToNativeDate', () => {
    it('should convert DateValue to native Date', () => {
      const dateValue = parseDate('2023-01-15')
      const result = dateValueToNativeDate(dateValue)
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(0) // January is 0 in native Date
      expect(result.getDate()).toBe(15)
    })

    it('should respect specified timezone', () => {
      const dateValue = parseDate('2023-01-15')
      const result = dateValueToNativeDate(dateValue, 'UTC')
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
    })
  })

  describe('dateStringToCalendarDate', () => {
    it('should convert simple date string to CalendarDate', () => {
      const result = dateStringToCalendarDate('2023-01-15')
      expect(result.year).toBe(2023)
      expect(result.month).toBe(1) // CalendarDate month is 1-based
      expect(result.day).toBe(15)
    })

    it('should extract date part from datetime string', () => {
      const result = dateStringToCalendarDate('2023-01-15T10:30:00Z')
      expect(result.year).toBe(2023)
      expect(result.month).toBe(1)
      expect(result.day).toBe(15)
    })

    it('should throw error for empty string', () => {
      expect(() => dateStringToCalendarDate('')).toThrow('Invalid date string')
    })
  })

  describe('dateStringToNativeDate', () => {
    it('should convert simple date string to native Date', () => {
      const result = dateStringToNativeDate('2023-01-15')
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(0) // JavaScript Date month is 0-based
      expect(result.getDate()).toBe(15)
    })

    it('should extract date part from datetime string', () => {
      const result = dateStringToNativeDate('2023-01-15T10:30:00Z')
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(0)
      expect(result.getDate()).toBe(15)
    })

    it('should throw error for empty string', () => {
      expect(() => dateStringToNativeDate('')).toThrow('Invalid date string')
    })
  })

  describe('nativeDateToISODateString', () => {
    it('should convert native Date to ISO date string', () => {
      const date = new Date('2023-01-15T10:30:00Z')
      const result = nativeDateToISODateString(date)
      expect(result).toBe('2023-01-15')
    })

    it('should extract only date part ignoring time', () => {
      const date = new Date('2023-12-25T23:59:59.999Z')
      const result = nativeDateToISODateString(date)
      expect(result).toBe('2023-12-25')
    })
  })

  describe('parseListParamsDateRangeValues', () => {
    it('should parse inclusive range values from ListParams operators', () => {
      const result = parseListParamsDateRangeValues([
        'gte:2026-05-01',
        'lt:2026-06-01'
      ])

      expect(result).toEqual({
        start: parseDate('2026-05-01'),
        end: parseDate('2026-05-31')
      })
    })

    it('should return null when operators do not form a complete range', () => {
      expect(parseListParamsDateRangeValues(['gte:2026-05-01'])).toBeNull()
    })
  })

  describe('areDateValueRangesEqual', () => {
    it('should return true when both ranges have the same calendar dates', () => {
      expect(
        areDateValueRangesEqual(
          {
            start: parseDate('2026-05-01'),
            end: parseDate('2026-05-31')
          },
          {
            start: parseDate('2026-05-01'),
            end: parseDate('2026-05-31')
          }
        )
      ).toBe(true)
    })

    it('should return false when either calendar date differs', () => {
      expect(
        areDateValueRangesEqual(
          {
            start: parseDate('2026-05-01'),
            end: parseDate('2026-05-30')
          },
          {
            start: parseDate('2026-05-01'),
            end: parseDate('2026-05-31')
          }
        )
      ).toBe(false)
    })
  })

  describe('getMatchingStandardDateRangeId', () => {
    it('should prefer a matching standard preset over custom', () => {
      const thisMonthRange = BASIC_DATE_RANGE_PICKER_STANDARD_RANGES.find(
        range => range.id === 'this-month'
      )?.range

      if (!thisMonthRange) {
        throw new Error('Expected the this-month range to exist')
      }

      expect(getMatchingStandardDateRangeId(thisMonthRange)).toBe('this-month')
    })

    it('should fall back to custom for non-standard ranges', () => {
      expect(
        getMatchingStandardDateRangeId({
          start: parseDate('2026-05-02'),
          end: parseDate('2026-05-03')
        })
      ).toBe('custom')
    })
  })

  describe('getNativeDateRangeForDisplay', () => {
    it('should format date ranges with i18n', () => {
      const sameDayRange = {
        start: new Date('2023-01-15T10:00:00'),
        end: new Date('2023-01-15T10:00:00')
      }
      const sameYearRange = {
        start: new Date('2023-01-15T10:00:00'),
        end: new Date('2023-06-25T10:00:00')
      }

      const sameDayResult = getNativeDateRangeForDisplay(
        i18nHelpers,
        sameDayRange,
        'custom'
      )
      const sameYearResult = getNativeDateRangeForDisplay(
        i18nHelpers,
        sameYearRange,
        'custom'
      )

      expect(typeof sameDayResult).toBe('string')
      expect(sameDayResult.length).toBeGreaterThan(0)
      expect(typeof sameYearResult).toBe('string')
      expect(sameYearResult.length).toBeGreaterThan(0)
    })

    it('should fallback to custom range when key does not exist', () => {
      const range = {
        start: new Date('2023-01-15T10:00:00'),
        end: new Date('2024-06-25T10:00:00')
      }

      const result = getNativeDateRangeForDisplay(
        i18nHelpers,
        range,
        'nonexistent-key'
      )

      expect(typeof result).toBe('string')
      expect(result.length).toBeGreaterThan(0)
    })
  })

  describe('getLabelOrTriggerLabel', () => {
    const mockProps = {
      range: {
        start: parseDate('2023-01-01'),
        end: parseDate('2023-01-07')
      },
      customRangeLabel: 'Custom Range',
      isSelected: false
    }

    it('should return label for range with props.range', () => {
      const range = { id: 'last-7-days' as const }
      const result = getLabelOrTriggerLabel(
        i18nHelpers,
        mockProps,
        range,
        'label'
      )
      expect(typeof result).toBe('string')
      expect(result.length).toBeGreaterThan(0)
    })

    it('should return triggerLabel for range', () => {
      const range = { id: 'last-7-days' as const }
      const result = getLabelOrTriggerLabel(
        i18nHelpers,
        mockProps,
        range,
        'triggerLabel'
      )
      expect(typeof result).toBe('string')
      expect(result.length).toBeGreaterThan(0)
    })

    it('should use range.range when props.range is null', () => {
      const propsWithoutRange = { ...mockProps, range: null }
      const range = {
        id: 'custom' as const,
        range: {
          start: parseDate('2023-01-01'),
          end: parseDate('2023-01-07')
        }
      }

      const result = getLabelOrTriggerLabel(
        i18nHelpers,
        propsWithoutRange,
        range,
        'label'
      )
      expect(typeof result).toBe('string')
      expect(result.length).toBeGreaterThan(0)
    })
  })

  describe('getTranslatedRanges', () => {
    it('should return array of translated ranges with function properties', () => {
      const result = getTranslatedRanges(i18nHelpers)

      expect(Array.isArray(result)).toBe(true)
      expect(result.length).toBeGreaterThan(0)
      expect(result.every(range => range !== null)).toBe(true)

      const customRange = result.find(range => range?.id === 'custom')
      expect(customRange).toBeDefined()
      expect(typeof customRange?.triggerLabel).toBe('function')
      expect(typeof customRange?.label).toBe('function')
    })

    it('should only include allowed range IDs', () => {
      const result = getTranslatedRanges(i18nHelpers)
      const allowedIds = [
        'custom',
        'last-7-days',
        'last-month',
        'this-month',
        'last-quarter',
        'this-quarter'
      ]
      const resultIds = result.map(range => range?.id).filter(Boolean)

      resultIds.forEach(id => {
        expect(allowedIds).toContain(id)
      })
    })

    it('should execute label functions correctly', () => {
      const result = getTranslatedRanges(i18nHelpers)
      const mockProps = {
        range: {
          start: parseDate('2023-01-01'),
          end: parseDate('2023-01-31')
        },
        customRangeLabel: 'Test Range',
        isSelected: false
      }

      for (const range of result) {
        if (range && typeof range.label === 'function') {
          const labelResult = range.label(mockProps)
          expect(typeof labelResult).toBe('string')
          expect(labelResult.length).toBeGreaterThan(0)
        }
      }
    })
  })
})
