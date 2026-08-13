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
export const ISODateTimeStringSchema = z.string().refine(
  val => {
    const date = new Date(val)
    return !Number.isNaN(date.getTime())
  },
  {
    message: 'Invalid date format, expected ISO 8601 string'
  }
)

/**
 * Zod schema to validate an ISO 8601 date string (YYYY-MM-DD format).
 */
export const ISODateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format, expected YYYY-MM-DD')
  .refine(
    val => {
      const date = new Date(`${val}T00:00:00Z`)
      return (
        !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === val
      )
    },
    {
      message:
        'Invalid date, must be a valid calendar date in YYYY-MM-DD format'
    }
  )

/**
 * Zod schema that accepts dates in multiple formats and normalizes them:
 * - YYYY-MM-DD → YYYY-MM-DDTHH:MM:SSZ (with time set to midnight UTC if missing)
 * - YYYY-MM-DDTHH:MM:SS → YYYY-MM-DDTHH:MM:SSZ (adds Z if missing)
 * - ISO 8601 with timezone → keeps as is
 *
 * @example
 * FlexibleDateSchema.parse('2024-01-15') // → '2024-01-15T00:00:00Z'
 * FlexibleDateSchema.parse('2024-01-15T10:30:00') // → '2024-01-15T10:30:00Z'
 * FlexibleDateSchema.parse('2024-01-15T10:30:00.123456') // → '2024-01-15T10:30:00.123456Z'
 * FlexibleDateSchema.parse('2024-01-15T10:30:00Z') // → '2024-01-15T10:30:00Z'
 * FlexibleDateSchema.parse('2024-01-15T10:30:00-05:00') // → '2024-01-15T10:30:00-05:00'
 */
export const FlexibleDateSchema = z.preprocess(
  val => {
    if (typeof val === 'string') {
      // YYYY-MM-DD → YYYY-MM-DDT00:00:00Z
      if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
        return dateUtils.toStartOfDayUTC(val)
      }
      // YYYY-MM-DDTHH:MM:SS or YYYY-MM-DDTHH:MM:SS.ffffff (no timezone) → append Z
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(val)) {
        return `${val}Z`
      }
    }
    return val
  },
  z.string().datetime({ offset: true })
)
