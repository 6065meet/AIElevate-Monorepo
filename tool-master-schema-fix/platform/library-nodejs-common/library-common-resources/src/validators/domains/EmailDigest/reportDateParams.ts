import {
  addDays,
  differenceInCalendarDays,
  isValid,
  parseISO,
  subMonths,
  subWeeks,
  subYears
} from 'date-fns'
import { match } from 'ts-pattern'
import type { z } from 'zod'
import { FullDayDateRangeSchema } from '../../utils/dates'
import type {
  EmailDigestReportDateParamsSchema,
  EmailDigestSchedulersSchema
} from './entities'

type SchedulerWindowSource = Pick<
  z.infer<typeof EmailDigestSchedulersSchema>,
  'frequency' | 'custom_interval' | 'custom_unit' | 'start_on'
>

type ReportDateParams = z.infer<typeof EmailDigestReportDateParamsSchema>

/*
 * Parses an ISO date-time and normalizes it to UTC midnight for date-only math.
 */
function toUtcDateOnly(value: string): Date {
  const parsed = parseISO(value)

  if (!isValid(parsed)) {
    throw new Error(`Invalid ISO date-time value: ${value}`)
  }

  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  )
}

/*
 * Computes the fallback report period start anchored by scheduler cadence.
 */
function getFallbackPeriodStartDate(
  scheduler: SchedulerWindowSource,
  nextSendDate: Date
): Date {
  return match<SchedulerWindowSource, Date>(scheduler)
    .with({ frequency: 'custom', custom_unit: 'week' }, value => {
      const interval = value.custom_interval ?? 1
      return subWeeks(nextSendDate, interval)
    })
    .with({ frequency: 'custom', custom_unit: 'month' }, value => {
      const interval = value.custom_interval ?? 1
      return subMonths(nextSendDate, interval)
    })
    .with({ frequency: 'daily' }, () => addDays(nextSendDate, -1))
    .with({ frequency: 'weekly' }, () => subWeeks(nextSendDate, 1))
    .with({ frequency: 'monthly' }, () => subMonths(nextSendDate, 1))
    .with({ frequency: 'quarterly' }, () => subMonths(nextSendDate, 3))
    .with({ frequency: 'yearly' }, () => subYears(nextSendDate, 1))
    .otherwise(() => subWeeks(nextSendDate, 1))
}

/*
 * Provides a default reporting window size in days from scheduler cadence.
 */
function getFallbackWindowDays(
  scheduler: SchedulerWindowSource,
  nextSendDate: Date
): number {
  const fallbackStart = getFallbackPeriodStartDate(scheduler, nextSendDate)
  return differenceInCalendarDays(nextSendDate, fallbackStart)
}

/*
 * Computes the report window size in days from previous send/history or fallback cadence.
 */
function getReportWindowDays(params: {
  scheduler: SchedulerWindowSource
  previousReportDateParams?: ReportDateParams
  previousDateSent?: string
  nextSendDate: Date
}): number {
  if (params.scheduler.frequency === 'daily') {
    return 1
  }

  const fallbackWindowDays = getFallbackWindowDays(
    params.scheduler,
    params.nextSendDate
  )

  if (params.previousDateSent) {
    const daysBetween = differenceInCalendarDays(
      params.nextSendDate,
      toUtcDateOnly(params.previousDateSent)
    )

    // Cap to the configured cadence so a missed send never inflates the window.
    if (daysBetween >= 1) {
      return Math.min(daysBetween, fallbackWindowDays)
    }
  }

  const reportStart = params.previousReportDateParams?.report_start_date
  const reportEnd = params.previousReportDateParams?.report_end_date

  if (reportStart && reportEnd) {
    const daysBetween = differenceInCalendarDays(
      toUtcDateOnly(reportEnd),
      toUtcDateOnly(reportStart)
    )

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

/*
 * Calculates report and comparison date ranges for the next email digest execution.
 */
export function calculateEmailDigestReportDateParams(params: {
  scheduler: SchedulerWindowSource
  previousReportDateParams?: ReportDateParams
  nextSendDate: string
  previousDateSent?: string
}): ReportDateParams {
  const nextSendDate = toUtcDateOnly(params.nextSendDate)
  // Validate start_on format (used by callers and tests for input sanity).
  toUtcDateOnly(params.scheduler.start_on)

  const windowDays = getReportWindowDays({
    scheduler: params.scheduler,
    previousReportDateParams: params.previousReportDateParams,
    previousDateSent: params.previousDateSent,
    nextSendDate
  })

  // Reports should cover the most recently completed period.
  // End at the day before the scheduled send date to avoid partial-day windows.
  const reportEndAt = addDays(nextSendDate, -1)
  const reportStartAt = addDays(reportEndAt, -(windowDays - 1))

  const reportWindowDays =
    differenceInCalendarDays(reportEndAt, reportStartAt) + 1

  const comparisonEndAt = addDays(reportStartAt, -1)
  const comparisonStartAt = addDays(comparisonEndAt, -(reportWindowDays - 1))

  const reportDateRange = FullDayDateRangeSchema.parse({
    start: reportStartAt.toISOString().slice(0, 10),
    end: reportEndAt.toISOString().slice(0, 10)
  })

  const comparisonDateRange = FullDayDateRangeSchema.parse({
    start: comparisonStartAt.toISOString().slice(0, 10),
    end: comparisonEndAt.toISOString().slice(0, 10)
  })

  return {
    report_start_date: reportDateRange.start,
    report_end_date: reportDateRange.end,
    comparison_start_date: comparisonDateRange.start,
    comparison_end_date: comparisonDateRange.end
  }
}
