import type { Nullish } from '../../types/helpers'
import { isDefined } from '../predicates'

/**
 * Ensure that an array is returned if v is null or undefined.
 */
export function ensureArray<T>(v: Nullish<T | T[]>): T[] {
  if (!isDefined(v)) {
    return []
  }

  if (Array.isArray(v)) {
    return v
  }

  return [v]
}
