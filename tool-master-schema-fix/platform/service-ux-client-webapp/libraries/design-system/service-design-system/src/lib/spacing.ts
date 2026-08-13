export const SPACING_BASE_CSS_VALUE = 'var(--spacing-standard-8,0.5rem)'

/**
 * MUI-like spacing helper where each unit is one design-system spacing step.
 * Example: spacing(2) => calc(2 * 8px) equivalent.
 */
export function spacing(value: number): string {
  if (value === 0) {
    return '0px'
  }

  return `calc(${value}*${SPACING_BASE_CSS_VALUE})`
}
