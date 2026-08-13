import type { CalendarDate } from '@internationalized/date'
import { parseDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import { describe, expect, it } from 'vitest'
import {
  areaToString,
  getComparisonRange,
  routeToString
} from '../DashboardHelpers'
import {
  DashboardAreaEnum,
  DashboardRouteEnum
} from '../DashboardInterfacesAndEnums'

describe('DashboardHelpers', () => {
  describe('routeToString', () => {
    it('should convert HOME route to lowercase string', () => {
      const result = routeToString(DashboardRouteEnum.HOME)
      expect(result).toBe('home')
    })
  })

  describe('areaToString', () => {
    it('should convert WELCOME area to lowercase string', () => {
      const result = areaToString(DashboardAreaEnum.WELCOME)
      expect(result).toBe('welcome')
    })

    it('should convert OVERVIEW area to lowercase string', () => {
      const result = areaToString(DashboardAreaEnum.OVERVIEW)
      expect(result).toBe('overview')
    })

    it('should convert PERFORMANCE area to lowercase string', () => {
      const result = areaToString(DashboardAreaEnum.PERFORMANCE)
      expect(result).toBe('performance')
    })
  })

  describe('getComparisonRange', () => {
    const createMockCalendarDateRange = (
      startDate: string,
      endDate: string
    ): RangeValue<CalendarDate> => {
      const start = parseDate(startDate)
      const end = parseDate(endDate)
      return { start, end }
    }

    describe('last-month range', () => {
      it('should return correct comparison range for last-month', () => {
        const calendarDateRange = createMockCalendarDateRange(
          '2023-03-01',
          '2023-03-31'
        )

        const result = getComparisonRange(calendarDateRange, 'last-month')

        expect(result).toEqual({
          start: '2023-02-01', // 1 month before start
          end: '2023-02-28' // 1 day before start
        })
      })

      it('should handle year boundaries correctly for last-month', () => {
        const calendarDateRange = createMockCalendarDateRange(
          '2023-01-15',
          '2023-01-31'
        )

        const result = getComparisonRange(calendarDateRange, 'last-month')

        expect(result).toEqual({
          start: '2022-12-15', // 1 month before start (crosses year boundary)
          end: '2023-01-14' // 1 day before start
        })
      })

      it('should handle February correctly for last-month', () => {
        const calendarDateRange = createMockCalendarDateRange(
          '2023-03-01',
          '2023-03-31'
        )

        const result = getComparisonRange(calendarDateRange, 'last-month')

        expect(result).toEqual({
          start: '2023-02-01', // February has 28 days in 2023
          end: '2023-02-28'
        })
      })
    })

    describe('last-quarter range', () => {
      it('should return correct comparison range for last-quarter', () => {
        const calendarDateRange = createMockCalendarDateRange(
          '2023-07-01',
          '2023-09-30'
        )

        const result = getComparisonRange(calendarDateRange, 'last-quarter')

        expect(result).toEqual({
          start: '2023-04-01',
          end: '2023-06-30'
        })
      })

      it('should handle cross-year quarter comparison', () => {
        const calendarDateRange = createMockCalendarDateRange(
          '2023-01-01',
          '2023-03-31'
        )

        const result = getComparisonRange(calendarDateRange, 'last-quarter')

        expect(result).toEqual({
          start: '2022-10-01',
          end: '2022-12-31'
        })
      })
    })

    describe('null custom range', () => {
      it('should return undefined for null customRangeId', () => {
        const calendarDateRange = createMockCalendarDateRange(
          '2023-01-01',
          '2023-01-31'
        )

        const result = getComparisonRange(calendarDateRange, null)

        expect(result).toBeUndefined()
      })
    })

    describe('edge cases', () => {
      it('should handle month boundaries correctly for last-month', () => {
        // Test transitioning from a 31-day month to a 30-day month
        const calendarDateRange = createMockCalendarDateRange(
          '2023-05-31',
          '2023-05-31'
        )

        const result = getComparisonRange(calendarDateRange, 'last-month')

        expect(result).toEqual({
          start: '2023-04-30', // April has 30 days, so April 31 becomes April 30
          end: '2023-05-30' // 1 day before May 31
        })
      })
    })

    describe('return type validation', () => {
      it('should return KPIDateRange with correct structure for last-month', () => {
        const calendarDateRange = createMockCalendarDateRange(
          '2023-01-01',
          '2023-01-31'
        )

        const result = getComparisonRange(calendarDateRange, 'last-month')

        expect(result).toHaveProperty('start')
        expect(result).toHaveProperty('end')
        expect(typeof result?.start).toBe('string')
        expect(typeof result?.end).toBe('string')
        expect(result?.start).toMatch(/^\d{4}-\d{2}-\d{2}$/)
        expect(result?.end).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      })

      it('should return KPIDateRange with correct structure for last-quarter', () => {
        const calendarDateRange = createMockCalendarDateRange(
          '2023-01-01',
          '2023-03-31'
        )
        const result = getComparisonRange(calendarDateRange, 'last-quarter')

        expect(result).toHaveProperty('start')
        expect(result).toHaveProperty('end')
        expect(typeof result?.start).toBe('string')
        expect(typeof result?.end).toBe('string')
        expect(result?.start).toMatch(/^\d{4}-\d{2}-\d{2}$/)
        expect(result?.end).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      })
    })
  })
})
