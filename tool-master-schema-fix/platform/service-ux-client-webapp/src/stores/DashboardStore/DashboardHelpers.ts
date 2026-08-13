import type { CalendarDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import type { DateRange } from '@/library-common-resources/validators/utils/dates'
import { getLastQuarter, type StandardRangeId } from '@/service-design-system'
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
 * Type guard narrowing a KPIChartData union to the grouped (by-series) shape.
 * Both union members expose a `data` array, so members are distinguished by
 * their element shape: grouped series have a `label`, flat datasets do not.
 * An empty array is treated as grouped; callers map it to an empty result.
 */
export function isChartDataGroupBy(
  chartData: DashboardDomain.KPIChartData
): chartData is DashboardDomain.ChartDataGroupBy {
  return chartData.data.every(item => 'label' in item)
}

/**
 * Type guard narrowing a KPIChartData `data` array to the flat DataSet shape
 * (elements carry `key`/`value` rather than a labeled series).
 */
export function isDataSetArray(
  data: DashboardDomain.DataSet[] | DashboardDomain.LabeledSeries[]
): data is DashboardDomain.DataSet[] {
  const [firstItem] = data

  return firstItem !== undefined && 'key' in firstItem && 'value' in firstItem
}

/**
 * Gets the comparison range based on the calendar date range and custom range ID
 * Returns the comparison range, or undefined when the range has no comparison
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
