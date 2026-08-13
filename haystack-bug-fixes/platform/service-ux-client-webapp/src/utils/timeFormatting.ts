/**
 * Time formatting utilities for Email Digest feature
 */

/**
 * Formats a 24-hour time string to 12-hour format with AM/PM
 * @param time24 - Time in 24-hour format (e.g., "09:00", "13:30")
 * @returns Formatted time string (e.g., "9:00AM", "1:30PM")
 */
export function format24HourTo12Hour(time24: string): string {
  const [hours, minutes] = time24.split(':').map(Number)
  const period = hours >= 12 ? 'PM' : 'AM'
  const displayHours = hours % 12 || 12
  return `${displayHours}:${minutes.toString().padStart(2, '0')}${period}`
}

/**
 * Gets the ordinal suffix for a day number
 * @param day - Day of month (1-31)
 * @returns Ordinal suffix ('st', 'nd', 'rd', or 'th')
 */
export function getOrdinalSuffix(day: number): string {
  if (day > 3 && day < 21) return 'th'
  switch (day % 10) {
    case 1:
      return 'st'
    case 2:
      return 'nd'
    case 3:
      return 'rd'
    default:
      return 'th'
  }
}

/**
 * Formats a day number with its ordinal suffix
 * @param day - Day of month (1-31)
 * @returns Formatted day with suffix (e.g., "1st", "2nd", "23rd")
 */
export function formatDayWithOrdinal(day: number): string {
  return `${day}${getOrdinalSuffix(day)}`
}

/**
 * Parses a timezone label to extract the name and UTC offset
 * @param label - Timezone label (e.g., "PT - Pacific Time (US & Canada) UTC-8/-7")
 * @returns Object with name and offset, or just name if no offset found
 * @example "PT - Pacific Time (US & Canada) UTC-8/-7" => { name: "PT - Pacific Time (US & Canada)", offset: "UTC-8/-7" }
 */
export function parseTimezoneLabel(label: string): {
  name: string
  offset: string | null
} {
  const utcMatch = label.match(/^(.+?)\s+(UTC[+-][\d/:]+(?:\/[+-][\d/:]+)?)$/)
  if (utcMatch) {
    return {
      name: utcMatch[1].trim(),
      offset: utcMatch[2].trim()
    }
  }
  return { name: label, offset: null }
}

/**
 * Formats a date in a specific timezone to a readable date string
 * @param date - The date to format
 * @param timezone - IANA timezone identifier (e.g., "America/New_York")
 * @returns Formatted date string (e.g., "Mon, Jan 15, 2024")
 */
export function formatDateInTimezone(date: Date, timezone: string): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: timezone
  })
}

/**
 * Formats a time in a specific timezone to a readable time string
 * @param date - The date/time to format
 * @param timezone - IANA timezone identifier (e.g., "America/New_York")
 * @returns Formatted time string (e.g., "9:00 AM")
 */
export function formatTimeInTimezone(date: Date, timezone: string): string {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: timezone
  })
}
