/**
 * Mapping of IANA timezone identifiers to their generic timezone abbreviations.
 * These are static abbreviations (e.g., ET, CT, MT, PT) that represent both standard
 * and daylight saving time variants, rather than date-specific abbreviations.
 *
 * Note: Generic abbreviations like ET encompass both EST (Eastern Standard Time) and
 * EDT (Eastern Daylight Time). This implementation does not switch based on the current date.
 */
export const TIMEZONE_ABBREVIATIONS: Record<string, string> = {
  // US & Canada - Primary Timezones
  'America/New_York': 'ET', // Eastern Time (UTC-5/-4)
  'America/Toronto': 'ET', // Eastern Time (Canada)
  'America/Chicago': 'CT', // Central Time (UTC-6/-5)
  'America/Denver': 'MT', // Mountain Time (UTC-7/-6)
  'America/Phoenix': 'MST', // Mountain Standard Time (no DST, always UTC-7)
  'America/Los_Angeles': 'PT', // Pacific Time (UTC-8/-7)
  'America/Vancouver': 'PT', // Pacific Time (Canada)
  'America/Anchorage': 'AKST', // Alaska Standard Time (UTC-9/-8)
  'Pacific/Honolulu': 'HST', // Hawaii Standard Time (UTC-10)

  // Atlantic & Newfoundland
  'America/Halifax': 'AST', // Atlantic Standard Time (UTC-4)
  'America/St_Johns': 'NST', // Newfoundland Standard Time (UTC-3:30)

  // Europe
  'Europe/London': 'GMT', // Greenwich Mean Time (UTC+0/+1)
  'Europe/Paris': 'CET', // Central European Time (UTC+1/+2)
  'Europe/Berlin': 'CET', // Central European Time
  'Europe/Amsterdam': 'CET', // Central European Time
  'Europe/Brussels': 'CET', // Central European Time
  'Europe/Madrid': 'CET', // Central European Time
  'Europe/Rome': 'CET', // Central European Time
  'Europe/Athens': 'EET', // Eastern European Time (UTC+2/+3)
  'Europe/Helsinki': 'EET', // Eastern European Time
  'Europe/Istanbul': 'EET', // Eastern European Time

  // Middle East & Asia
  'Asia/Dubai': 'GST', // Gulf Standard Time (UTC+4)
  'Asia/Kolkata': 'IST', // India Standard Time (UTC+5:30)
  'Asia/Karachi': 'PKT', // Pakistan Standard Time (UTC+5)
  'Asia/Dhaka': 'BST', // Bangladesh Standard Time (UTC+6)
  'Asia/Bangkok': 'ICT', // Indochina Time (UTC+7)
  'Asia/Singapore': 'SGT', // Singapore Time (UTC+8)
  'Asia/Shanghai': 'CST', // China Standard Time (UTC+8)
  'Asia/Hong_Kong': 'HKT', // Hong Kong Time (UTC+8)
  'Asia/Tokyo': 'JST', // Japan Standard Time (UTC+9)
  'Asia/Seoul': 'KST', // Korea Standard Time (UTC+9)

  // Australia
  'Australia/Sydney': 'AEDT', // Australian Eastern Daylight Time (UTC+11)
  'Australia/Melbourne': 'AEDT', // Australian Eastern Daylight Time
  'Australia/Brisbane': 'AEST', // Australian Eastern Standard Time (UTC+10)
  'Australia/Perth': 'AWST', // Australian Western Standard Time (UTC+8)

  // Pacific
  'Pacific/Auckland': 'NZDT', // New Zealand Daylight Time (UTC+13)
  'Pacific/Fiji': 'FJT', // Fiji Time (UTC+12)

  // South America
  'America/Sao_Paulo': 'BRT', // Brasilia Time (UTC-3)
  'America/Buenos_Aires': 'ART', // Argentina Time (UTC-3)
  'America/Santiago': 'CLT', // Chile Standard Time (UTC-4/-3)

  // UTC
  UTC: 'UTC'
}

/**
 * Get timezone abbreviation from IANA timezone identifier
 * @param timezone - IANA timezone identifier (e.g., 'America/New_York')
 * @returns Timezone abbreviation (e.g., 'ET') or the original timezone if not found
 */
export function getTimezoneAbbreviation(timezone: string): string {
  return TIMEZONE_ABBREVIATIONS[timezone] || timezone
}

/**
 * Get display label for timezone with abbreviation
 * @param timezone - IANA timezone identifier (e.g., 'America/New_York')
 * @returns Display label (e.g., 'ET - Eastern Time (US & Canada)')
 */
