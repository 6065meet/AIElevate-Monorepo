import { z } from 'zod'

/**
 * Filters out invalid objects from an array using Zod schema validation.
 *
 * Usage:
 * const { validItems, invalidItems } = filterInvalids(someArray, MyZodSchema)
 */
export function filterInvalids<T>(
  arr: unknown[],
  schema: z.ZodSchema<T>
): {
  validItems: T[]
  invalidItems: T[]
} {
  const validItems: T[] = []
  const invalidItems: T[] = []

  for (const item of arr) {
    const result = z.safeParse(schema, item)
    if (result.success) {
      validItems.push(result.data)
    } else {
      invalidItems.push(item as T)
    }
  }

  return { validItems, invalidItems }
}

/**
 * Type guard function to check if an item is valid according to a Zod schema
 * Can be used directly in Array.filter() calls.
 *
 * Usage:
 * const validItems = someArray.filter(isValid(MyZodSchema))
 */
export function isValid<T>(schema: z.ZodSchema<T>) {
  return (item: unknown): item is T => {
    return schema.safeParse(item).success
  }
}
