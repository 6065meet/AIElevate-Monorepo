import type { ReactNode } from 'react'
import { displayCellValue } from '@/src/components/ui/DisplayValue'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Renders a currency cell value using the shared DisplayValue fallback for null/undefined.
 * Use as a `cellRenderer` in AG Grid column definitions.
 */
export const renderCurrencyCell = (
  value: number | null | undefined,
  t: UseTypedI18n['t']
): ReactNode =>
  displayCellValue(
    value != null ? t('common.unitsFull.currency', { count: value }) : value
  )

/**
 * Returns a formatted currency string for use as an AG Grid tooltip,
 * or empty string when the value is absent.
 * Use as a `tooltipValueGetter` return value in AG Grid column definitions.
 */
export const getCurrencyTooltip = (
  value: number | null | undefined,
  t: UseTypedI18n['t']
): string =>
  value != null ? t('common.unitsFull.currency', { count: value }) : ''

/**
 * Renders a percentage cell value (stored as a plain number, e.g. 25 → "25%")
 * using the shared DisplayValue fallback for null/undefined.
 * Use as a `cellRenderer` in AG Grid column definitions.
 */
export const renderPercentageCell = (
  value: number | null | undefined,
  t: UseTypedI18n['t']
): ReactNode =>
  displayCellValue(
    value != null
      ? t('common.unitsFull.percentageDirect', { count: value })
      : value
  )

/**
 * Returns a formatted percentage string for use as an AG Grid tooltip,
 * or empty string when the value is absent.
 * Use as a `tooltipValueGetter` return value in AG Grid column definitions.
 */
export const getPercentageTooltip = (
  value: number | null | undefined,
  t: UseTypedI18n['t']
): string =>
  value != null ? t('common.unitsFull.percentageDirect', { count: value }) : ''