export function getTimezoneDisplayLabel(timezone: string): string {
  const abbreviation = TIMEZONE_ABBREVIATIONS[timezone]
  if (!abbreviation) return timezone

  // Map common timezones to their display names
  const displayNames: Record<string, string> = {
    'America/New_York': 'ET - Eastern Time (US & Canada)',
    'America/Toronto': 'ET - Eastern Time (US & Canada)',
    'America/Chicago': 'CT - Central Time (US & Canada)',
    'America/Denver': 'MT - Mountain Time (US & Canada)',
    'America/Phoenix': 'MST - Mountain Standard Time (US & Canada)',
    'America/Los_Angeles': 'PT - Pacific Time (US & Canada)',
    'America/Vancouver': 'PT - Pacific Time (US & Canada)',
    'America/Anchorage': 'AKST - Alaska Time',
    'Pacific/Honolulu': 'HST - Hawaii Time',
    'America/Halifax': 'AST - Atlantic Standard Time',
    'America/St_Johns': 'NST - Newfoundland Standard Time',
    'Europe/London': 'GMT - Greenwich Mean Time',
    'Europe/Paris': 'CET - Central European Time',
    'Europe/Berlin': 'CET - Central European Time',
    'Europe/Amsterdam': 'CET - Central European Time',
    'Europe/Athens': 'EET - Eastern European Time',
    'Asia/Dubai': 'GST - Gulf Standard Time',
    'Asia/Kolkata': 'IST - India Standard Time',
    'Asia/Singapore': 'SGT - Singapore Time',
    'Asia/Shanghai': 'CST - China Standard Time',
    'Asia/Tokyo': 'JST - Japan Standard Time',
    'Australia/Sydney': 'AEDT - Australian Eastern Time',
    'Australia/Melbourne': 'AEDT - Australian Eastern Time',
    'Pacific/Auckland': 'NZDT - New Zealand Time',
    'America/Sao_Paulo': 'BRT - Brasilia Time',
    UTC: 'UTC - Coordinated Universal Time'
  }

  return displayNames[timezone] || `${abbreviation} - ${timezone}`
}

/**
 * Common US timezone options for form selects
 */
export const US_TIMEZONE_OPTIONS = [
  { value: 'America/New_York', label: 'ET - Eastern Time (US & Canada)' },
  { value: 'America/Chicago', label: 'CT - Central Time (US & Canada)' },
  { value: 'America/Denver', label: 'MT - Mountain Time (US & Canada)' },
  { value: 'America/Los_Angeles', label: 'PT - Pacific Time (US & Canada)' }
] as const

/**
 * Comprehensive timezone options for form selects, organized by region.
 * Uses canonical IANA timezone identifiers, avoiding duplicates.
 * Includes UTC offsets for clarity.
 *
 * Ordering rationale:
 * - Primary US timezones listed first (PT→MT→CT→ET) as the majority of users are US-based
 * - Within North America section, timezones ordered west-to-east by UTC offset
 * - Other regions follow in logical geographic progression
 * - UTC placed at end as a reference/fallback option
 */
export const TIMEZONE_OPTIONS = [
  // North America
  {
    value: 'America/Los_Angeles',
    label: 'PT - Pacific Time (US & Canada) UTC-8/-7'
  },
  {
    value: 'America/Denver',
    label: 'MT - Mountain Time (US & Canada) UTC-7/-6'
  },
  {
    value: 'America/Chicago',
    label: 'CT - Central Time (US & Canada) UTC-6/-5'
  },
  {
    value: 'America/New_York',
    label: 'ET - Eastern Time (US & Canada) UTC-5/-4'
  },
  { value: 'America/Halifax', label: 'AST - Atlantic Standard Time UTC-4' },
  {
    value: 'America/St_Johns',
    label: 'NST - Newfoundland Standard Time UTC-3:30'
  },

  // Europe
  {
    value: 'Europe/London',
    label: 'GMT - Greenwich Mean Time (London) UTC+0/+1'
  },
  { value: 'Europe/Paris', label: 'CET - Central European Time UTC+1/+2' },
  { value: 'Europe/Athens', label: 'EET - Eastern European Time UTC+2/+3' },

  // Asia & Middle East
  { value: 'Asia/Dubai', label: 'GST - Gulf Standard Time UTC+4' },
  { value: 'Asia/Kolkata', label: 'IST - India Standard Time UTC+5:30' },
  { value: 'Asia/Singapore', label: 'SGT - Singapore Time UTC+8' },
  { value: 'Asia/Shanghai', label: 'CST - China Standard Time UTC+8' },
  { value: 'Asia/Tokyo', label: 'JST - Japan Standard Time UTC+9' },

  // Australia & Pacific
  {
    value: 'Australia/Sydney',
    label: 'AEDT - Australian Eastern Time UTC+10/+11'
  },
  { value: 'Pacific/Auckland', label: 'NZDT - New Zealand Time UTC+12/+13' },

  // South America
  { value: 'America/Sao_Paulo', label: 'BRT - Brasilia Time UTC-3' },

  // Other North America
  {
    value: 'America/Phoenix',
    label: 'MST - Mountain Standard Time (Arizona, no DST) UTC-7'
  },
  { value: 'America/Anchorage', label: 'AKST - Alaska Time UTC-9/-8' },
  { value: 'Pacific/Honolulu', label: 'HST - Hawaii-Aleutian Time UTC-10' },

  // UTC
  { value: 'UTC', label: 'UTC - Coordinated Universal Time UTC+0' }
] as const
