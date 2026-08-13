import qs from 'qs'
import { z } from 'zod'
import { SortOrderEnumSchema } from '../sort'

/**
 * Elasticsearch Query DSL schemas
 */

// Basic query types
export const MatchAllQuerySchema = z.object({
  match_all: z.object({}).optional()
})

export const MatchQuerySchema = z.object({
  match: z.record(
    z.string(),
    z.union([
      z.string(),
      z.object({
        query: z.string(),
        operator: z.enum(['and', 'or']).optional(),
        fuzziness: z.union([z.string(), z.number()]).optional(),
        prefix_length: z.number().optional(),
        max_expansions: z.number().optional()
      })
    ])
  )
})

export const TermQuerySchema = z.object({
  term: z.record(
    z.string(),
    z.union([
      z.string(),
      z.number(),
      z.boolean(),
      z.object({
        value: z.union([z.string(), z.number(), z.boolean()]),
        boost: z.number().optional()
      })
    ])
  )
})

export const TermsQuerySchema = z.object({
  terms: z.record(z.string(), z.array(z.union([z.string(), z.number()])))
})

export const RangeQuerySchema = z.object({
  range: z.record(
    z.string(),
    z.object({
      gte: z.union([z.string(), z.number()]).optional(),
      gt: z.union([z.string(), z.number()]).optional(),
      lte: z.union([z.string(), z.number()]).optional(),
      lt: z.union([z.string(), z.number()]).optional(),
      format: z.string().optional(),
      boost: z.number().optional()
    })
  )
})

export const ExistsQuerySchema = z.object({
  exists: z.object({
    field: z.string()
  })
})

export const PrefixQuerySchema = z.object({
  prefix: z.record(
    z.string(),
    z.union([
      z.string(),
      z.object({
        value: z.string(),
        boost: z.number().optional()
      })
    ])
  )
})

export const WildcardQuerySchema = z.object({
  wildcard: z.record(
    z.string(),
    z.union([
      z.string(),
      z.object({
        value: z.string(),
        boost: z.number().optional()
      })
    ])
  )
})

// Boolean query
export const BoolQuerySchema: z.ZodType<any> = z.lazy(() =>
  z.object({
    bool: z.object({
      must: z.union([QuerySchema, z.array(QuerySchema)]).optional(),
      filter: z.union([QuerySchema, z.array(QuerySchema)]).optional(),
      should: z.union([QuerySchema, z.array(QuerySchema)]).optional(),
      must_not: z.union([QuerySchema, z.array(QuerySchema)]).optional(),
      minimum_should_match: z.union([z.number(), z.string()]).optional(),
      boost: z.number().optional()
    })
  })
)

// Union of all query types
export const QuerySchema: z.ZodType<any> = z.union([
  MatchAllQuerySchema,
  MatchQuerySchema,
  TermQuerySchema,
  TermsQuerySchema,
  RangeQuerySchema,
  ExistsQuerySchema,
  PrefixQuerySchema,
  WildcardQuerySchema,
  BoolQuerySchema
])

// Full Elasticsearch query body
export const EsQueryBodySchema = z.object({
  query: QuerySchema,
  size: z.number().optional(),
  from: z.number().optional(),
  sort: z
    .array(
      z.union([
        z.record(z.string(), SortOrderEnumSchema),
        z.record(
          z.string(),
          z.object({
            order: SortOrderEnumSchema,
            mode: z.enum(['min', 'max', 'sum', 'avg', 'median']).optional(),
            missing: z.union([z.string(), z.number()]).optional()
          })
        )
      ])
    )
    .optional(),
  search_after: z.array(z.union([z.string(), z.number()])).optional(),
  _source: z.union([z.boolean(), z.string(), z.array(z.string())]).optional(),
  track_total_hits: z.union([z.boolean(), z.number()]).optional()
})

export type EsQueryBody = z.infer<typeof EsQueryBodySchema>
export type Query = z.infer<typeof QuerySchema>
export type MatchAllQuery = z.infer<typeof MatchAllQuerySchema>
export type MatchQuery = z.infer<typeof MatchQuerySchema>
export type TermQuery = z.infer<typeof TermQuerySchema>
export type TermsQuery = z.infer<typeof TermsQuerySchema>
export type RangeQuery = z.infer<typeof RangeQuerySchema>
export type ExistsQuery = z.infer<typeof ExistsQuerySchema>
export type BoolQuery = z.infer<typeof BoolQuerySchema>

