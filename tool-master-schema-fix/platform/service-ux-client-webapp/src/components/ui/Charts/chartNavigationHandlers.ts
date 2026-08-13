import type { NavigateOptions, UseNavigateResult } from '@tanstack/react-router'
import type { DashboardStore } from '@/src/stores/DashboardStore'
import {
  type FeatureFlagReader,
  getClaimFlowDashboardDrilldownLocation
} from '@/src/utils/claimFlowNavigation'
import type { ChartDataPoint } from './interfaces'

/**
 * Calculates the date range for a chart data bucket based on its position and
 * the intervals between buckets, returning startDate and endDate strings in
 * YYYY-MM-DD format
 */
export const calculateBucketDateRange = (
  data: ChartDataPoint[],
  dataIndex: number
): { startDate: string; endDate: string } => {
  const rawStartDate = data[dataIndex].key

  // Extract just the date part (YYYY-MM-DD) from the ISO string
  const startDate = rawStartDate.split('T')[0]

  // Default to same date if we can't calculate an end date
  let endDate = startDate

  if (dataIndex < data.length - 1) {
    // Get the next bucket's start date and subtract 1 day
    const nextBucketDate = data[dataIndex + 1].key
    const nextDate = new Date(nextBucketDate)
    nextDate.setDate(nextDate.getDate() - 1)
    endDate = nextDate.toISOString().split('T')[0]
  } else if (data.length >= 2) {
    // For the last bucket, calculate the span based on previous buckets
    const currentBucketStart = new Date(data[dataIndex].key)
    const previousBucketStart = new Date(data[dataIndex - 1].key)

    // Calculate the number of days between the last two buckets
    const daysDiff = Math.round(
      (currentBucketStart.getTime() - previousBucketStart.getTime()) /
        (1000 * 60 * 60 * 24)
    )

    // Apply the same interval to the last bucket
    const calculatedEndDate = new Date(currentBucketStart)
    calculatedEndDate.setDate(calculatedEndDate.getDate() + daysDiff - 1)
    endDate = calculatedEndDate.toISOString().split('T')[0]
  }

  return { startDate, endDate }
}

/**
 * Creates a handler for navigating to claim-flow from a chart.
 * Supports navigation with denial codes, payers, date ranges, and organization
 * filters; the optional dashboard store provides the default date range and
 * organization filters.
 */
export const createChartClickHandler = (
  navigate: UseNavigateResult<string>,
  dashboardStore?: DashboardStore,
  featureFlagReader?: FeatureFlagReader
) => {
  return (options: {
    denialCode?: string
    payer?: string
    startDate?: string
    endDate?: string
  }) => {
    const { denialCode, payer, startDate, endDate } = options

    // Determine date range: use provided dates or fall back to dashboard store
    let dateFrom: string | undefined
    let dateTo: string | undefined

    if (startDate && endDate) {
      dateFrom = startDate
      dateTo = endDate
    } else if (dashboardStore) {
      const dateRange = dashboardStore.dateRangeForStorage
      dateFrom = dateRange.start
      dateTo = dateRange.end
    }

    const navigationOptions: NavigateOptions =
      getClaimFlowDashboardDrilldownLocation(
        {
          denialCode,
          payer,
          startDate: dateFrom,
          endDate: dateTo
        },
        featureFlagReader
      )

    navigate(navigationOptions)
  }
}
