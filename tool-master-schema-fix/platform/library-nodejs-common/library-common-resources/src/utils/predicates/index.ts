import type { Nullish } from '../../types/helpers'

/**
 * Returns a type predicate to remove undefined or nullable values of an array.
 *
 * Usage:
 * arr.filter(isDefined)
 */
export function isDefined<T>(o: Nullish<T>): o is T {
  return o !== undefined && o !== null
}

/**
 * Type predicate to check if a value is a non-empty string.
 *
 * Usage:
 * arr.filter(isNotEmptyString)
 */
export function isNotEmptyString(value: Nullish<string>): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

/**
 * Type predicate to check if a value is non-null, non-undefined, and has a
 * non-blank string representation.
 *
 * Usage:
 * if (isNonEmptyValue(value)) { ... }
 */
export function isNonEmptyValue(value: unknown): value is NonNullable<unknown> {
  return value !== null && value !== undefined && String(value).trim() !== ''
}

/**
 * Type predicate to check if a value is a non-null object with at least one key.
 *
 * Usage:
 * arr.filter(isNonEmptyObject)
 */
export function isNonEmptyObject<T extends object>(
  value: Nullish<T>
): value is T {
  return value !== null && value !== undefined && Object.keys(value).length > 0
}
