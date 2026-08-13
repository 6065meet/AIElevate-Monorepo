import { isDefined } from '../../utils/predicates'
import type { FixtureParams } from './types'

/**
 * Returns default fixture options by filling in missing parameters.
 */
export function getDefaultFixtureOptions(
  params: FixtureParams
): Required<FixtureParams> {
  return {
    seed: params?.seed ?? 1,
    count: params?.count ?? 10
  }
}

/**
 * Retrieves defined IDs from an array of objects.
 */
export function getIds(objs: Array<{ id?: string }>) {
  return objs.map(o => o.id).filter(isDefined)
}

/**
 * Gets a random number between min and max (inclusive).
 * If floating is true, returns a decimal number, otherwise returns an integer.
 *
 * @param min - The minimum value (default: 0)
 * @param max - The maximum value (default: 1)
 * @param floating - Whether to return a floating point number (default: false)
 * @returns A random number between min and max
 *
 * @example
 * random(0, 5) // => an integer between 0 and 5
 * random(5) // => an integer between 0 and 5
 * random(1.2, 5.2, true) // => a floating-point number between 1.2 and 5.2
 * random(5, true) // => a floating-point number between 0 and 5
 */
export function random(min: number, max?: number, floating?: boolean): number
export function random(min: number, floating?: boolean): number
export function random(
  min: number = 0,
  max?: number | boolean,
  floating?: boolean
): number {
  // Handle overloaded signatures
  if (typeof max === 'boolean') {
    floating = max
    max = min
    min = 0
  }

  if (max === undefined) {
    max = min
    min = 0
  }

  // Ensure min <= max
  if (min > max) {
    ;[min, max] = [max, min]
  }

  const randomValue = Math.random() * (max - min) + min

  return floating ? randomValue : Math.floor(randomValue)
}

/**
 * Gets n random elements from an array without replacement.
 *
 * @param array - The array to sample from
 * @param n - The number of elements to sample (default: 1)
 * @returns An array of n random elements from the original array
 *
 * @example
 * sampleSize([1, 2, 3, 4], 2) // => [3, 1]
 * sampleSize(['a', 'b', 'c']) // => ['b']
 */
export function sampleSize<T>(array: T[], n: number = 1): T[] {
  if (!Array.isArray(array) || array.length === 0) {
    return []
  }

  // Ensure n is within bounds
  const sampleCount = Math.max(0, Math.min(n, array.length))

  // Create a copy to avoid mutating the original array
  const shuffled = [...array]
  const result: T[] = []

  // Fisher-Yates shuffle for first n elements
  for (let i = 0; i < sampleCount; i++) {
    const randomIndex = i + Math.floor(Math.random() * (shuffled.length - i))
    ;[shuffled[i], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[i]]
    result.push(shuffled[i])
  }

  return result
}
