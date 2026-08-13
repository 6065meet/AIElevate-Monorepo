import { z } from 'zod'

/**
 * Sort order enum
 */
export const SortOrderEnumSchema = z.enum(['asc', 'desc'])

/**
 * Generic sort schema for list endpoints
 * @deprecated Use createSortSchema for type safety
 */
export const SortSchema = z.object({
  field: z.string(),
  order: SortOrderEnumSchema.default('asc')
})

/**
 * Creates a type-safe sort schema with constrained field values
 * @param fieldEnum - Zod enum schema defining valid sort fields
 * @returns A sort schema with type-safe field validation
 *
 * @example
 * const sortableFields = z.enum(['name', 'createdAt', 'status'])
 * const MySortSchema = createSortSchema(sortableFields)
 */
export function createSortSchema<T extends z.ZodTypeAny>(fieldEnum: T) {
  return z.object({
    field: fieldEnum,
    order: SortOrderEnumSchema.default('asc')
  })
}
