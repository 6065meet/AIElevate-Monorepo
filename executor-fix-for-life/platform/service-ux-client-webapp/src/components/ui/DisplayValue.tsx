import type { ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { isDefined } from '@/library-common-resources/utils/predicates'

/**
 * Centralized constant for displaying "no data" / empty values
 * Use this constant instead of hardcoded strings like '-' or '--'
 */
export const EMPTY_VALUE_DISPLAY = '--'

export interface DisplayValueProps<T = unknown> {
  /**
   * The value to display. If empty (null, undefined, or empty string), shows fallback.
   */
  value?: T | null
  /**
   * Optional name/type identifier for the data being displayed.
   * Can be used to determine appropriate fallback styling or content.
   * Examples: 'currency', 'date', 'text', 'status', etc.
   */
  name?: 'currency' | 'date' | 'text' | 'status'
  /**
   * Custom fallback content to display when value is empty.
   * If provided, this will be returned directly without any wrapper.
   * If not provided, displays the default EMPTY_VALUE_DISPLAY with styling.
   */
  fallback?: ReactNode
  /**
   * Optional render function that receives the guaranteed non-empty value.
   * Use this when you need to use the value in your rendering logic.
   * The function receives the value with the same type as input, but guaranteed not null/undefined.
   * Note: Runtime checks ensure the value is also not an empty string when this is called.
   * When value is empty, the fallback will be shown instead.
   */
  render?: (value: NonNullable<T>) => ReactNode
}

/**
 * Checks if a value is considered "empty" and should display a fallback.
 * A value is empty if it's:
 * - undefined or null (checked by isDefined)
 * - An empty string ('')
 * - A string with only whitespace
 */
export const isEmptyValue = (value: unknown): boolean => {
  // Check for null/undefined
  if (!isDefined(value)) {
    return true
  }

  // Check for empty/whitespace-only strings
  if (typeof value === 'string' && value.trim().length === 0) {
    return true
  }

  return false
}

/**
 * A component that displays a value or a consistent fallback representation for missing data.
 * This provides standardized handling of empty values across the application.
 * Use this component when you need to display a placeholder for missing data.
 *
 * @example
 * // Display a value or fallback
 * <DisplayValue value={someValue} />
 *
 * @example
 * // Basic usage with just fallback
 * <DisplayValue />
 *
 * @example
 * // Using the name prop for type-specific styling (future enhancement)
 * <DisplayValue value={dateValue} name="date" />
 * <DisplayValue value={currencyValue} name="currency" />
 * <DisplayValue value={statusValue} name="status" />
 *
 * @example
 * // Using custom fallback content
 * <DisplayValue value={someValue} fallback={<span>N/A</span>} />
 * <DisplayValue value={someValue} fallback="Not Available" />
 *
 * @example
 * // Using render prop with guaranteed non-empty value for custom rendering
 * <DisplayValue
 *   value={status}
 *   render={(status) => (
 *     <StatusTag status={status} />
 *   )}
 * />
 */
export const DisplayValue = <T = unknown>({
  value,
  name,
  fallback,
  render
}: DisplayValueProps<T>): ReactNode => {
  // If value is empty, show fallback
  if (isEmptyValue(value)) {
    // If custom fallback is provided, return it directly without wrapping
    if (fallback !== undefined) {
      return fallback
    }

    // Otherwise, use default fallback with styling
    // Future enhancement: use 'name' to determine different fallback styles/content
    return (
      <span
        className="text-muted-foreground"
        data-testid={
          TestSelectors.webapp.DisplayValueSelectors.fallbackContainer
        }
      >
        {EMPTY_VALUE_DISPLAY}
      </span>
    )
  }

  // Otherwise display the value
  // If render function is provided, call it with the guaranteed non-empty value
  if (render !== undefined) {
    return <>{render(value as NonNullable<T>)}</>
  }

  // Otherwise display the value as-is
  return <>{value}</>
}

/**
 * Utility function for non-JSX contexts (TypeScript .ts files).
 * Use the <DisplayValue value={...} /> component directly in JSX/TSX files instead.
 */
export const displayCellValue = (
  value: unknown,
  options?: Omit<DisplayValueProps, 'value'>
): ReactNode => {
  return <DisplayValue value={value} {...options} />
}

export default DisplayValue
