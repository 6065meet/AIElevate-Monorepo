/**
 * Type guards for Email Digest components
 */

/**
 * Type guard for custom schedule unit values
 */
export function isCustomUnit(value: unknown): value is 'week' | 'month' {
  return value === 'week' || value === 'month'
}

/**
 * Type guard for custom monthly pattern values
 */
export function isCustomMonthlyPattern(
  value: unknown
): value is 'dayOfMonth' | 'dayOfWeek' {
  return value === 'dayOfMonth' || value === 'dayOfWeek'
}
