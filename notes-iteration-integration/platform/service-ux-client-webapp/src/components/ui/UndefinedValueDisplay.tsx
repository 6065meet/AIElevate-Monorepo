import type { ReactNode } from 'react'
import { isDefined } from '@/library-common-resources/utils/predicates'

export interface UndefinedValueDisplayProps {
  /**
   * Optional name/type identifier for the data being displayed.
   * Can be used to determine appropriate fallback styling or content.
   * Examples: 'currency', 'date', 'text', 'status', etc.
   */
  name?: 'currency' | 'date' | 'text' | 'status'
}

/**
 * A component that displays a consistent fallback representation for missing data.
 * This provides standardized handling of undefined/missing values across the application.
 * Use this component when you need to display a placeholder for missing data.
 *
 * @example
 * // Basic usage with default fallback
 * <UndefinedValueDisplay />
 *
 * @example
 * // Using the name prop for type-specific styling (future enhancement)
 * <UndefinedValueDisplay name="date" />
 * <UndefinedValueDisplay name="currency" />
 * <UndefinedValueDisplay name="status" />
 */
export const UndefinedValueDisplay = ({
  name
}: UndefinedValueDisplayProps): ReactNode => {
  // Future enhancement: use 'name' and/or the type of the value to determine different fallback styles/content
  return <span className="text-muted-foreground">—</span>
}

/**
 * Utility function to conditionally render UndefinedValueDisplay for AG Grid cells.
 * Returns UndefinedValueDisplay when value is undefined, otherwise returns the value.
 */
export const formatCellValueWithFallback = (
  // biome-ignore lint/suspicious/noExplicitAny: Generic data type for cell values
  value: any,
  options?: UndefinedValueDisplayProps
): ReactNode => {
  if (!isDefined(value)) {
    return <UndefinedValueDisplay {...options} />
  }

  return value
}

export default UndefinedValueDisplay
