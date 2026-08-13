import { EMPTY_VALUE_DISPLAY } from '@/service-design-system'
import { formatClaimFlowV2DaysUntilDue } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDue'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { isNumber } from '@/src/utils/typeGuards'

/**
 * Formats a numeric AG Grid cell value as a localized currency string.
 * Returns EMPTY_VALUE_DISPLAY ("--") for non-numeric or NaN values,
 */
export const renderCurrencyCell = (value: unknown, t: UseTypedI18n['t']) => {
  if (!isNumber(value)) {
    return EMPTY_VALUE_DISPLAY
  }

  return t('common.unitsFull.currency', { count: value })
}

/**
 * Formats a numeric value as the localized days-until-due string (e.g.
 * "3 days", or "Expired 3 days ago" once the appeal deadline has passed).
 * Returns empty string for non-numeric values (including undefined, null, or NaN values), to avoid unneeded tooltips.
 */
export const renderDaysUntilDueTooltip = (
  value: unknown,
  t: UseTypedI18n['t']
) => {
  if (!isNumber(value)) {
    return ''
  }

  return formatClaimFlowV2DaysUntilDue(value, t)
}
