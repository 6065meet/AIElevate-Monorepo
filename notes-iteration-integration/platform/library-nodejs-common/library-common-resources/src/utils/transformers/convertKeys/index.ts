import type { CamelCaseKeys, SnakeCaseKeys } from '../../../types/transformers'

/**
 * Convert a string from snake_case to camelCase
 */
export function snakeToCamel(str: string): string {
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
}

/**
 * Convert object/array keys from snake_case/kebab-case to camelCase (deep).
 * Preserves types using CamelCaseKeys<T>.
 */
export function convertKeysToCamel<T>(value: T): CamelCaseKeys<T> {
  // primitives & Date/functions: return as-is
  if (
    value === null ||
    typeof value !== 'object' ||
    value instanceof Date ||
    typeof value === 'function'
  ) {
    return value as CamelCaseKeys<T>
  }

  // arrays
  if (Array.isArray(value)) {
    return value.map(v => convertKeysToCamel(v)) as CamelCaseKeys<T>
  }

  // plain objects
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[snakeToCamel(k)] = convertKeysToCamel(v)
  }

  return out as CamelCaseKeys<T>
}

/**
 * Convert a string from camelCase to snake_case
 */
export function camelToSnake(s: string): string {
  return s
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2') // fooBar -> foo_Bar, id2FA -> id2_FA
    .replace(/[-\s]+/g, '_') // kebab/spaces -> underscore
    .toLowerCase()
}

/**
 * Convert object/array keys from camelCase/kebab-case to snake_case (deep).
 * Return type is SnakeCaseKeys<T>.
 */
export function convertKeysToSnake<T>(value: T): SnakeCaseKeys<T> {
  if (
    value === null ||
    typeof value !== 'object' ||
    value instanceof Date ||
    typeof value === 'function'
  ) {
    return value as SnakeCaseKeys<T>
  }

  if (Array.isArray(value)) {
    return value.map(v => convertKeysToSnake(v)) as SnakeCaseKeys<T>
  }

  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[camelToSnake(k)] = convertKeysToSnake(v)
  }

  return out as SnakeCaseKeys<T>
}
