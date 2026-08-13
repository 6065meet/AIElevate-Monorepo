import qs from 'qs'
import { z } from 'zod'
import type {
  DistinctableFields,
  FieldMetadata,
  FieldsMetadata,
  FilterableFields,
  Query,
  SearchableFilterFields,
  SortableFields
} from './types'

/**
 * Whether a field is eligible for the global typed/scoped search. Defaults to
 * "follows `filterable`" (anything not explicitly `filterable: false`), and an
 * explicit `searchable` flag overrides it either way. Single source of truth for
 * both {@link extractTypedSearchFields} (which fields get adapters) and
 * {@link extractSearchableFilterFields} (which fields the backend filter enum
 * must accept), so the two never drift.
 */
function isTypedSearchEligible(meta: FieldMetadata): boolean {
  return meta.searchable ?? meta.filterable !== false
}

/**
 * Keyword used to indicate "all fields" in filter expressions.
 * Example: filter[0]=_any:contains:search
 */
export const WILDCARD_FIELD = '_any'

/**
 * Upper bound on the array index qs will parse before silently collapsing an
 * indexed array (e.g. `filter[0]..filter[N]`) into an object keyed by the
 * numeric indices. qs defaults this to 20, which a grid with many active
 * filters easily exceeds — range filters emit two entries each (gte + lte), so
 * ~11 range filters is enough to cross it. Once collapsed, `filter` arrives as
 * an object and fails the `string | array` schema with "expected array,
 * received object". Every qs.parse that handles these query params MUST pass
 * this limit so the array survives; Express's query parser must be configured
 * with it too (see the api-webapp App setup).
 */
export const QUERY_STRING_ARRAY_LIMIT = 1000

/**
 * Maximum number of filter expressions accepted in a single `filter` (or
 * `filterOr`) array. This is a deliberately generous DIAGNOSTIC guardrail, not a
 * product-level limit — no useful UI applies anywhere near this many filters,
 * and the real practical ceiling on a GET request is URL length (~2 KB in
 * browsers, ~8 KB at most proxies), which is hit long before 50 filters.
 *
 * Its job is to fail loudly and legibly. Without it, an over-large filter set
 * silently trips qs's array handling and arrives as an index-keyed object,
 * surfacing as the cryptic "expected array, received object" on `filter` (the
 * exact symptom of the original 400 bug). With it, the request is rejected with
 * an explicit "too many filters" message that says what actually happened. Kept
 * well below {@link QUERY_STRING_ARRAY_LIMIT} so this guardrail — not the qs
 * collapse — is always what trips first.
 */
export const MAX_FILTERS_PER_GROUP = 50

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
 * - ?filter[0]=name,email,description:contains:search (multi-field)
 * - ?filter[0]=_any:contains:search (wildcard - all fields that support the operator)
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
  'includes', // value is in list (terms query) - format: field:includes:value1,value2,value3
  'exists', // field exists
  'notExists' // field does not exist
])

export type FilterOperator = z.infer<typeof FilterOperatorSchema>

