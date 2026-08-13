import { type CalendarDate, parseDate } from '@internationalized/date'
import { DateTime } from 'luxon'
import type { DateValue } from 'react-aria-components'
import {
  BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
  type BasicDateRangePickerLabelFormatterProps,
  type CustomDatePickerRange,
  type StandardRangeId
} from '@/service-design-system'
import { EMPTY_VALUE_DISPLAY } from '@/src/components/ui/DisplayValue'
import type { I18nHelpers } from '../i18n/i18nHelpers'

const STANDARD_DATE_FORMAT = 'MM/dd/yyyy'
const STANDARD_DATETIME_FORMAT = 'MM/dd/yyyy, h:mma'

/**
 * Format a ISO date to various formats.
 */
export function dateFormatter(
  isoDate?: string,
  fallback: string = EMPTY_VALUE_DISPLAY
) {
  return {
    display(format: string = STANDARD_DATE_FORMAT) {
      if (!isoDate) return fallback

      const dt = DateTime.fromISO(isoDate)
      if (!dt.isValid) return fallback

      return dt.toFormat(format)
    },
    displayDateTime() {
      return this.display(STANDARD_DATETIME_FORMAT)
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
  ) as string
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
