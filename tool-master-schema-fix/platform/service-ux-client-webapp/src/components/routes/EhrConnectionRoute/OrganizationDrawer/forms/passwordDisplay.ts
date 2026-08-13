import { EMPTY_VALUE_DISPLAY } from '@/service-design-system'

export const MASKED_PASSWORD_DISPLAY = '••••••••'

export const getReadOnlyPasswordDisplayValue = (
  value: string | undefined | null
): string | undefined => {
  if (value === EMPTY_VALUE_DISPLAY) {
    return EMPTY_VALUE_DISPLAY
  }

  return value ? MASKED_PASSWORD_DISPLAY : undefined
}
