import type { Perhaps } from '../types'

/**
 * Returns a type predicate to remove undefined or nullable values of an array.
 *
 * Usage:
 * arr.filter(isDefined)
 */
export function isDefined<T>(o: Perhaps<T>): o is T {
  return o !== undefined && o !== null
}

/**
 * Type predicate to check if a value is a non-empty string.
 *
 * Usage:
 * arr.filter(isNotEmptyString)
 */
export function isNotEmptyString(value: Perhaps<string>): value is string {
  return typeof value === 'string' && value.trim().length > 0
}
