/****************************************
 * ES properties declaration.
 ***************************************/

import { z } from 'zod'
import { SortOrderEnumSchema } from '../sort'

export type FieldMetadataType =
  | 'keyword'
  | 'text'
  | 'date'
  | 'float'
  | 'boolean'

export type FieldMetadata = {
  type: FieldMetadataType
  filterable?: boolean
  /**
   * When true, the global typed/scoped search may emit filters against this field
   * (so a user can search by the value they see) even though it is not exposed as
   * a user-facing filter UI. Use this for display-only columns that should be
   * searchable but have no range/select filter — e.g. the Billed/Paid/Denied
   * amount columns. Defaults to "follows `filterable`": a field is typed-search
   * eligible when `searchable ?? filterable !== false`. Searchable-but-not-
   * filterable fields stay out of `_any` wildcard expansion (which keys off
   * `filterable`), so this only widens typed search, not the generic wildcard.
   *
   * NOTE: a domain that sets this MUST build its filter-field validation enum from
   * {@link extractSearchableFilterFields} (not {@link extractFilterableFields}) so
   * the backend accepts the search-generated filters.
   */
  searchable?: boolean
  sortable?: boolean
  /**
   * When true, this field can be requested through ListParams distinctFields.
   */
  distinctable?: boolean
  /**
   * When true, sorting on this field uses a case-insensitive script sort
   * (Painless `.toLowerCase()`) instead of a raw keyword sort.
   * This ensures "ablate" and "ABLATE" are ordered together rather than
   * uppercase values sorting before all lowercase values.
   * No ES mapping change is required.
   */
  caseInsensitiveSort?: boolean
  /**
   * Painless source for a computed Elasticsearch runtime field. When set, this
   * metadata key is NOT a stored field — it's emitted as a `runtime_mappings`
   * entry and used for filtering, sorting, and distinct aggregations. Lets a
   * grid filter/sort/search on a value derived at query time (e.g. a combined
   * "Last, First" patient name) without reindexing. The script must `emit(...)`
   * a value of the declared `type`.
   */
  runtimeScript?: string
  /**
   * When `false`, excludes this field from the `_any` wildcard expansion even
   * though `filterable` is true. Use this for fields that require custom nested
   * ES query construction (e.g. denial codes stored in a nested path) and whose
   * wildcard clause is injected by the service layer instead. The field remains
   * fully filterable via explicit filter expressions; only the automatic `_any`
   * expansion is suppressed.
   */
  wildcardSearchable?: boolean
}

export type FieldsMetadata = Record<string, FieldMetadata>

/**
 * Extract field names that have filterable: true
 */
export type FilterableFields<T> = {
  [K in keyof T]: T[K] extends { filterable: true } ? K : never
}[keyof T]

/**
 * Extract field names that may appear in a filter expression: everything
 * filterable, plus fields explicitly marked `searchable` (which the global typed
 * search filters on even though they have no filter UI). Use this to build a
 * domain's filter-field validation enum when any field opts into `searchable`.
 */
export type SearchableFilterFields<T> = {
  [K in keyof T]: T[K] extends { filterable: true }
    ? K
    : T[K] extends { searchable: true }
      ? K
      : never
}[keyof T]

/**
 * Extract field names that have sortable: true
 */
export type SortableFields<T> = {
  [K in keyof T]: T[K] extends { sortable: true } ? K : never
}[keyof T]

/**
 * Extract field names that support distinct queries.
 *
 * Matches runtime behavior in extractDistinctableFields:
 * - Explicit `distinctable: true`
 * - Or inferred from `filterable: true` + `type: 'keyword'`
 */
export type DistinctableFields<T> = {
  [K in keyof T]: T[K] extends { distinctable: true }
    ? K
    : T[K] extends { filterable: true; type: 'keyword' }
      ? K
      : never
}[keyof T]

/****************************************
 * Elasticsearch Query DSL
 ***************************************/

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
  terms: z.record(
    z.string(),
    z.array(z.union([z.string(), z.number(), z.boolean()]))
  )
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

/****************************************
 * Query
 ***************************************/

/**
 * Strategy for applying filters in list params results.
 * - 'strict': all items must validate the schema (throws on validation errors)
 * - 'filter': filter invalid items out of results
 *
 * NOTE: Using 'filter' strategy may cause pagination totals to be slightly inaccurate
 * when items are filtered out post-query. Check metadata.pagination.filtering for
 * details about how many items were filtered from each page.
 */
export type ListParamsResultsFilterStrategy = 'strict' | 'filter'
