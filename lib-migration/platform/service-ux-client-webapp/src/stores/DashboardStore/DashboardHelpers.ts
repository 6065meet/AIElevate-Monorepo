import { getLastQuarter, type StandardRangeId } from '@ailevate/design-system'
import type { CalendarDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import type { DateRange } from '@/library-common-resources/validators/utils/dates'
import { dateValueDateToISODateString } from '@/src/libs/helpers/dates'
import {
  DashboardAreaEnum,
  DashboardRouteEnum
} from './DashboardInterfacesAndEnums'

export function routeToString(route: DashboardRouteEnum): string {
  return DashboardRouteEnum[route].toLowerCase()
}
export function areaToString(area: DashboardAreaEnum): string {
  return DashboardAreaEnum[area].toLowerCase()
}

/**
 * Gets the comparison range based on the calendar date range and custom range ID
 * @param calendarDateRange - The calendar date range
 * @param customRangeId - The ID of the custom range
 * @returns The comparison range or undefined
 */
export function getComparisonRange(
  calendarDateRange: RangeValue<CalendarDate>,
  customRangeId: StandardRangeId | null
): DateRange | undefined {
  switch (customRangeId) {
    case 'last-month':
      return {
        //get previous calendar month from currently selected date range
        start: dateValueDateToISODateString(
          calendarDateRange.start.subtract({ months: 1 })
        ),
        end: dateValueDateToISODateString(
          calendarDateRange.start.subtract({ days: 1 })
        )
      }
    case 'last-quarter': {
      // get the quarter BEFORE the last quarter
      const lastQuarter = getLastQuarter(calendarDateRange.start)
      return {
        start: dateValueDateToISODateString(lastQuarter.start),
        end: dateValueDateToISODateString(lastQuarter.end)
      }
    }
  }
  return undefined
}