/**
 * Simple DSL for exposing Elasticsearch queries via query string.
 *
 * Using qs library for consistent parsing/stringifying.
 *
 * Examples:
 * - ?filter[0]=email:eq:user@test.com
 * - ?filter[0]=age:gt:18
 * - ?filter[0]=status:eq:active&filter[1]=role:eq:admin (AND)
 * - ?filterOr[0]=status:eq:active&filterOr[1]=status:eq:pending (OR)
 * - ?filter[0]=createdAt:gte:2024-01-01&filter[1]=createdAt:lte:2024-12-31
 *
 * Parse using: qs.parse(queryString)
 * Stringify using: qs.stringify(filters)
 */

// Operator enum
export const FilterOperatorSchema = z.enum([
  'eq', // equals (term query)
  'neq', // not equals (must_not term query)
  'gt', // greater than (range query)
  'gte', // greater than or equal (range query)
  'lt', // less than (range query)
  'lte', // less than or equal (range query)
  'contains', // contains text (wildcard for keyword fields, match for text fields)
  'exists', // field exists
  'notExists' // field does not exist
])

export type FilterOperator = z.infer<typeof FilterOperatorSchema>

/**
 * Create a filter expression schema with validated field names.
 * Use this to enforce that only specific fields can be filtered.
 *
 * @param FieldsEnumSchema - Zod enum schema for allowed field names
 * @returns Zod schema that validates filter expressions with field name enforcement
 *
 * @example
 * const AllowedFields = z.enum(['email', 'status', 'createdAt'])
 * const FilterSchema = createFilterExpressionSchema(AllowedFields)
 */
