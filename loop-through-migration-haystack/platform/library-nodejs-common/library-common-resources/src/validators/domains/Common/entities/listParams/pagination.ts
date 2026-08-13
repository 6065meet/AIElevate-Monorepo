import { z } from 'zod'

/**
 * Defaults
 */
export const paginationDefaultValues = {
  DEFAULT_PAGINATION_PAGE: 1,
  DEFAULT_PAGINATION_SIZE: 10,
  MAX_PAGINATION_SIZE: 1000
}

/**
 * Parameters schema for offset pagination
 */
export const PaginationOffsetParametersSchema = z.object({
  type: z.literal('offset').default('offset'),
  page: z.coerce.number().int().nonnegative().nullish(),
  size: z.coerce
    .number()
    .int()
    .positive()
    .max(paginationDefaultValues.MAX_PAGINATION_SIZE)
    .nullish(),
  debug: z.preprocess(_coerceBoolean, z.boolean()).optional()
})

/**
 * Parameters schema for cursor pagination
 */
export const PaginationCursorParametersSchema = z.object({
  type: z.literal('cursor').default('cursor'),
  cursor: z.string().optional(),
  size: z.coerce
    .number()
    .int()
    .positive()
    .max(paginationDefaultValues.MAX_PAGINATION_SIZE)
    .nullish(),
  debug: z.preprocess(_coerceBoolean, z.boolean()).optional()
})

/**
 * Optional filtering metadata added when 'filter' strategy removes items
 */
export const PaginationFilteringMetadataSchema = z.object({
  totalItemsOnPage: z.number().int().nonnegative(),
  validItems: z.number().int().nonnegative(),
  filteredOut: z.number().int().nonnegative()
})

/**
 * Computed pagination metadata on output.
 */
export const PaginationOutputMetadataSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('offset'),
    page: z.number().int().nonnegative(),
    size: z.number().int().max(paginationDefaultValues.MAX_PAGINATION_SIZE),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
    hasMore: z.boolean(),
    filtering: PaginationFilteringMetadataSchema.optional()
  }),
  z.object({
    type: z.literal('cursor'),
    size: z.number().int().max(paginationDefaultValues.MAX_PAGINATION_SIZE),
    hasMore: z.boolean(),
    cursor: z.string().optional(),
    filtering: PaginationFilteringMetadataSchema.optional()
  })
])

export type PaginationOutputMetadata = z.infer<
  typeof PaginationOutputMetadataSchema
>

/**
 * Preprocessor for boolean coercion from query strings.
 * Handles 'true', 'false', '1', '0', true, false properly.
 */
function _coerceBoolean(val: unknown): boolean | undefined {
  if (val === undefined || val === null) return undefined
  if (typeof val === 'boolean') return val
  if (typeof val === 'string') {
    const lower = val.toLowerCase()
    if (lower === 'true' || lower === '1') return true
    if (lower === 'false' || lower === '0') return false
  }
  if (typeof val === 'number') {
    return val !== 0
  }
  return undefined
}
