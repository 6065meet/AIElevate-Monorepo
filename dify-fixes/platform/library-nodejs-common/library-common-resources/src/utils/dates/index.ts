/**
 * A collection of date utility functions.
 */
export const dateUtils = {
  /**
   * Convert a Date object to a YYYY-MM-DD string.
   */
  toYYYYMMDD: (date: Date): string => {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0') // months are 0-based
    const day = String(date.getDate()).padStart(2, '0')
    const ymd = `${year}-${month}-${day}`

    return ymd
  },

  /**
   * Return a date string as the start of the day in UTC.
   */
  toStartOfDayUTC: (d: string) => `${d}T00:00:00Z`,

  /**
   * Return a date string as the end of the day in UTC.
   */
  toEndOfDayUTC: (d: string) => `${d}T23:59:59Z`
}