export function createFilterExpressionSchema<TFieldsEnum extends z.ZodTypeAny>(
  FieldsEnumSchema: TFieldsEnum
) {
  return z.string().transform((val, ctx) => {
    const parts = val.split(':')

    if (parts.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Filter must be in format "field:operator:value" or "field:operator" for exists/notExists'
      })
      return z.NEVER
    }

    const field = parts[0]
    const operator = parts[1]
    const value = parts.slice(2).join(':') // Allow colons in value

    // Validate field name against enum
    const fieldResult = FieldsEnumSchema.safeParse(field)
    if (!fieldResult.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Invalid field "${field}". ${fieldResult.error.message}`
      })
      return z.NEVER
    }

    // Validate operator
    const operatorResult = FilterOperatorSchema.safeParse(operator)
    if (!operatorResult.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Invalid operator "${operator}". Must be one of: eq, neq, gt, gte, lt, lte, contains, exists, notExists`
      })
      return z.NEVER
    }

    // exists and notExists don't need a value
    if (operator === 'exists' || operator === 'notExists') {
      return {
        field: fieldResult.data,
        operator: operatorResult.data,
        value: undefined
      }
    }

    if (!value) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Operator "${operator}" requires a value`
      })
      return z.NEVER
    }

    return {
      field: fieldResult.data,
      operator: operatorResult.data,
      value
    }
  })
}

/**
 * Normalize query parameters using qs library.
 * Converts Express/Fastify parsed query with bracket notation back to proper arrays.
 *
 * Example:
 * Input:  { "filter[0]": "a", "filter[1]": "b" }
 * Output: { filter: ["a", "b"] }
 *
 * This works by stringifying and re-parsing with qs, which properly handles bracket notation.
 */
export function normalizeQueryParams(val: unknown) {
  if (!val || typeof val !== 'object' || Array.isArray(val)) {
    return val
  }

  // Check if there's any bracket notation in the keys
  const obj = val as Record<string, any>
  const hasBracketNotation = Object.keys(obj).some(k => k.includes('['))

  if (!hasBracketNotation) {
    return val
  }

  // Use qs to properly parse bracket notation
  // stringify + parse normalizes the data structure
  const queryString = qs.stringify(obj, { arrayFormat: 'indices' })
  return qs.parse(queryString)
}

// Single filter expression without field validation (for backward compatibility)
export const FilterExpressionSchema = z.string().transform((val, ctx) => {
  const parts = val.split(':')

  if (parts.length < 2) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        'Filter must be in format "field:operator:value" or "field:operator" for exists/notExists'
    })
    return z.NEVER
  }

  const field = parts[0]
  const operator = parts[1]
  const value = parts.slice(2).join(':') // Allow colons in value

  // Validate operator
  const operatorResult = FilterOperatorSchema.safeParse(operator)
  if (!operatorResult.success) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Invalid operator "${operator}". Must be one of: eq, neq, gt, gte, lt, lte, contains, exists, notExists`
    })
    return z.NEVER
  }

  // exists and notExists don't need a value
  if (operator === 'exists' || operator === 'notExists') {
    return {
      field,
      operator: operatorResult.data,
      value: undefined
    }
  }

  if (!value) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Operator "${operator}" requires a value`
    })
    return z.NEVER
  }

  return {
    field,
    operator: operatorResult.data,
    value
  }
})

export type FilterExpression = {
  field: string
  operator: FilterOperator
  value?: string
}

// Query string parameters schema (qs-compatible)
export const QueryStringFiltersSchema = z.object({
  filter: z
    .union([FilterExpressionSchema, z.array(FilterExpressionSchema)])
    .optional()
    .transform(val => {
      if (!val) return []
      return Array.isArray(val) ? val : [val]
    }),
  filterOr: z
    .union([FilterExpressionSchema, z.array(FilterExpressionSchema)])
    .optional()
    .transform(val => {
      if (!val) return []
      return Array.isArray(val) ? val : [val]
    })
})

// export type ExtractedQueryStringFilters = {
//   filter: FilterExpression[]
//   filterOr: FilterExpression[]
// }

/**
 * Create a query string filters schema with validated field names.
 * Use this to enforce that only specific fields can be filtered.
 *
 * @param FieldsEnumSchema - Zod enum schema for allowed field names
 * @returns Zod schema that validates query string filters with field name enforcement
 *
 * @example
 * const UserFields = z.enum(['email', 'status', 'createdAt', 'role'])
 * const UserFiltersSchema = createQueryStringFiltersSchema(UserFields)
 *
 * // Valid:   ?filter[0]=email:eq:test@example.com
 * // Invalid: ?filter[0]=invalid:eq:value  (field not in enum)
 */
export function createQueryStringFiltersSchema<T extends z.ZodTypeAny>(
  FieldsEnumSchema: T
) {
  const TypedFilterExpressionSchema =
    createFilterExpressionSchema(FieldsEnumSchema)

  return z.object({
    filter: z
      .union([
        TypedFilterExpressionSchema,
        z.array(TypedFilterExpressionSchema)
      ])
      .optional()
      .transform(val => {
        if (!val) return []
        return Array.isArray(val) ? val : [val]
      }),
    filterOr: z
      .union([
        TypedFilterExpressionSchema,
        z.array(TypedFilterExpressionSchema)
      ])
      .optional()
      .transform(val => {
        if (!val) return []
        return Array.isArray(val) ? val : [val]
      })
  })
}

export type QueryStringFilters<TFieldsEnum extends z.ZodTypeAny> = {
  filter: z.infer<
    ReturnType<typeof createFilterExpressionSchema<TFieldsEnum>>
  >[]
  filterOr: z.infer<
    ReturnType<typeof createFilterExpressionSchema<TFieldsEnum>>
  >[]
}

/**
 * Elasticsearch field type detection helpers.
 * These functions determine the appropriate query type based on field naming conventions.
 */

/**
 * Check if a field is a keyword field (exact match field).
 * Keyword fields are identified by the ".keyword" suffix in the field name.
 */
function isKeywordField(field: string): boolean {
  return field.includes('.keyword')
}

/**
 * Build the appropriate 'contains' query based on field type.
 * - Keyword fields: Use wildcard query for exact substring matching
 * - Text fields: Use match query for full-text search (tokenized)
 */
function buildContainsQuery(field: string, value: string): Query {
  if (isKeywordField(field)) {
    // Keyword field: use wildcard for exact substring matching
    return {
      wildcard: {
        [field]: {
          value: `*${value}*`
        }
      }
    }
  }

  // Text field: use match for full-text search
  return {
    match: {
      [field]: value
    }
  }
}

/**
 * Convert a single filter expression to an Elasticsearch query.
 */
export function filterToEsQuery(filter: FilterExpression): Query {
  const { field, operator, value } = filter

  switch (operator) {
    case 'eq':
      return {
        term: {
          [field]: {
            value
          }
        }
      }

    case 'neq':
      return {
        bool: {
          must_not: {
            term: {
              [field]: {
                value
              }
            }
          }
        }
      }

    case 'gt':
      if (!value) throw new Error('gt operator requires a value')
      return {
        range: {
          [field]: { gt: parseNumericValue(value) }
        }
      }

    case 'gte':
      if (!value) throw new Error('gte operator requires a value')
      return {
        range: {
          [field]: { gte: parseNumericValue(value) }
        }
      }

    case 'lt':
      if (!value) throw new Error('lt operator requires a value')
      return {
        range: {
          [field]: { lt: parseNumericValue(value) }
        }
      }

    case 'lte':
      if (!value) throw new Error('lte operator requires a value')
      return {
        range: {
          [field]: { lte: parseNumericValue(value) }
        }
      }

    case 'contains':
      if (!value) throw new Error('contains operator requires a value')
      return buildContainsQuery(field, value)

    case 'exists':
      return {
        exists: {
          field
        }
      }

    case 'notExists':
      return {
        bool: {
          must_not: {
            exists: {
              field
            }
          }
        }
      }

    default:
      throw new Error(`Unsupported operator: ${operator}`)
  }
}

/**
 * Parse numeric value or return as string for dates.
 */
function parseNumericValue(value: string): string | number {
  // Try to parse as number
  const num = Number(value)
  if (!Number.isNaN(num)) {
    return num
  }
  // Return as string (for dates, etc.)
  return value
}

/**
 * Convert query string filters to Elasticsearch query.
 */
export function queryStringFiltersToEsQuery(
  filters: QueryStringFilters<any>
): Query {
  const { filter, filterOr } = filters

  // No filters
  if (filter.length === 0 && filterOr.length === 0) {
    return { match_all: {} }
  }

  // Build the query
  const mustClauses = filter.map(filterToEsQuery)
  const shouldClauses = filterOr.map(filterToEsQuery)

  // Only AND filters
  if (shouldClauses.length === 0) {
    if (mustClauses.length === 1) {
      return mustClauses[0]
    }
    return {
      bool: {
        must: mustClauses
      }
    }
  }

  // Only OR filters
  if (mustClauses.length === 0) {
    if (shouldClauses.length === 1) {
      return shouldClauses[0]
    }
    return {
      bool: {
        should: shouldClauses,
        minimum_should_match: 1
      }
    }
  }

  // Both AND and OR filters
  return {
    bool: {
      must: mustClauses,
      should: shouldClauses,
      minimum_should_match: shouldClauses.length > 0 ? 1 : 0
    }
  }
}

/**
 * Helper to parse and convert query string filters in one step.
 * Parses raw query string using qs library before validation.
 *
 * @param queryString - Raw query string (e.g., "filter[0]=email:eq:test&size=10")
 * @returns Elasticsearch Query object
 */
export function parseQueryStringFilters(
  queryString: string | Record<string, any>
): Query {
  // If already parsed object, use directly; otherwise parse with qs
  const queryParams =
    typeof queryString === 'string' ? qs.parse(queryString) : queryString

  const parsed = QueryStringFiltersSchema.parse(queryParams)
  return queryStringFiltersToEsQuery(parsed)
}

/**
 * Helper to stringify filters back to query string format.
 *
 * @param filters - Filter expressions
 * @returns Query string (e.g., "filter[0]=email:eq:test&filter[1]=status:eq:active")
 */
export function stringifyFilters(filters: {
  filter?: string[]
  filterOr?: string[]
  [key: string]: any
}): string {
  return qs.stringify(filters, { arrayFormat: 'indices' })
}
