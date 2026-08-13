import type { ReactNode } from 'react'
import { isDefined } from '@/service-design-system/lib/predicates'
import { MiscSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

/**
 * Centralized constant for displaying "no data" / empty values
 * Use this constant instead of hardcoded strings like '-' or '--'
 */
export const EMPTY_VALUE_DISPLAY = '--'

export type DisplayValueNormalization = 'none' | 'entity-fallback'

export interface DisplayValueProps<T = unknown> {
  /**
   * The value to display. If empty (null, undefined, or empty string), shows fallback.
   */
  value?: T | null
  /**
   * Optional name/type identifier for the data being displayed.
   * Can be used to determine appropriate fallback styling or content.
   * 'code' renders the value in the design system's monospace/code font
   * (e.g. for IDs, procedure/charge codes) instead of a manually-applied className.
   */
  name?: 'currency' | 'date' | 'text' | 'status' | 'code'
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
  /**
   * Optional normalization mode to sanitize known malformed string values.
   * - `none`: no additional normalization (default)
   * - `entity-fallback`: trims strings and treats entity fallback artifacts
   *   (e.g. `--`, `undefined undefined`) as empty values
   */
  normalization?: DisplayValueNormalization
  /**
   * Test ID for the component
   */
  testId?: string
  /**
   * Test ID key for dynamic test identification
   */
  testIdKey?: string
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

export const normalizeDisplayValue = (
  value: unknown,
  normalization: DisplayValueNormalization
): unknown => {
  if (normalization !== 'entity-fallback') {
    return value
  }

  if (typeof value !== 'string') {
    return value
  }

  const normalizedValue = value.trim()

  if (!normalizedValue) {
    return null
  }

  if (normalizedValue === EMPTY_VALUE_DISPLAY) {
    return null
  }

  if (normalizedValue.toLowerCase() === 'undefined undefined') {
    return null
  }

  return normalizedValue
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
 * // Code (monospace) rendering, e.g. for IDs or procedure/charge codes
 * <DisplayValue value={claimId} name="code" />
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
  render,
  normalization = 'none',
  testId,
  testIdKey
}: DisplayValueProps<T>): ReactNode => {
  const normalizedValue = normalizeDisplayValue(value, normalization) as
    | T
    | null
    | undefined

  const fixedWidthStyle =
    name === 'code' ? { fontFamily: 'var(--font-family-code)' } : undefined

  // If value is empty, show fallback
  if (isEmptyValue(normalizedValue)) {
    // If custom fallback is provided, return it directly without wrapping
    if (fallback !== undefined) {
      return fallback
    }

    // Otherwise, use default fallback with styling
    return (
      <span
        className="text-[var(--tokens-base-text-50)]"
        style={fixedWidthStyle}
        data-testid={testId ?? MiscSelectors.displayValue.fallbackContainer}
        data-testid-key={
          getTestIdKey(testIdKey, {
            value: normalizedValue,
            name,
            fallback,
            render,
            normalization
          }) ?? undefined
        }
      >
        {EMPTY_VALUE_DISPLAY}
      </span>
    )
  }

  // Otherwise display the value
  // If render function is provided, call it with the guaranteed non-empty value
  const content =
    render !== undefined
      ? render(normalizedValue as NonNullable<T>)
      : normalizedValue

  // The fragment is required: JSX exempts fragment children from
  // type-checking, which renders the unconstrained `T` without a cast.
  const node = <>{content}</>

  // Fixed-width values need a wrapper element to carry the monospace font
  if (fixedWidthStyle) {
    return <span style={fixedWidthStyle}>{node}</span>
  }

  return node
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