/**
 * Create a filter expression schema with validated field names.
 * Use this to enforce that only specific fields can be filtered.
 * Supports multi-field filters (comma-separated) and wildcard (*).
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

    const fieldsPart = parts[0]
    const operator = parts[1]
    const value = parts.slice(2).join(':') // Allow colons in value

    // Parse fields - can be comma-separated or wildcard
    const fields =
      fieldsPart === WILDCARD_FIELD
        ? [WILDCARD_FIELD]
        : fieldsPart
            .split(',')
            .map(f => f.trim())
            .filter(f => f.length > 0)

    if (fields.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one field must be specified'
      })
      return z.NEVER
    }

    // Validate field names against enum (skip validation for wildcard)
    if (fields[0] !== WILDCARD_FIELD) {
      for (const field of fields) {
        const fieldResult = FieldsEnumSchema.safeParse(field)
        if (!fieldResult.success) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Invalid field "${field}". ${fieldResult.error.message}`
          })
          return z.NEVER
        }
      }
    }

    // Validate operator
    const operatorResult = FilterOperatorSchema.safeParse(operator)
    if (!operatorResult.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Invalid operator "${operator}". Must be one of: eq, neq, gt, gte, lt, lte, contains, includes, exists, notExists`
      })
      return z.NEVER
    }

    // exists and notExists don't need a value
    if (operator === 'exists' || operator === 'notExists') {
      // Return old format for single field (backward compatibility), new format for multi-field
      if (fields.length === 1 && fields[0] !== WILDCARD_FIELD) {
        return {
          field: fields[0],
          operator: operatorResult.data,
          value: undefined
        }
      }
      return {
        fields,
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

    // Return old format for single field (backward compatibility), new format for multi-field
    if (fields.length === 1 && fields[0] !== WILDCARD_FIELD) {
      return {
        field: fields[0],
        operator: operatorResult.data,
        value
      }
    }

    return {
      fields,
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
  return qs.parse(queryString, { arrayLimit: QUERY_STRING_ARRAY_LIMIT })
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

  const fieldsPart = parts[0]
  const operator = parts[1]
  const value = parts.slice(2).join(':') // Allow colons in value

  // Parse fields - can be comma-separated or wildcard
  const fields =
    fieldsPart === WILDCARD_FIELD
      ? [WILDCARD_FIELD]
      : fieldsPart
          .split(',')
          .map(f => f.trim())
          .filter(f => f.length > 0)

  if (fields.length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'At least one field must be specified'
    })
    return z.NEVER
  }

  // Validate operator
  const operatorResult = FilterOperatorSchema.safeParse(operator)
  if (!operatorResult.success) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Invalid operator "${operator}". Must be one of: eq, neq, gt, gte, lt, lte, contains, includes, exists, notExists`
    })
    return z.NEVER
  }

  // exists and notExists don't need a value
  if (operator === 'exists' || operator === 'notExists') {
    // Return old format for single field (backward compatibility), new format for multi-field
    if (fields.length === 1 && fields[0] !== WILDCARD_FIELD) {
      return {
        field: fields[0],
        operator: operatorResult.data,
        value: undefined
      }
    }
    return {
      fields,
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

  // Return old format for single field (backward compatibility), new format for multi-field
  if (fields.length === 1 && fields[0] !== WILDCARD_FIELD) {
    return {
      field: fields[0],
      operator: operatorResult.data,
      value
    }
  }

  return {
    fields,
    operator: operatorResult.data,
    value
  }
})

export type FilterExpression = {
  fields: string[] // Array of field names, or [WILDCARD_FIELD] for wildcard
  operator: FilterOperator
  value?: string
}

/**
 * Legacy type for backward compatibility
 * @deprecated Use FilterExpression with fields array instead
 */
export type SingleFieldFilterExpression = {
  field: string
  operator: FilterOperator
  value?: string
}

export type FilterGroupAlternative = Array<
  FilterExpression | SingleFieldFilterExpression
>

export type FilterGroup = FilterGroupAlternative[]

export type FilterGroups = FilterGroup[]

