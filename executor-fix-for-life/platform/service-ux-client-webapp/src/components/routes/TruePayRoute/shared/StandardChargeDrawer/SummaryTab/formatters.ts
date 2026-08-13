import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Formatting utilities for standard charge display values
 */

/**
 * Format a numeric value as currency
 * @param value - The numeric value to format
 * @param t - The translation function from useTypedI18n
 */
export const formatCurrency = (value: string | number, t: UseTypedI18n['t']) =>
  t('common.unitsFull.currency', { count: Number(value) })

/**
 * Format a percentage value (0-100 range) as a percentage string
 * @param value - The percentage value (0-100)
 * @param t - The translation function from useTypedI18n
 */
export const formatPercentage = (
  value: string | number,
  t: UseTypedI18n['t']
) => {
  // Divide by 100 because the translation uses style: percent which multiplies by 100
  return t('common.unitsFull.percentage', { count: Number(value) / 100 })
}
