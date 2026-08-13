import { z } from 'zod'

/**
 * Query parameters for retrieving distinct field values
 * This provides a generic abstraction for fetching unique values for any field
 * from a table/index, similar to SQL's SELECT DISTINCT.
 *
 * @example
 * // Create a schema for a specific field
 * const DrugUnitFieldSchema = z.literal('drug_unit_of_measurement')
 * const DrugUnitDistinctValuesParamsSchema = createDistinctFieldValuesParamsSchema(DrugUnitFieldSchema)
 *
 * // Parse query string
 * const params = DrugUnitDistinctValuesParamsSchema.parse({
 *   field: 'drug_unit_of_measurement',
 *   search: 'mil'
 * })
 */

/**
 * Creates a Zod schema for distinct field values query parameters
 * @param FieldEnumSchema - Zod schema defining allowed field names (use z.enum or z.literal)
 * @returns Zod schema for query parameters
 */
export function createDistinctFieldValuesParamsSchema<
  TFieldEnum extends z.ZodTypeAny
>(FieldEnumSchema: TFieldEnum) {
  return z.object({
    /**
     * The field name to get distinct values for
     */
    field: FieldEnumSchema,

    /**
     * Optional search term to filter distinct values (uses contains/match logic)
     */
    search: z.string().optional(),

    /**
     * Maximum number of distinct values to return (default: 100, max: 1000)
     */
    size: z.coerce.number().int().positive().max(1000).default(100).optional()
  })
}

/**
 * Generic response schema for distinct field values
 * Returns an array of unique non-null string values for the specified field
 */
export const DistinctFieldValuesResponseSchema = z.object({
  /**
   * Array of distinct values found for the field
   * Always returns strings, sorted alphabetically
   */
  values: z.array(z.string())
})

export type DistinctFieldValuesParams<TFieldEnum extends z.ZodTypeAny> =
  z.infer<ReturnType<typeof createDistinctFieldValuesParamsSchema<TFieldEnum>>>

export type DistinctFieldValuesResponse = z.infer<
  typeof DistinctFieldValuesResponseSchema
>
