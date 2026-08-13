import { type CalendarDate, parseDate } from '@internationalized/date'
import type { Key, RangeValue } from '@react-types/shared'
import type React from 'react'
import type { DateValue } from 'react-aria-components'
import {
  getLastQuarter,
  getQuarter,
  getSafeLocale
} from '@/service-design-system/lib/dates'

/**
 * The standard range presets for BasicDateRangePicker, split out of the
 * component module so that consumers that only need the presets (e.g. stores
 * translating a range id to concrete dates) do not pull the whole date-picker
 * + react-aria calendar stack into their bundle.
 */
const TODAY_DATE = new Date(
  Date.now() - new Date().getTimezoneOffset() * 60 * 1000
)
const TODAY = parseDate(TODAY_DATE.toISOString().split('T')[0])
const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone

const defaultDateFormatter = (date: DateValue | null, locale?: string) => {
  if (!date) return ''
  const theDateFormat = 'MMM dd, yyyy'
  const finalLocale = getSafeLocale(locale)

  return date.toDate(TIMEZONE).toLocaleDateString(finalLocale, {
    month: theDateFormat.includes('MMM') ? 'short' : 'long',
    day: 'numeric',
    year: 'numeric'
  })
}
export interface BasicDateRangePickerLabelFormatterProps {
  range: RangeValue<DateValue> | null
  isSelected: boolean
  locale?: string
  dateFormatter?: (date: DateValue | null, locale?: string) => string
  dateRangeFormat?: string
  groupByYear?: boolean
  customRangeLabel?: string
}
const DATE_RANGE_DEFAULT_FORMAT = '{start} - {end}'
const DATE_FORMAT_DEFAULT_GROUP_DATES_BY_YEAR = false //NOTE: grouping date format is disabled by default for now because it may not work for all locales
export const defaultGetCustomRangeLabel = ({
  range,
  isSelected,
  locale,
  dateFormatter,
  dateRangeFormat,
  groupByYear,
  customRangeLabel
}: BasicDateRangePickerLabelFormatterProps) => {
  //console.log('defaultGetCustomRangeLabel', range, isSelected, locale, dateFormatter)
  if (!range || !isSelected) return customRangeLabel || 'Custom Range'
  const safeLocale = getSafeLocale(locale)
  if (groupByYear === true || DATE_FORMAT_DEFAULT_GROUP_DATES_BY_YEAR) {
    // if it's the same year, group the dates
    const startYear = range.start.year
    const endYear = range.end.year
    if (startYear === endYear) {
      // use a locale-safe date range format
      const startDate = range.start
        .toDate(TIMEZONE)
        .toLocaleDateString(safeLocale, {
          month: 'short',
          day: 'numeric'
        })
      const endDate = range.end
        .toDate(TIMEZONE)
        .toLocaleDateString(safeLocale, {
          month: 'short',
          day: 'numeric'
        })
      return `${startDate} - ${endDate}, ${startYear}`
    }
  }
  let result = dateRangeFormat || DATE_RANGE_DEFAULT_FORMAT
  const formatDate = dateFormatter || defaultDateFormatter
  const tokens = {
    start: formatDate(range.start, locale),
    end: formatDate(range.end, locale)
  }
  // Replace the tokens in the label with the formatted dates
  for (const [key, value] of Object.entries(tokens)) {
    result = result.replace(`{${key}}`, value)
  }
  return result
}

export const getMonthLabelFn = (monthDate: CalendarDate) => {
  return (props: BasicDateRangePickerLabelFormatterProps) => {
    const { locale } = props
    return monthDate
      .toDate(TIMEZONE)
      .toLocaleDateString(getSafeLocale(locale), {
        month: 'long',
        year: 'numeric'
      })
  }
}

export const getQuarterLabel = (quarterDate: CalendarDate) => {
  const quarter = Math.floor((quarterDate.month - 1) / 3) + 1
  const year = quarterDate.year
  return `Q${quarter} ${year}`
}

export const getLastQuarterLabelFn = (currentDate: CalendarDate) => {
  return () => {
    const lastQuarter = getLastQuarter(currentDate).start
    return getQuarterLabel(lastQuarter)
  }
}
export const getQuarterLabelFn = (currentDate: CalendarDate) => {
  return () => {
    const currentQuarter = getQuarter(currentDate).start
    return getQuarterLabel(currentQuarter)
  }
}
const thisMonthRange = {
  start: TODAY.add({ days: -TODAY.day + 1 }),
  end: TODAY.add({ days: -TODAY.day + 1 })
    .add({ months: 1 })
    .add({ days: -1 })
}

const lastMonthRange = {
  start: TODAY.add({ months: -1 }).set({ day: 1 }),
  end: TODAY.set({ day: 1 }).subtract({ days: 1 })
}

export type StandardRangeId =
  | 'last-7-days'
  | 'this-month'
  | 'last-month'
  | 'this-quarter'
  | 'last-quarter'
  | 'custom'

// Record ensures every StandardRangeId has a corresponding entry
const BASIC_DATE_RANGE_PICKER_STANDARD_RANGES_RECORD: Record<
  StandardRangeId,
  Omit<CustomDatePickerRange<StandardRangeId>, 'id'>
> = {
  'last-7-days': {
    label: 'Last 7 Days',
    range: {
      start: TODAY.add({ days: -6 }),
      end: TODAY
    }
  },
  'this-month': {
    label: getMonthLabelFn(thisMonthRange.start),
    range: thisMonthRange
  },
  'last-month': {
    label: getMonthLabelFn(lastMonthRange.start),
    range: lastMonthRange
  },
  'this-quarter': {
    label: getQuarterLabelFn(TODAY),
    range: getQuarter(TODAY)
  },
  'last-quarter': {
    label: getLastQuarterLabelFn(TODAY),
    range: getLastQuarter(TODAY)
  },
  custom: {
    label: 'Custom Range',
    triggerLabel: defaultGetCustomRangeLabel
  }
} as const

// Convert to array format for backward compatibility
export const BASIC_DATE_RANGE_PICKER_STANDARD_RANGES: CustomDatePickerRange<StandardRangeId>[] =
  Object.entries(BASIC_DATE_RANGE_PICKER_STANDARD_RANGES_RECORD).map(
    ([id, range]) => ({
      id: id as StandardRangeId,
      ...range
    })
  )

export interface CustomDatePickerRange<TRangeId extends Key> {
  id: TRangeId
  label?:
    | React.ReactNode
    | ((props: BasicDateRangePickerLabelFormatterProps) => React.ReactNode)
  triggerLabel?:
    | React.ReactNode
    | ((props: BasicDateRangePickerLabelFormatterProps) => React.ReactNode)
  range?: {
    start: CalendarDate
    end: CalendarDate
  }
}
