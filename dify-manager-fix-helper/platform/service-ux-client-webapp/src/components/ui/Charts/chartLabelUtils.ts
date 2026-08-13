import { DateTime } from 'luxon'
import type { z } from 'zod'
import type { ChartDataDeniedClaimsSchema } from '@/library-common-resources/validators/domains/Dashboard/entities'

type BucketType = z.infer<
  typeof ChartDataDeniedClaimsSchema
>['dateRangeBucketType']

export interface ChartBucketData {
  bucketLabel: string
  bucketLabelStartDate: string
  bucketLabelEndDate: string
}

/**
 * Generates date range labels for chart buckets based on bucket type
 * Uses the provided start and end dates from the API response
 * All dates are treated as UTC to avoid timezone conversion issues
 *
 * @param buckets - Array of bucket data with start and end dates
 * @param bucketType - Type of bucket grouping (FULL_MONTH, QUARTER, etc.)
 * @returns Array of formatted date range labels
 */
export const determineChartLabels = (
  buckets: ChartBucketData[],
  bucketType: BucketType
): { labels: string[] } => {
  if (!buckets || buckets.length === 0) {
    return { labels: [] }
  }

  const labels = buckets.map(bucket => {
    const startDate = DateTime.fromISO(bucket.bucketLabelStartDate, {
      zone: 'utc'
    })
    const endDate = DateTime.fromISO(bucket.bucketLabelEndDate, { zone: 'utc' })

    if (!startDate.isValid || !endDate.isValid) {
      return bucket.bucketLabel
    }

    // Calculate the number of days in the bucket (inclusive of both start and end)
    const daysDiff = Math.round(endDate.diff(startDate, 'days').days) + 1

    // Determine what the bucket actually represents based on its size
    // Check if bucket is a full calendar month (starts on 1st, ends on last day of same month)
    const isFullMonth =
      startDate.day === 1 &&
      endDate.day === endDate.daysInMonth &&
      startDate.month === endDate.month &&
      startDate.year === endDate.year

    // Check if bucket is a full quarter (Q1: Jan-Mar, Q2: Apr-Jun, Q3: Jul-Sep, Q4: Oct-Dec)
    const quarterStartMonths = [1, 4, 7, 10]
    const isFullQuarter =
      quarterStartMonths.includes(startDate.month) &&
      startDate.day === 1 &&
      startDate.month === endDate.month - 2 && // End month is 2 months after start
      endDate.day === endDate.daysInMonth &&
      startDate.year === endDate.year

    // Check if bucket is a full year (starts Jan 1, ends Dec 31 of same year)
    const isFullYear =
      startDate.day === 1 &&
      startDate.month === 1 &&
      endDate.day === 31 &&
      endDate.month === 12 &&
      startDate.year === endDate.year

    // Format based on bucket type and actual size
    switch (bucketType) {
      case 'FULL_MONTH':
        // If bucket is actually a sub-month range (weekly), show the date range
        if (!isFullMonth) {
          const startFormatted = startDate.toFormat('M/d/yy')
          const endFormatted = endDate.toFormat('M/d/yy')
          return startFormatted === endFormatted
            ? startFormatted
            : `${startFormatted} - ${endFormatted}`
        }
        // Otherwise show "MMM yyyy" format (e.g., "Jan 2025")
        return startDate.toFormat('MMM yyyy')

      case 'QUARTER': {
        // If bucket is actually a full month, show month format
        if (isFullMonth) {
          return startDate.toFormat('MMM yyyy')
        }
        // If bucket is actually a full quarter, show quarter format
        if (isFullQuarter) {
          const quarter = Math.ceil(startDate.month / 3)
          return `Q${quarter} ${startDate.year}`
        }
        // Otherwise show date range
        const startFormatted = startDate.toFormat('M/d/yy')
        const endFormatted = endDate.toFormat('M/d/yy')
        return startFormatted === endFormatted
          ? startFormatted
          : `${startFormatted} - ${endFormatted}`
      }

      case 'FULL_YEAR':
        // If bucket is a full year, show year
        if (isFullYear) {
          return startDate.toFormat('yyyy')
        }
        // If bucket is a full quarter, show quarter
        if (isFullQuarter) {
          const quarter = Math.ceil(startDate.month / 3)
          return `Q${quarter} ${startDate.year}`
        }
        // If bucket is a full month, show month
        if (isFullMonth) {
          return startDate.toFormat('MMM yyyy')
        }
        // Otherwise show date range
        {
          const startFormatted = startDate.toFormat('M/d/yy')
          const endFormatted = endDate.toFormat('M/d/yy')
          return startFormatted === endFormatted
            ? startFormatted
            : `${startFormatted} - ${endFormatted}`
        }

      case 'DAILY':
        // Show short date (e.g., "1/15/25")
        return startDate.toFormat('M/d/yy')

      case 'FIVE_BUCKETS':
      case 'SIX_BUCKETS': {
        // For arbitrary buckets, show what makes sense based on size
        if (isFullYear) {
          return startDate.toFormat('yyyy')
        }
        if (isFullQuarter) {
          const quarter = Math.ceil(startDate.month / 3)
          return `Q${quarter} ${startDate.year}`
        }
        if (isFullMonth) {
          return startDate.toFormat('MMM yyyy')
        }
        // Show date range "M/d/yy - M/d/yy"
        const startFormatted = startDate.toFormat('M/d/yy')
        const endFormatted = endDate.toFormat('M/d/yy')

        // If start and end are the same day, just show one date
        if (startFormatted === endFormatted) {
          return startFormatted
        }

        return `${startFormatted} - ${endFormatted}`
      }

      default: {
        // Fallback: show date range
        const startFormatted = startDate.toFormat('M/d/yy')
        const endFormatted = endDate.toFormat('M/d/yy')
        return startFormatted === endFormatted
          ? startFormatted
          : `${startFormatted} - ${endFormatted}`
      }
    }
  })

  return { labels }
}
