import z from 'zod'
import { dateUtils } from '../../utils/dates'

/**
 * Zod schema to validate a date range with `start` and `end` in 'YYYY-MM-DD' format.
 */
export const DateRangeSchema = z
  .object({
    start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (YYYY-MM-DD)'),
    end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (YYYY-MM-DD)')
  })
  .superRefine(({ start, end }, ctx) => {
    // Validate real calendar dates
    const validYmd = (s: string) => {
      const dt = new Date(`${s}T00:00:00Z`)
      return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === s
    }

    if (!validYmd(start)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid start date (YYYY-MM-DD)'
      })
    }

    if (!validYmd(end)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid end date (YYYY-MM-DD)'
      })
    }

    // Ordering
    const s = Date.parse(`${start}T00:00:00Z`)
    const e = Date.parse(`${end}T00:00:00Z`)

    if (Number.isFinite(s) && Number.isFinite(e) && s > e) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: '`start` must be <= `end`'
      })
    }
  })
export type DateRange = z.infer<typeof DateRangeSchema>

/**
 * Zod schema that transforms a DateRange to cover the full days in UTC.
 */
export const FullDayDateRangeSchema = DateRangeSchema.transform(
  ({ start, end }) => {
    const startDay = dateUtils.toStartOfDayUTC(start)
    const endDay = dateUtils.toEndOfDayUTC(end)

    return {
      start: startDay,
      end: endDay
    }
  }
)

/**
 * Zod schema to validate an ISO 8601 date-time string.
 */
export const ISODateTimeString = z.string().refine(
  val => {
    const date = new Date(val)
    return !Number.isNaN(date.getTime())
  },
  {
    message: 'Invalid date format, expected ISO 8601 string'
  }
)
