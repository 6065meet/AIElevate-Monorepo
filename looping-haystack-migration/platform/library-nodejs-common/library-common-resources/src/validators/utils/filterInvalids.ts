import type { z } from 'zod'
import type { $ZodIssue } from 'zod/v4/core'

export type FilterInvalidsOutput<TSchema extends z.ZodTypeAny> = {
  validItems: Array<z.infer<TSchema>>
  invalidItems: Array<{
    item: unknown
    errors: $ZodIssue[]
  }>
}

/**
 * Filters out invalid objects from an array using Zod schema validation.
 *
 * Usage:
 * const { validItems, invalidItems } = filterInvalids(someArray, MyZodSchema)
 */
export function filterInvalids<TSchema extends z.ZodTypeAny>(
  arr: unknown[],
  schema: TSchema
): FilterInvalidsOutput<TSchema> {
  const validItems: Array<z.infer<TSchema>> = []
  const invalidItems: Array<{
    item: unknown
    errors: $ZodIssue[]
  }> = []

  for (const item of arr) {
    const result = schema.safeParse(item)
    if (result.success) {
      validItems.push(result.data)
    } else {
      invalidItems.push({
        item,
        errors: result.error.issues
      })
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
export function isValid<TSchema extends z.ZodTypeAny>(schema: TSchema) {
  return (item: unknown): item is z.infer<TSchema> => {
    return schema.safeParse(item).success
  }
}