function createNormalizedFilterArraySchema<T extends z.ZodTypeAny>(
  FilterSchema: T
) {
  return z
    .union([FilterSchema, z.array(FilterSchema)])
    .optional()
    .transform((val, ctx) => {
      if (!val) return []
      const normalized = Array.isArray(val) ? val : [val]

      // Diagnostic guardrail — see MAX_FILTERS_PER_GROUP. Reject an over-large
      // filter set with an explicit message rather than letting it degrade into
      // an opaque parse failure downstream.
      if (normalized.length > MAX_FILTERS_PER_GROUP) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Too many filters: received ${normalized.length}, but a maximum of ${MAX_FILTERS_PER_GROUP} filters may be applied per request.`
        })
        return z.NEVER
      }

      return normalized
    })
}

// Query string parameters schema (qs-compatible). `filterGroups` is nested as
// filterGroups[group][alternative][filter], where groups are AND-ed together,
// alternatives are OR-ed together, and filters inside each alternative are AND-ed.
export const QueryStringFiltersSchema = z.object({
  filter: createNormalizedFilterArraySchema(FilterExpressionSchema),
  filterOr: createNormalizedFilterArraySchema(FilterExpressionSchema),
  filterGroups: z.array(z.array(z.array(FilterExpressionSchema))).optional()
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
    filter: createNormalizedFilterArraySchema(TypedFilterExpressionSchema),
    filterOr: createNormalizedFilterArraySchema(TypedFilterExpressionSchema),
    filterGroups: z
      .array(z.array(z.array(TypedFilterExpressionSchema)))
      .optional()
  })
}

export type QueryStringFilters<TFieldsEnum extends z.ZodTypeAny> = {
  filter: z.infer<
    ReturnType<typeof createFilterExpressionSchema<TFieldsEnum>>
  >[]
  filterOr: z.infer<
    ReturnType<typeof createFilterExpressionSchema<TFieldsEnum>>
  >[]
  filterGroups?: z.infer<
    ReturnType<typeof createFilterExpressionSchema<TFieldsEnum>>
  >[][][]
}

/**
 * Unparameterized filter object for contexts where the field enum is not known
 * or not relevant (e.g. shared utility functions and cursor encoding).
 * Prefer this over QueryStringFilters<any>.
 */
export type RawQueryStringFilters = {
  filter: Array<FilterExpression | SingleFieldFilterExpression>
  filterOr: Array<FilterExpression | SingleFieldFilterExpression>
  filterGroups?: FilterGroups
}

/**
 * Build a 'contains' query using the appropriate method based on field type.
 * - Text fields: Use match query for full-text search (tokenized)
 * - Keyword fields: Use wildcard query for case-insensitive substring matching
 */
function buildContainsQuery(
  field: string,
  value: string,
  fieldsMetadata?: FieldsMetadata
): Query {
  // Check if field is explicitly defined as text field
  const isTextField = fieldsMetadata?.[field]?.type === 'text'

  if (isTextField) {
    // Text field: use match for full-text search
    return {
      match: {
        [field]: value
      }
    }
  }

  // Default to wildcard for keyword fields
  return {
    wildcard: {
      [field]: {
        value: `*${value}*`,
        case_insensitive: true
      }
    }
  }
}

function parseTermValue(
  field: string,
  value: string | undefined,
  fieldsMetadata?: FieldsMetadata
): string | boolean | undefined {
  if (fieldsMetadata?.[field]?.type !== 'boolean') {
    return value
  }

  if (value === 'true') return true
  if (value === 'false') return false

  return value
}

/**
 * Expand wildcard to list of compatible fields based on operator.
 * Only includes filterable fields of appropriate types for the operator.
 * Wildcard character is defined by WILDCARD_FIELD constant.
 */
export function expandWildcardFields(
  operator: FilterOperator,
  fieldsMetadata?: FieldsMetadata
): string[] {
  if (!fieldsMetadata) {
    return []
  }

  // Get all filterable fields that support the operator
  return Object.entries(fieldsMetadata)
    .filter(([_, metadata]) => {
      // If filterable is not explicitly set, assume true
      if (metadata.filterable === false) return false
      // Fields that require custom nested query construction opt out of the
      // generic wildcard expansion; the service layer injects them separately.
      if (metadata.wildcardSearchable === false) return false

      // Operator-specific field type requirements
      switch (operator) {
        case 'contains':
          // Contains works on keyword and text fields
          return metadata.type === 'keyword' || metadata.type === 'text'
        case 'includes':
        case 'eq':
        case 'neq':
          // These work on keyword and boolean fields
          return metadata.type === 'keyword' || metadata.type === 'boolean'
        case 'gt':
        case 'gte':
        case 'lt':
        case 'lte':
          // Range operators work on date and numeric fields
          return metadata.type === 'date' || metadata.type === 'float'
        case 'exists':
        case 'notExists':
          // Exists works on all fields
          return true
        default:
          return false
      }
    })
    .map(([fieldName]) => fieldName)
}

/**
 * Convert a single filter expression to an Elasticsearch query.
 * Supports multiple fields - creates a bool/should query for multi-field filters.
 * Accepts both old format (field: string) and new format (fields: string[]) for backward compatibility.
 */
export function filterToEsQuery(
  filter: FilterExpression | SingleFieldFilterExpression,
  fieldsMetadata?: FieldsMetadata
): Query {
  const { operator, value } = filter

  // Normalize to fields array format (support backward compatibility)
  let fields: string[]
  if ('fields' in filter) {
    fields = filter.fields
  } else if ('field' in filter) {
    // Backward compatibility: convert single field to array
    fields = [filter.field]
  } else {
    throw new Error('Filter must have either "field" or "fields" property')
  }

  // Handle wildcard expansion
  let rawFields = fields
  if (rawFields.length === 1 && rawFields[0] === WILDCARD_FIELD) {
    rawFields = expandWildcardFields(operator, fieldsMetadata)
    if (rawFields.length === 0) {
      // No fields support this operator, return match_none
      return {
        bool: {
          must_not: {
            match_all: {}
          }
        }
      }
    }
  }

  // If multiple fields, create bool/should query (OR across fields)
  if (rawFields.length > 1) {
    const shouldClauses = rawFields.map(field => {
      return filterToEsQuery(
        { fields: [field], operator, value },
        fieldsMetadata
      )
    })

    return {
      bool: {
        should: shouldClauses,
        minimum_should_match: 1
      }
    }
  }

  // Single field - use original logic
  const field = rawFields[0]

  switch (operator) {
    case 'eq':
      return {
        term: {
          [field]: {
            value: parseTermValue(field, value, fieldsMetadata)
          }
        }
      }

    case 'neq':
      return {
        bool: {
          must_not: {
            term: {
              [field]: {
                value: parseTermValue(field, value, fieldsMetadata)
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
      return buildContainsQuery(field, value, fieldsMetadata)

    case 'includes': {
      if (!value) throw new Error('includes operator requires a value')
      // Split comma-separated values and filter out empty strings
      // Values are URL-encoded in the query string to preserve commas within values
      const values = value
        .split(',')
        .map(v => decodeURIComponent(v.trim()))
        .filter(v => v.length > 0)
        .map(v => parseTermValue(field, v, fieldsMetadata))
        .filter(value => value !== undefined)
      if (values.length === 0) {
        throw new Error('includes operator requires at least one value')
      }
      return {
        terms: {
          [field]: values
        }
      }
    }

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

function filterGroupAlternativeToEsQuery(
  alternative: FilterGroupAlternative,
  fieldsMetadata?: FieldsMetadata
): Query | null {
  const mustClauses = alternative.map(filter =>
    filterToEsQuery(filter, fieldsMetadata)
  )

  if (mustClauses.length === 0) {
    return null
  }

  if (mustClauses.length === 1) {
    return mustClauses[0]
  }

  return {
    bool: {
      must: mustClauses
    }
  }
}

function filterGroupToEsQuery(
  filterGroup: FilterGroup,
  fieldsMetadata?: FieldsMetadata
): Query | null {
  const shouldClauses = filterGroup
    .map(alternative =>
      filterGroupAlternativeToEsQuery(alternative, fieldsMetadata)
    )
    .filter((clause): clause is Query => clause !== null)

  if (shouldClauses.length === 0) {
    return null
  }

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

/**
 * Convert query string filters to Elasticsearch query.
 */
export function queryStringFiltersToEsQuery(
  filters: RawQueryStringFilters,
  fieldsMetadata?: FieldsMetadata
): Query {
  const { filter = [], filterOr = [], filterGroups = [] } = filters

  // No filters
  if (
    filter.length === 0 &&
    filterOr.length === 0 &&
    filterGroups.length === 0
  ) {
    return { match_all: {} }
  }

  // Build the query
  const mustClauses = filter.map(f => filterToEsQuery(f, fieldsMetadata))
  for (const filterGroup of filterGroups) {
    const groupQuery = filterGroupToEsQuery(filterGroup, fieldsMetadata)

    if (groupQuery) {
      mustClauses.push(groupQuery)
    }
  }

  const shouldClauses = filterOr.map(f => filterToEsQuery(f, fieldsMetadata))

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
 * @param fieldsMetadata - Optional field metadata for intelligent query building
 * @returns Elasticsearch Query object
 */
export function parseQueryStringFilters(
  queryString: string | Record<string, any>,
  fieldsMetadata?: FieldsMetadata
): Query {
  // If already parsed object, use directly; otherwise parse with qs
  const queryParams =
    typeof queryString === 'string'
      ? qs.parse(queryString, { arrayLimit: QUERY_STRING_ARRAY_LIMIT })
      : queryString

  const parsed = QueryStringFiltersSchema.parse(queryParams)
  const normalizedFilters: RawQueryStringFilters = {
    filter: parsed.filter ?? [],
    filterOr: parsed.filterOr ?? [],
    filterGroups: parsed.filterGroups ?? []
  }

  return queryStringFiltersToEsQuery(normalizedFilters, fieldsMetadata)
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

/**
 * Expand wildcards in a filter array to actual field names.
 * Replaces any filter with wildcard field (_any) with the actual compatible fields.
 * This is useful for response metadata where wildcards need to be resolved.
 */
export function expandWildcardsInFilters(
  filters: Array<FilterExpression | SingleFieldFilterExpression> | undefined,
  fieldsMetadata?: FieldsMetadata
): Array<FilterExpression | SingleFieldFilterExpression> | undefined {
  if (!filters || !fieldsMetadata) {
    return filters
  }

  const expandedFilters: Array<FilterExpression | SingleFieldFilterExpression> =
    []

  for (const filter of filters) {
    // Check if this is a wildcard filter
    const fields = 'fields' in filter ? filter.fields : [filter.field]
    const hasWildcard = fields.includes(WILDCARD_FIELD)

    if (hasWildcard) {
      // Expand wildcard to actual fields
      const expandedFields = expandWildcardFields(
        filter.operator,
        fieldsMetadata
      )

      if (expandedFields.length === 0) {
        // No compatible fields found, skip this filter
        continue
      }

      // Replace wildcard with expanded fields
      expandedFilters.push({
        ...(filter as FilterExpression),
        fields: expandedFields
      })
    } else {
      // No wildcard, keep as-is
      expandedFilters.push(filter)
    }
  }

  return expandedFilters.length > 0 ? expandedFilters : undefined
}

/**
 * Expand wildcards in grouped filters while preserving group boundaries.
 */
export function expandWildcardsInFilterGroups(
  filterGroups: FilterGroups | undefined,
  fieldsMetadata?: FieldsMetadata
): FilterGroups | undefined {
  if (!filterGroups || !fieldsMetadata) {
    return filterGroups
  }

  const expandedGroups = filterGroups
    .map(group =>
      group
        .map(
          alternative =>
            expandWildcardsInFilters(alternative, fieldsMetadata) ?? []
        )
        .filter(alternative => alternative.length > 0)
    )
    .filter(group => group.length > 0)

  return expandedGroups.length > 0 ? expandedGroups : undefined
}

/**
 * Extract filterable field names from metadata at runtime.
 */
export function extractFilterableFields<T extends FieldsMetadata>(
  metadata: T
): Array<FilterableFields<T>> {
  return Object.entries(metadata)
    .filter(([_, meta]) => meta.filterable)
    .map(([field]) => field) as Array<FilterableFields<T>>
}

/**
 * Extract the field names a filter expression may target: everything filterable,
 * plus fields explicitly marked `searchable` (display-only columns the global
 * typed search filters on without a filter UI). Build a domain's filter-field
 * validation enum from this — rather than {@link extractFilterableFields} —
 * whenever any field opts into `searchable`, so the backend accepts the
 * search-generated filters. Unlike `searchable`'s default-follows-`filterable`
 * behavior for typed search, this only ADDS searchable fields; it never drops a
 * filterable one.
 */
export function extractSearchableFilterFields<T extends FieldsMetadata>(
  metadata: T
): Array<SearchableFilterFields<T>> {
  return Object.entries(metadata)
    .filter(([_, meta]) => meta.filterable === true || meta.searchable === true)
    .map(([field]) => field) as Array<SearchableFilterFields<T>>
}

/**
 * Extract the numeric and date field names eligible for typed/scoped global
 * search (exact match on numeric columns, range match on date columns), without
 * hand-listing fields per grid. Eligibility follows {@link isTypedSearchEligible}:
 * filterable fields by default, plus display-only columns that opt in with
 * `searchable: true` (and minus any that opt out with `searchable: false`).
 */
export function extractTypedSearchFields<T extends FieldsMetadata>(
  metadata: T
): { numericFields: string[]; dateFields: string[] } {
  const numericFields: string[] = []
  const dateFields: string[] = []

  for (const [field, meta] of Object.entries(metadata)) {
    if (!isTypedSearchEligible(meta)) {
      continue
    }
    if (meta.type === 'float') {
      numericFields.push(field)
    } else if (meta.type === 'date') {
      dateFields.push(field)
    }
  }

  return { numericFields, dateFields }
}

/**
 * Extract sortable field names from metadata at runtime.
 */
export function extractSortableFields<T extends FieldsMetadata>(
  metadata: T
): Array<SortableFields<T>> {
  return Object.entries(metadata)
    .filter(([_, meta]) => meta.sortable)
    .map(([field]) => field) as Array<SortableFields<T>>
}

/**
 * Extract distinctable field names from metadata at runtime.
 *
 * Priority:
 * 1) Explicit metadata flag: `distinctable: true`
 * 2) Fallback inference: `filterable: true` + `type: 'keyword'`
 */
export function extractDistinctableFields<T extends FieldsMetadata>(
  metadata: T
): Array<DistinctableFields<T>> {
  const explicitlyDistinctable = Object.entries(metadata)
    .filter(([_, meta]) => meta.distinctable)
    .map(([field]) => field)

  const allDistinctable =
    explicitlyDistinctable.length > 0
      ? explicitlyDistinctable
      : Object.entries(metadata)
          .filter(([_, meta]) => meta.filterable && meta.type === 'keyword')
          .map(([field]) => field)

  return allDistinctable as Array<DistinctableFields<T>>
}

/**
 * Build a Zod enum schema from an array of field names.
 * Returns `undefined` when the array is empty (no fields available).
 */
export function buildEnumSchema<T extends string>(fields: T[]) {
  const [first, ...rest] = fields
  if (first === undefined) return undefined
  return z.enum([first, ...rest] as [T, ...T[]])
}
