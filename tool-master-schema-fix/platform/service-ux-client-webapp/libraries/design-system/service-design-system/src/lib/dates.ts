import { type DateValue, parseDate } from '@internationalized/date'

const QUARTER_START_MONTHS = [1, 4, 7, 10] as const // Jan, Apr, Jul, Oct

/**
 * Normalize browser/OS locale variants (for example: `en-US@posix`, `en_US`)
 * so Intl date formatting does not throw on invalid BCP-47 tags in CI/runtime.
 */
const normalizeLocaleTag = (locale?: string) => {
  if (!locale) return undefined

  const trimmedLocale = locale.trim().slice(0, 128)
  if (!trimmedLocale) return undefined

  const atIndex = trimmedLocale.indexOf('@')
  const localeWithoutVariant =
    atIndex === -1 ? trimmedLocale : trimmedLocale.slice(0, atIndex)
  const normalizedLocale = localeWithoutVariant.split('_').join('-')

  return normalizedLocale || undefined
}

export const getSafeLocale = (locale?: string) => {
  const browserLocale =
    typeof navigator !== 'undefined' ? navigator.language : undefined
  const normalizedLocale = normalizeLocaleTag(
    locale || browserLocale || 'en-US'
  )
  if (!normalizedLocale) return 'en-US'

  try {
    const [supportedLocale] = Intl.DateTimeFormat.supportedLocalesOf([
      normalizedLocale
    ])
    return supportedLocale || 'en-US'
  } catch {
    return 'en-US'
  }
}

export const getQuarter = (date: DateValue) => {
  const month = date.month
  const year = date.year
  const currentQuarterStartMonth =
    QUARTER_START_MONTHS.find(
      quarterStartMonth =>
        quarterStartMonth <= month && quarterStartMonth + 3 > month
    ) || QUARTER_START_MONTHS[QUARTER_START_MONTHS.length - 1]
  const currentQuarterStartMonthTwoDigitString = String(
    currentQuarterStartMonth
  ).padStart(2, '0')
  const start = parseDate(
    `${year}-${currentQuarterStartMonthTwoDigitString}-01`
  )
  const end = start.add({ months: 3 }).subtract({ days: 1 })
  const currentQuarter = { start, end }
  return currentQuarter
}
export const getLastQuarter = (date: DateValue) => {
  const currentQuarter = getQuarter(date)
  const currentQuarterIsFirstQuarter =
    currentQuarter.start.month === QUARTER_START_MONTHS[0]
  const lastQuarterStartMonth = currentQuarterIsFirstQuarter
    ? QUARTER_START_MONTHS[QUARTER_START_MONTHS.length - 1]
    : currentQuarter.start.month - 3
  const lastQuarterYear = currentQuarterIsFirstQuarter
    ? currentQuarter.start.year - 1
    : currentQuarter.start.year
  const lastQuarterStartMonthTwoDigitString = String(
    lastQuarterStartMonth
  ).padStart(2, '0')
  const lastQuarterStart = parseDate(
    `${lastQuarterYear}-${lastQuarterStartMonthTwoDigitString}-01`
  )
  const lastQuarterEnd = lastQuarterStart
    .add({ months: 3 })
    .subtract({ days: 1 })
  const lastQuarter = { start: lastQuarterStart, end: lastQuarterEnd }
  return lastQuarter
}
