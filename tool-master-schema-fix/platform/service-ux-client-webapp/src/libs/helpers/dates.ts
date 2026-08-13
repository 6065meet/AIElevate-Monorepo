import { type CalendarDate, parseDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import { DateTime } from 'luxon'
import type { DateValue } from 'react-aria-components'
import {
  BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
  type BasicDateRangePickerLabelFormatterProps,
  type CustomDatePickerRange,
  EMPTY_VALUE_DISPLAY,
  type StandardRangeId
} from '@/service-design-system'
import type { I18nHelpers } from '../i18n/i18nHelpers'

const STANDARD_DATE_FORMAT = 'MM/dd/yyyy'
const STANDARD_DATETIME_FORMAT = 'MM/dd/yyyy, h:mm a'

/**
 * Parses an ISO date string and returns a Date, or null for missing/invalid values.
 */
export function isoStringToDateOrNull(isoDate?: string | null): Date | null {
  if (!isoDate) return null

  const dt = DateTime.fromISO(isoDate)
  if (!dt.isValid) return null

  return dt.toJSDate()
}

/**
 * Formats a Date value and returns null for missing/invalid values.
 */
export function formatDateOrNull(
  date?: Date | null,
  format: string = STANDARD_DATE_FORMAT
): string | null {
  if (!date || Number.isNaN(date.getTime())) return null

  const dt = DateTime.fromJSDate(date)
  if (!dt.isValid) return null

  return dt.toFormat(format)
}

/**
 * Formats an ISO date string and returns null for missing or invalid values.
 *
 * Treats the input as an instant in time and formats it in the browser's local
 * timezone. Use for timestamps like `checkin`, `updatedAt`, `source_modified_at`.
 * For calendar-only fields (contract effective dates, `next_send_date`, etc.),
 * use `formatIsoCalendarDateOrNull` so the displayed day never shifts by
 * timezone.
 */
export function formatIsoDateOrNull(
  isoDate?: string | null,
  format: string = STANDARD_DATE_FORMAT
): string | null {
  const date = isoStringToDateOrNull(isoDate)
  return formatDateOrNull(date, format)
}

/**
 * Formats an ISO date string as a calendar day, ignoring timezone.
 *
 * Parses and formats in UTC so `YYYY-MM-DDT00:00:00Z` renders as the same
 * calendar day regardless of the browser's timezone. Accepts either
 * `YYYY-MM-DD` or full ISO datetime input.
 *
 * Use for date-only fields (contract effective dates, `next_send_date`, other
 * `*_date` DB columns) where the value has no wall-clock/timezone meaning.
 * Timestamp fields should keep using `formatIsoDateOrNull`.
 */
export function formatIsoCalendarDateOrNull(
  isoDate?: string | null,
  format: string = STANDARD_DATE_FORMAT
): string | null {
  if (!isoDate) return null

  const dt = DateTime.fromISO(isoDate, { zone: 'utc' })
  if (!dt.isValid) return null

  return dt.toFormat(format)
}

/**
 * Format a ISO date to various formats.
 *
 * `display` / `displayDateTime` treat the input as an instant (local zone).
 * `displayCalendarDate` treats the input as a calendar day (no zone shift) —
 * prefer it for date-only fields like contract effective dates.
 */
export function dateFormatter(
  isoDate?: string | null,
  fallback: string = EMPTY_VALUE_DISPLAY
) {
  return {
    display(format: string = STANDARD_DATE_FORMAT) {
      return formatIsoDateOrNull(isoDate, format) ?? fallback
    },
    displayDateTime() {
      return this.display(STANDARD_DATETIME_FORMAT)
    },
    displayCalendarDate(format: string = STANDARD_DATE_FORMAT) {
      return formatIsoCalendarDateOrNull(isoDate, format) ?? fallback
    }
  }
}

/**
 * Converts a DateValue object to an ISO date string with no time component (YYYY-MM-DD)
 */
export function dateValueDateToISODateString(date: DateValue): string {
  const { year, month, day } = date
  const yearFourDigits = year.toString().padStart(4, '0')
  const monthTwoDigits = month.toString().padStart(2, '0')
  const dayTwoDigits = day.toString().padStart(2, '0')

  return `${yearFourDigits}-${monthTwoDigits}-${dayTwoDigits}`
}

/**
 * Converts a DateValue object to an ISO datetime string with UTC timezone (YYYY-MM-DDTHH:mm:ss.sssZ)
 * Sets time to 00:00:00.000 UTC for date-only values
 */
export function dateValueToISODateTime(date: DateValue): string {
  return `${dateValueDateToISODateString(date)}T00:00:00.000Z`
}

/**
 * Retrieves the browser's timezone using the Intl API
 */
export function getBrowserTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

/**
 * Converts a DateValue object to a native JavaScript Date object
 */
export function dateValueToNativeDate(
  date: DateValue,
  timezone: string | undefined = undefined
): Date {
  return date.toDate(timezone || getBrowserTimezone())
}

/**
 * Converts a date string (YYYY-MM-DD) to a CalendarDate object
 */
export function dateStringToCalendarDate(dateString: string): CalendarDate {
  if (!dateString) throw new Error('Invalid date string')

  if (dateString.indexOf('T') > -1) {
    dateString = dateString.split('T')[0]
  }

  return parseDate(dateString)
}

/**
 * Converts a date string (YYYY-MM-DD) to a native JavaScript Date object
 */
export function dateStringToNativeDate(dateString: string): Date {
  if (!dateString) throw new Error('Invalid date string')

  if (dateString.indexOf('T') > -1) {
    dateString = dateString.split('T')[0]
  }

  return parseDate(dateString).toDate(getBrowserTimezone())
}

/**
 * Converts a native JavaScript Date object to an ISO date string with no time component (YYYY-MM-DD)
 */
export function nativeDateToISODateString(date: Date) {
  return date.toISOString().split('T')[0] // YYYY-MM-DD
}

type ComparableDateRange = {
  start: DateValue
  end: DateValue
}

/**
 * Parses operator-based ListParams date filter values into an inclusive calendar date range.
 */
export function parseListParamsDateRangeValues(
  values: readonly string[]
): RangeValue<CalendarDate> | null {
  if (values.length === 0) {
    return null
  }

  let startDate: CalendarDate | null = null
  let endDate: CalendarDate | null = null

  for (const value of values) {
    if (!value.includes(':')) {
      continue
    }

    const [operator, rawDate] = value.split(':', 2)

    if (!rawDate) {
      continue
    }

    try {
      const parsedDate = parseDate(rawDate)

      if (operator === 'gte') {
        startDate = parsedDate
        continue
      }

      if (operator === 'lt') {
        endDate = parsedDate.subtract({ days: 1 })
        continue
      }

      if (operator === 'lte') {
        endDate = parsedDate
      }
    } catch {
      return null
    }
  }

  if (!startDate || !endDate) {
    return null
  }

  return {
    start: startDate,
    end: endDate
  }
}

type TimestampRange = {
  startTimestamp: number | null
  endTimestampExclusive: number | null
}

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000

/**
 * Parses operator-based ListParams date filter values into UTC millisecond timestamp bounds.
 *
 * Mirrors the token format used by `parseListParamsDateRangeValues` but returns numeric
 * timestamps instead of `CalendarDate` objects, making it suitable for comparing against
 * `Date.parse`-derived sort values in client-side grids.
 *
 * - `gte:YYYY-MM-DD` → inclusive start timestamp (midnight UTC of that date)
 * - `lt:YYYY-MM-DD`  → exclusive end timestamp (midnight UTC of that date, i.e. before it)
 * - `lte:YYYY-MM-DD` → exclusive end timestamp (midnight UTC of the following day)
 *
 * Returns `{ startTimestamp: null, endTimestampExclusive: null }` when no valid tokens
 * are present, allowing callers to skip filtering when both values are null.
 */
export function parseListParamsDateRangeTimestamps(
  values: readonly string[]
): TimestampRange {
  let startTimestamp: number | null = null
  let endTimestampExclusive: number | null = null

  for (const value of values) {
    if (!value.includes(':')) {
      continue
    }

    const [operator, rawDate] = value.split(':', 2)

    if (!rawDate) {
      continue
    }

    const parsedTimestamp = Date.parse(rawDate)

    if (Number.isNaN(parsedTimestamp)) {
      continue
    }

    if (operator === 'gte') {
      startTimestamp = parsedTimestamp
      continue
    }

    if (operator === 'lt') {
      endTimestampExclusive = parsedTimestamp
      continue
    }

    if (operator === 'lte') {
      // Advance by one full day so the comparison `< endTimestampExclusive` includes
      // all timestamps that fall on the `lte` date itself.
      endTimestampExclusive = parsedTimestamp + DAY_IN_MILLISECONDS
    }
  }

  return { startTimestamp, endTimestampExclusive }
}

/**
 * Compares two date ranges by their ISO calendar date values.
 */
export function areDateValueRangesEqual(
  left: ComparableDateRange | null | undefined,
  right: ComparableDateRange | null | undefined
): boolean {
  if (!left || !right) {
    return left == null && right == null
  }

  return (
    left.start.toString() === right.start.toString() &&
    left.end.toString() === right.end.toString()
  )
}

/**
 * Finds the best matching standard date range id for a concrete date range.
 * Falls back to `custom` when no standard preset matches exactly.
 */
export function getMatchingStandardDateRangeId(
  range: ComparableDateRange | null | undefined,
  fallbackRangeId: StandardRangeId = 'custom'
): StandardRangeId | null {
  if (!range) {
    return null
  }

  for (const standardRange of BASIC_DATE_RANGE_PICKER_STANDARD_RANGES) {
    if (!standardRange.range) {
      continue
    }

    if (areDateValueRangesEqual(standardRange.range, range)) {
      return standardRange.id
    }
  }

  return fallbackRangeId
}

/**
 * Generates display-friendly date range text based on date relationships and i18n keys
 */
export function getNativeDateRangeForDisplay(
  i18nHelpers: I18nHelpers,
  nativeDateRange: { start: Date; end: Date },
  rangeKey = 'custom'
): string {
  let modifiedRangeKey = rangeKey
  const keyExists = i18nHelpers.exists(`common.ranges.${modifiedRangeKey}`)

  if (!keyExists) {
    modifiedRangeKey = 'custom' // Fallback to 'custom' if the specific range key does not exist
  }

  const isSameYear =
    nativeDateRange.start.getFullYear() === nativeDateRange.end.getFullYear()

  const isSameMonth =
    isSameYear &&
    nativeDateRange.start.getMonth() === nativeDateRange.end.getMonth()

  const isSameDay =
    isSameMonth &&
    nativeDateRange.start.getDate() === nativeDateRange.end.getDate()

  if (
    isSameDay &&
    i18nHelpers.exists(`common.ranges.${modifiedRangeKey}_sameday`)
  ) {
    modifiedRangeKey += '_sameday'
  } else if (
    isSameMonth &&
    i18nHelpers.exists(`common.ranges.${modifiedRangeKey}_samemonth`)
  ) {
    modifiedRangeKey += '_samemonth'
  } else if (
    isSameYear &&
    i18nHelpers.exists(`common.ranges.${modifiedRangeKey}_sameyear`)
  ) {
    modifiedRangeKey += '_sameyear'
  }

  return i18nHelpers.tUnsafe(
    `common.ranges.${modifiedRangeKey}`,
    nativeDateRange
  )
}

/**
 * Gets the appropriate label or trigger label for a date range picker option
 */
export function getLabelOrTriggerLabel(
  i18nHelpers: I18nHelpers,
  props: BasicDateRangePickerLabelFormatterProps,
  range: CustomDatePickerRange<StandardRangeId>,
  which: 'label' | 'triggerLabel'
): string {
  // props.range is the currently selected range, whereas range.range is the range defined for this specific standard range
  const whichRange = range.range || props.range

  if (!whichRange) {
    const noRangeKey =
      `common.daterangepicker.ranges.${range.id}_no_range.${which}` as const

    if (i18nHelpers.exists(noRangeKey)) {
      return i18nHelpers.tUnsafe(noRangeKey)
    }

    if (which === 'triggerLabel') {
      if (props.customRangeLabel) return props.customRangeLabel
      // Try fallback to the label
      const noRangeLabelKey = `common.daterangepicker.ranges.${range.id}_no_range.label`

      if (i18nHelpers.exists(noRangeLabelKey)) {
        return i18nHelpers.tUnsafe(noRangeLabelKey)
      }
    }

    // Assertion required: the design system types label/triggerLabel as
    // ReactNode | formatter function, but this app only configures plain string
    // labels, and range.id (a string literal union) guarantees a string fallback.
    return ((which === 'triggerLabel'
      ? props.customRangeLabel || range.triggerLabel
      : range.label) ||
      range.id ||
      props.customRangeLabel) as string
  }

  // Convert to native date range
  const nativeDateRange = {
    start: dateValueToNativeDate(whichRange.start),
    end: dateValueToNativeDate(whichRange.end)
  }

  let rangeDisplay = ''

  switch (range.id) {
    default:
      rangeDisplay = getNativeDateRangeForDisplay(
        i18nHelpers,
        nativeDateRange,
        `${range.id}--range`
      )
  }

  // Default the which to label if this is a triggerLabel and the triggerLabel key does not exist
  const finalWhich =
    which === 'triggerLabel'
      ? i18nHelpers.exists(`common.daterangepicker.ranges.${range.id}.${which}`)
        ? which
        : 'label'
      : which

  return i18nHelpers.tUnsafe(
    `common.daterangepicker.ranges.${range.id}.${finalWhich}`,
    {
      range: rangeDisplay
    }
  )
}

/**
 * Translates or adjusts date range labels (both trigger label and option labels) for the BasicDateRangePicker component
 * It also filters out ranges we do not want to show in the picker.
 */
function translateDateRangeLabels(
  ranges: CustomDatePickerRange<StandardRangeId>[],
  i18nHelpers: I18nHelpers
) {
  return ranges
    .map(range => {
      switch (range.id) {
        case 'custom':
        case 'last-7-days':
        case 'last-month':
        case 'this-month':
        case 'last-quarter':
        case 'this-quarter':
          return {
            ...range,
            triggerLabel: (props: BasicDateRangePickerLabelFormatterProps) => {
              return getLabelOrTriggerLabel(
                i18nHelpers,
                props,
                range,
                'triggerLabel'
              )
            },
            label: (props: BasicDateRangePickerLabelFormatterProps) => {
              return getLabelOrTriggerLabel(i18nHelpers, props, range, 'label')
            }
          }
        //exhaustive check
        default: {
          const neverReached: never = range.id
          console.warn(
            `Warning: Unhandled range ID '${neverReached}' in translateDateRangeLabels`
          )
          return null
        }
      }
    })
    .filter(range => range !== null)
}

/**
 * Gets translated date ranges for use in date range picker components
 */
export function getTranslatedRanges(i18nHelpers: I18nHelpers) {
  return translateDateRangeLabels(
    BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    i18nHelpers
  )
}
