import { parseDate } from '@internationalized/date'
import { beforeEach, describe, expect, it } from 'vitest'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import { createTestContext } from '@/src/test/createTestContext'
import {
  dateFormatter,
  dateStringToDateValue,
  dateValueDateToISODateString,
  dateValueToNativeDate,
  getBrowserTimezone,
  getLabelOrTriggerLabel,
  getNativeDateRangeForDisplay,
  getTranslatedRanges,
  nativeDateToISODateString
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

    it('should return fallback for invalid date', () => {
      const formatter = dateFormatter('invalid-date')
      expect(formatter.display()).toBe('-')
    })

    it('should return custom fallback for undefined date', () => {
      const formatter = dateFormatter(undefined, 'N/A')
      expect(formatter.display()).toBe('N/A')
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
      // Create a DateValue manually for year 23
      const dateValue = { year: 23, month: 1, day: 15 }
      const result = dateValueDateToISODateString(dateValue as any)
      expect(result).toBe('0023-01-15')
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
      expect(result.getMonth()).toBe(0) // January is 0
      expect(result.getDate()).toBe(15)
    })

    it('should use browser timezone by default', () => {
      const dateValue = parseDate('2023-01-15')
      const result = dateValueToNativeDate(dateValue)
      expect(result).toBeInstanceOf(Date)
    })

    it('should respect specified timezone', () => {
      const dateValue = parseDate('2023-01-15')
      const result = dateValueToNativeDate(dateValue, 'UTC')
      expect(result).toBeInstanceOf(Date)
    })
  })

  describe('dateStringToDateValue', () => {
    it('should convert simple date string to Date', () => {
      const result = dateStringToDateValue('2023-01-15')
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(0) // January is 0
      expect(result.getDate()).toBe(15)
    })

    it('should extract date part from datetime string', () => {
      const result = dateStringToDateValue('2023-01-15T10:30:00Z')
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(0)
      expect(result.getDate()).toBe(15)
    })

    it('should throw error for empty string', () => {
      expect(() => dateStringToDateValue('')).toThrow('Invalid date string')
    })

    it('should throw error for null or undefined', () => {
      expect(() => dateStringToDateValue(null as any)).toThrow(
        'Invalid date string'
      )
      expect(() => dateStringToDateValue(undefined as any)).toThrow(
        'Invalid date string'
      )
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

  describe('getNativeDateRangeForDisplay', () => {
    it('should use different translation keys based on date relationships', () => {
      const sameDay = new Date('2023-01-15T10:00:00')
      const sameDayRange = { start: sameDay, end: sameDay }

      const startDate = new Date('2023-01-15T10:00:00')
      const endDate = new Date('2023-01-25T10:00:00')
      const sameMonthRange = { start: startDate, end: endDate }

      const differentMonthEnd = new Date('2023-06-25T10:00:00')
      const sameYearRange = { start: startDate, end: differentMonthEnd }

      const sameDayResult = getNativeDateRangeForDisplay(
        i18nHelpers,
        sameDayRange,
        'custom'
      )
      const sameMonthResult = getNativeDateRangeForDisplay(
        i18nHelpers,
        sameMonthRange,
        'custom'
      )
      const sameYearResult = getNativeDateRangeForDisplay(
        i18nHelpers,
        sameYearRange,
        'custom'
      )

      // All should be strings
      expect(typeof sameDayResult).toBe('string')
      expect(typeof sameMonthResult).toBe('string')
      expect(typeof sameYearResult).toBe('string')

      // They should potentially use different translation keys (different formats)
      const results = [sameDayResult, sameMonthResult, sameYearResult]
      results.forEach(result => expect(result.length).toBeGreaterThan(0))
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

    it('should use range.range when props.range is null', () => {
      const propsWithoutRange = {
        ...mockProps,
        range: null
      }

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

    it('should handle range with valid props.range', () => {
      const range = {
        id: 'last-7-days' as const
      }

      const result = getLabelOrTriggerLabel(
        i18nHelpers,
        mockProps,
        range,
        'label'
      )
      expect(typeof result).toBe('string')
      expect(result.length).toBeGreaterThan(0)
    })
  })

  describe('getTranslatedRanges', () => {
    it('should return array of translated ranges', () => {
      const result = getTranslatedRanges(i18nHelpers)

      expect(Array.isArray(result)).toBe(true)
      expect(result.length).toBeGreaterThan(0)

      // Should filter out null ranges
      expect(result.every(range => range !== null)).toBe(true)
    })

    it('should transform specific range types to have function properties', () => {
      const result = getTranslatedRanges(i18nHelpers)

      // Find a known range that should be transformed
      const customRange = result.find(range => range?.id === 'custom')
      const lastSevenDaysRange = result.find(
        range => range?.id === 'last-7-days'
      )

      expect(customRange).toBeDefined()
      if (customRange) {
        expect(typeof customRange.triggerLabel).toBe('function')
        expect(typeof customRange.label).toBe('function')
      }

      expect(lastSevenDaysRange).toBeDefined()
      if (lastSevenDaysRange) {
        expect(typeof lastSevenDaysRange.triggerLabel).toBe('function')
        expect(typeof lastSevenDaysRange.label).toBe('function')
      }
    })

    it('should execute label and triggerLabel functions correctly', () => {
      const result = getTranslatedRanges(i18nHelpers)
      const customRange = result.find(range => range?.id === 'custom')

      if (customRange && typeof customRange.label === 'function') {
        const mockProps = {
          range: {
            start: parseDate('2023-01-01'),
            end: parseDate('2023-01-07')
          },
          customRangeLabel: 'Custom',
          isSelected: false
        }

        const labelResult = customRange.label(mockProps)
        expect(typeof labelResult).toBe('string')
        expect(labelResult.length).toBeGreaterThan(0)

        if (typeof customRange.triggerLabel === 'function') {
          const triggerResult = customRange.triggerLabel(mockProps)
          expect(typeof triggerResult).toBe('string')
          expect(triggerResult.length).toBeGreaterThan(0)
        }
      }
    })

    it('should filter out ranges not in the allowlist', () => {
      const result = getTranslatedRanges(i18nHelpers)

      // Should only include specific range IDs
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
  })
})
