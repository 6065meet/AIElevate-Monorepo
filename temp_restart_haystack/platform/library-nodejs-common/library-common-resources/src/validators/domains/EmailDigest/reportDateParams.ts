import type { z } from 'zod'
import { FullDayDateRangeSchema } from '../../utils/dates'
import type {
  EmailDigestReportDateParamsSchema,
  EmailDigestSchedulersSchema
} from './entities'

type SchedulerWindowSource = Pick<
  z.infer<typeof EmailDigestSchedulersSchema>,
  'frequency' | 'custom_interval' | 'custom_unit'
>

type ReportDateParams = z.infer<typeof EmailDigestReportDateParamsSchema>

/**
 * Shifts an ISO date-time string by a UTC day offset.
 */
function shiftUtcDays(value: string, days: number): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid ISO date-time value: ${value}`)
  }

  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString()
}

/**
 * Parses an ISO date-time and normalizes it to UTC midnight for date-only math.
 */
function getUtcDateOnly(value: string): Date {
  const dateOnly = value.slice(0, 10)
  const parsed = new Date(`${dateOnly}T00:00:00.000Z`)

  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid ISO date-time value: ${value}`)
  }

  return parsed
}

/**
 * Returns whole-day difference between two date-time values using UTC dates.
 */
function getDaysBetweenUtcDates(start: string, end: string): number {
  const startDate = getUtcDateOnly(start)
  const endDate = getUtcDateOnly(end)
  const msPerDay = 24 * 60 * 60 * 1000

  return Math.round((endDate.getTime() - startDate.getTime()) / msPerDay)
}

/**
 * Provides a default reporting window size in days from scheduler frequency settings.
 */
function getFallbackWindowDays(scheduler: SchedulerWindowSource): number {
  if (scheduler.frequency === 'custom') {
    const interval = scheduler.custom_interval ?? 1
    if (scheduler.custom_unit === 'week') {
      return interval * 7
    }

    if (scheduler.custom_unit === 'month') {
      return interval * 30
    }
  }

  switch (scheduler.frequency) {
    case 'daily':
      return 1
    case 'weekly':
      return 7
    case 'monthly':
      return 30
    case 'quarterly':
      return 91
    case 'yearly':
      return 365
    default:
      return 7
  }
}

/**
 * Computes the report window size in days from historical report dates or scheduler defaults.
 */
function getReportWindowDays(params: {
  scheduler: SchedulerWindowSource
  previousReportDateParams?: ReportDateParams
  previousDateSent?: string
  nextSendDate: string
}): number {
  if (params.scheduler.frequency === 'daily') {
    return 1
  }

  if (params.previousDateSent) {
    const daysBetween = getDaysBetweenUtcDates(
      params.previousDateSent,
      params.nextSendDate
    )

    if (daysBetween >= 1) {
      return daysBetween
    }
  }

  const fallbackWindowDays = getFallbackWindowDays(params.scheduler)

  const reportStart = params.previousReportDateParams?.report_start_date
  const reportEnd = params.previousReportDateParams?.report_end_date

  if (reportStart && reportEnd) {
    const daysBetween = getDaysBetweenUtcDates(reportStart, reportEnd)

    // Inclusive date windows: 0-day difference means 1-day window.
    if (daysBetween >= 0) {
      const previousWindowDays = daysBetween + 1

      // Preserve continuity only when the stored window matches the scheduler cadence.
      if (previousWindowDays === fallbackWindowDays) {
        return previousWindowDays
      }
    }
  }

  return fallbackWindowDays
}

/**
 * Calculates report and comparison date ranges for the next email digest execution.
 */
export function calculateEmailDigestReportDateParams(params: {
  scheduler: SchedulerWindowSource
  previousReportDateParams?: ReportDateParams
  nextSendDate: string
  previousDateSent?: string
}): ReportDateParams {
  const windowDays = getReportWindowDays({
    scheduler: params.scheduler,
    previousReportDateParams: params.previousReportDateParams,
    previousDateSent: params.previousDateSent,
    nextSendDate: params.nextSendDate
  })

  // Reports should cover the most recently completed period.
  // End at the day before the scheduled send date to avoid partial-day windows.
  const reportEndAt = shiftUtcDays(params.nextSendDate, -1)
  const reportStartAt = shiftUtcDays(reportEndAt, -(windowDays - 1))
  const comparisonEndAt = shiftUtcDays(reportStartAt, -1)
  const comparisonStartAt = shiftUtcDays(comparisonEndAt, -(windowDays - 1))

  const reportDateRange = FullDayDateRangeSchema.parse({
    start: reportStartAt.slice(0, 10),
    end: reportEndAt.slice(0, 10)
  })

  const comparisonDateRange = FullDayDateRangeSchema.parse({
    start: comparisonStartAt.slice(0, 10),
    end: comparisonEndAt.slice(0, 10)
  })

  return {
    report_start_date: reportDateRange.start,
    report_end_date: reportDateRange.end,
    comparison_start_date: comparisonDateRange.start,
    comparison_end_date: comparisonDateRange.end
  }
}
