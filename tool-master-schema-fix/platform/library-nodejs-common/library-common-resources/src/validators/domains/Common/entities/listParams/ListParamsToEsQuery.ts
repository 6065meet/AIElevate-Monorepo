import type { SortOrderEnum } from '../sort'
import type { CursorPaginationListParams, OffsetPaginationListParams } from '.'
import {
  queryStringFiltersToEsQuery,
  type RawQueryStringFilters
} from './filter'
import { getFieldsMetadata } from './listParamsUtils'
import { paginationDefaultValues } from './pagination'
import type { FieldMetadataType, FieldsMetadata } from './types'

/** Elasticsearch runtime field definition (a computed, query-time field). */
export type EsRuntimeField = {
  type: 'keyword' | 'double' | 'long' | 'date' | 'boolean'
  script: { source: string; lang: 'painless' }
}

/** Map our field metadata type to the equivalent Elasticsearch runtime field type. */
function esRuntimeFieldType(type: FieldMetadataType): EsRuntimeField['type'] {
  switch (type) {
    case 'float':
      return 'double'
    case 'date':
      return 'date'
    case 'boolean':
      return 'boolean'
    default:
      return 'keyword'
  }
}

/**
 * Minimal Elasticsearch types needed for query building.
 * Avoids external dependencies on @elastic/elasticsearch.
 */
export type EsQuery =
  | { match_all: Record<string, never> }
  | { term: Record<string, { value: string | number | boolean }> }
  | { terms: Record<string, string[]> }
  | { match: Record<string, string> }
  | {
      range: Record<
        string,
        {
          gt?: string | number
          gte?: string | number
          lt?: string | number
          lte?: string | number
        }
      >
    }
  | { exists: { field: string } }
  | {
      bool: {
        must?: EsQuery[]
        should?: EsQuery[]
        must_not?: EsQuery | { exists: { field: string } }
        minimum_should_match?: number
      }
    }

type EsScriptSort = {
  _script: {
    type: 'string'
    script: { lang: 'painless'; source: string }
    order: 'asc' | 'desc'
  }
}

export type EsSort = Array<Record<string, 'asc' | 'desc'> | EsScriptSort>

type EsCompositeAfterKey = Record<string, unknown>

type EsCompositeAggregations = {
  distinct_values: {
    composite: {
      size: number
      sources: Array<
        Record<
          string,
          {
            terms: {
              field: string
              order?: 'asc' | 'desc'
              missing_bucket?: boolean
            }
          }
        >
      >
      after?: EsCompositeAfterKey
    }
  }
  distinct_total?: {
    cardinality: {
      field?: string
      script?: { source: string }
      precision_threshold?: number
    }
  }
}

/**
 * Elasticsearch query parameters extracted from ListParams.
 */
type EsQueryParams = {
  query: EsQuery
  sort?: EsSort
  from?: number
  size?: number
  search_after?: unknown[]
  track_total_hits?: boolean | number
  aggs?: EsCompositeAggregations
  runtime_mappings?: Record<string, EsRuntimeField>
}

/**
 * Individual extraction results
 */
type FilterParams = {
  query: EsQuery
}

type SortParams = {
  sort?: EsSort
}

type OffsetPaginationParams = {
  from: number
  size: number
}

type CursorPaginationParams = {
  size: number
  search_after?: unknown[]
}

type SearchParams = {
  sort?: EsSort
  search_after?: unknown[]
  after_key?: EsCompositeAfterKey
  filter?: RawQueryStringFilters['filter']
  filterOr?: RawQueryStringFilters['filterOr']
  filterGroups?: RawQueryStringFilters['filterGroups']
  distinctFields?: string[]
}

/**
 * Builder for transforming ListParams to Elasticsearch query parameters.
 * Provides granular methods for extracting individual query components.
 *
 * @example
 * // Extract all at once (offset pagination)
 * const listParams: OffsetPaginationListParams = // ... validated params
 * const esParams = ListParamsToEsQuery.extractAll(listParams)
 *
 * @example
 * // Extract all at once (cursor pagination)
 * const listParams: CursorPaginationListParams = // ... validated params
 * const esParams = ListParamsToEsQuery.extractAll(listParams)
 *
 * @example
 * // Extract individually
 * const query = ListParamsToEsQuery.extractFilters({ filter, filterOr })
 * const sort = ListParamsToEsQuery.extractSort(sortTuples)
 * const pagination = ListParamsToEsQuery.extractOffsetPagination(page, size)
 */
export class ListParamsToEsQuery {
  /**
   * Build Elasticsearch `runtime_mappings` from any fields-metadata entries that
   * declare a `runtimeScript`. The metadata key is used as the runtime field
   * name, so filtering/sorting/distinct on that key resolve to the computed
   * value. Returns undefined when there are no runtime fields.
   */
  static buildRuntimeMappings(
    fieldsMetadata?: FieldsMetadata
  ): Record<string, EsRuntimeField> | undefined {
    if (!fieldsMetadata) {
      return undefined
    }

    const runtimeMappings: Record<string, EsRuntimeField> = {}
    for (const [field, meta] of Object.entries(fieldsMetadata)) {
      if (typeof meta.runtimeScript === 'string' && meta.runtimeScript) {
        runtimeMappings[field] = {
          type: esRuntimeFieldType(meta.type),
          script: { source: meta.runtimeScript, lang: 'painless' }
        }
      }
    }

    return Object.keys(runtimeMappings).length > 0 ? runtimeMappings : undefined
  }

  /**
   * Extract all query parameters from list params, including any computed
   * `runtime_mappings` declared via field metadata `runtimeScript`. This is the
   * single entry point used by every search path, so runtime fields are always
   * attached regardless of how the caller executes the query.
   */
  static extractAll(
    params: OffsetPaginationListParams | CursorPaginationListParams,
    options?: {
      scopeFilters?: EsQuery[]
      trackTotalHits?: boolean | number
    }
  ): EsQueryParams {
    const queryParams =
      ListParamsToEsQuery._extractAllWithoutRuntimeMappings(params)
    const runtimeMappings = ListParamsToEsQuery.buildRuntimeMappings(
      getFieldsMetadata(params)
    )
    const withRuntimeMappings = runtimeMappings
      ? { ...queryParams, runtime_mappings: runtimeMappings }
      : queryParams
    const withTotalHits =
      options?.trackTotalHits === undefined
        ? withRuntimeMappings
        : {
            ...withRuntimeMappings,
            track_total_hits: options.trackTotalHits
          }

    return ListParamsToEsQuery.applyScopeFilters(
      withTotalHits,
      options?.scopeFilters
    )
  }

  /**
   * ANDs caller-provided scope filters (e.g. an organization `terms` constraint) onto
   * the extracted query. Applied at the top level so it covers every pagination/distinct
   * branch uniformly. Scope filters are server-injected access constraints — they are
   * never derived from user-supplied list params.
   */
  static applyScopeFilters(
    queryParams: EsQueryParams,
    scopeFilters?: EsQuery[]
  ): EsQueryParams {
    if (!scopeFilters || scopeFilters.length === 0) {
      return queryParams
    }

    return {
      ...queryParams,
      query: {
        bool: {
          must: [queryParams.query, ...scopeFilters]
        }
      }
    }
  }

  /**
   * Extract all query parameters from offset-paginated list params.
   * Accepts validated OffsetPaginationListParams from Zod schema.
   */
  private static _extractAllWithoutRuntimeMappings(
    params: OffsetPaginationListParams | CursorPaginationListParams
  ): EsQueryParams {
    const distinctFields = ListParamsToEsQuery.extractDistinctFields(params)

    // Discriminate based on presence of page/cursor
    if (params.type === 'offset') {
      // Offset pagination
      const filterParams = ListParamsToEsQuery.extractFilters(
        {
          filter: params.filter || [],
          filterOr: params.filterOr || [],
          filterGroups: params.filterGroups || []
        },
        getFieldsMetadata(params)
      )
      const normalizedSort = ListParamsToEsQuery.normalizeSortTuples(
        params.sort
      )

      if (distinctFields.length > 0) {
        return ListParamsToEsQuery.extractDistinctOffset(
          {
            page: params.page,
            size: params.size,
            sort: normalizedSort
          },
          filterParams,
          distinctFields
        )
      }

      const sortParams = ListParamsToEsQuery.extractSort(
        normalizedSort,
        getFieldsMetadata(params)
      )
      const paginationParams = ListParamsToEsQuery.extractOffsetPagination(
        params.page ?? 1,
        params.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE
      )
      return {
        ...filterParams,
        ...sortParams,
        ...paginationParams
      }
    }

    if (params.type === 'cursor') {
      // Cursor pagination
      const { cursor } = params

      // Handle cursor or initial request
      const size =
        params.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE
      let cursorPaginationParams: CursorPaginationParams
      let cursorSort: EsSort | undefined
      let filterParams: FilterParams

      if (cursor) {
        // When cursor is provided, validate that filter/sort are not also provided
        // as they are already encoded in the cursor
        const hasFilters =
          (params.filter && params.filter.length > 0) ||
          (params.filterOr && params.filterOr.length > 0) ||
          (params.filterGroups && params.filterGroups.length > 0)
        const hasSort = params.sort && params.sort.length > 0
        const hasDistinctFields =
          Array.isArray(params.distinctFields) &&
          params.distinctFields.length > 0

        if (hasFilters) {
          throw new Error(
            'Cannot provide filter or filterOr parameters when using a cursor. ' +
              'Filters are already encoded in the cursor. Remove filter/filterOr/filterGroups parameters.'
          )
        }

        if (hasSort) {
          throw new Error(
            'Cannot provide sort parameter when using a cursor. ' +
              'Sort is already encoded in the cursor. Remove sort parameter.'
          )
        }

        if (hasDistinctFields) {
          throw new Error(
            'Cannot provide distinctFields parameter when using a cursor. ' +
              'Distinct fields are already encoded in the cursor. Remove distinctFields parameter.'
          )
        }

        // Extract everything from cursor: sort/search_after/after_key and filters
        const searchParams = ListParamsToEsQuery.extractSearchAfter(cursor)
        cursorSort = searchParams.sort
        filterParams = ListParamsToEsQuery.extractFilters(
          {
            filter: searchParams.filter || [],
            filterOr: searchParams.filterOr || [],
            filterGroups: searchParams.filterGroups || []
          },
          getFieldsMetadata(params)
        )

        const cursorDistinctFields = searchParams.distinctFields || []
        if (cursorDistinctFields.length > 0) {
          // Convert EsSort (object array) back to tuple format so that the sort
          // order encoded in the cursor is preserved on continuation requests.
          // params.sort is intentionally empty for cursor requests.
          const cursorSortTuples = cursorSort?.flatMap(sortObj =>
            Object.entries(sortObj)
              .filter(
                (entry): entry is [string, 'asc' | 'desc'] =>
                  entry[1] === 'asc' || entry[1] === 'desc'
              )
              .map(
                ([field, order]) => [field, order] as [string, 'asc' | 'desc']
              )
          )
          return ListParamsToEsQuery.extractDistinctCursor(
            {
              size,
              sort: cursorSortTuples
            },
            filterParams,
            cursorDistinctFields,
            searchParams.after_key
          )
        }

        cursorPaginationParams = ListParamsToEsQuery.extractCursorPagination(
          size,
          searchParams.search_after
        )
      } else {
        // Initial request - use filters from params
        filterParams = ListParamsToEsQuery.extractFilters(
          {
            filter: params.filter || [],
            filterOr: params.filterOr || [],
            filterGroups: params.filterGroups || []
          },
          getFieldsMetadata(params)
        )
        cursorPaginationParams =
          ListParamsToEsQuery.extractCursorPagination(size)

        // Validate sort is provided for cursor pagination
        if (
          distinctFields.length === 0 &&
          (!params.sort || params.sort.length === 0)
        ) {
          throw new Error(
            'Cursor pagination requires at least one sort field. Provide a sort parameter or use offset pagination instead.'
          )
        }

        if (distinctFields.length > 0) {
          return ListParamsToEsQuery.extractDistinctCursor(
            params,
            filterParams,
            distinctFields
          )
        }
      }

      const normalizedSort = ListParamsToEsQuery.normalizeSortTuples(
        params.sort
      )
      const sortParams = ListParamsToEsQuery.extractSort(
        normalizedSort,
        getFieldsMetadata(params)
      )

      return {
        ...filterParams,
        sort: cursorSort || sortParams.sort,
        ...cursorPaginationParams
      }
    }

    throw new Error(
      'Invalid pagination type in list parameters. Must be "offset" or "cursor". ' +
        'Ensure your schema includes PaginationOffsetParametersSchema or PaginationCursorParametersSchema.'
    )
  }

  /**
   * Extract Elasticsearch query from filter parameters.
   */
  static extractFilters(
    filters: RawQueryStringFilters,
    fieldsMetadata?: FieldsMetadata
  ): FilterParams {
    return {
      query: queryStringFiltersToEsQuery(filters, fieldsMetadata)
    }
  }

  /**
   * Extract Elasticsearch sort from sort tuples.
   * When fieldsMetadata is provided and a field has `caseInsensitiveSort: true`,
   * a Painless script sort (`.toLowerCase()`) is emitted so that uppercase and
   * lowercase values are interleaved correctly instead of all-caps sorting first.
   */
  static extractSort(
    sort?: Array<[string, SortOrderEnum]>,
    fieldsMetadata?: FieldsMetadata
  ): SortParams {
    if (!sort || sort.length === 0) {
      return {}
    }

    return {
      sort: sort.map(([field, order]) => {
        const meta = fieldsMetadata?.[field]
        if (meta?.caseInsensitiveSort) {
          return {
            _script: {
              type: 'string' as const,
              script: {
                lang: 'painless' as const,
                source: `doc['${field}'].size() > 0 ? doc['${field}'].value.toLowerCase() : ''`
              },
              order
            }
          }
        }
        return { [field]: order }
      })
    }
  }

  /**
   * Extract offset pagination parameters with validation.
   */
  static extractOffsetPagination(
    page?: number,
    size?: number
  ): OffsetPaginationParams {
    const effectivePage = page ?? 1
    const effectiveSize =
      size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE

    // Validate page number
    if (effectivePage < 1) {
      throw new Error('Page number must be >= 1')
    }

    const from = (effectivePage - 1) * effectiveSize

    // ES default max_result_window is 10000
    if (from + effectiveSize > 10000) {
      throw new Error(
        'Pagination depth exceeds Elasticsearch limit (from + size > 10000). Consider using cursor pagination for deep pagination.'
      )
    }

    return { from, size: effectiveSize }
  }

  /**
   * Extract cursor pagination parameters.
   * Automatically requests size + 1 to detect if more results exist.
   */
  static extractCursorPagination(
    size?: number,
    search_after?: unknown[]
  ): CursorPaginationParams {
    const effectiveSize =
      (size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE) + 1

    return {
      size: effectiveSize,
      ...(search_after && { search_after })
    }
  }

  /**
   * Extract search_after parameters from cursor.
   * Decodes cursor to get sort configuration, search_after values, and filters.
   */
  static extractSearchAfter(cursor: string): SearchParams {
    try {
      const decoded = Buffer.from(cursor, 'base64').toString('utf-8')
      const cursorData = JSON.parse(decoded)

      const hasDocumentCursor = cursorData.sort && cursorData.search_after
      const hasDistinctCursor =
        cursorData.after_key && cursorData.distinctFields

      if (!hasDocumentCursor && !hasDistinctCursor) {
        throw new Error('Invalid cursor structure')
      }

      if (hasDistinctCursor) {
        if (
          !Array.isArray(cursorData.distinctFields) ||
          !cursorData.distinctFields.every(
            (f: unknown) => typeof f === 'string'
          )
        ) {
          throw new Error('Invalid cursor structure')
        }
        if (
          typeof cursorData.after_key !== 'object' ||
          cursorData.after_key === null ||
          Array.isArray(cursorData.after_key)
        ) {
          throw new Error('Invalid cursor structure')
        }
      }

      return {
        sort: cursorData.sort,
        search_after: cursorData.search_after,
        after_key: cursorData.after_key,
        filter: cursorData.filter,
        filterOr: cursorData.filterOr,
        filterGroups: cursorData.filterGroups,
        distinctFields: cursorData.distinctFields
      }
    } catch (_) {
      throw new Error('Invalid cursor format')
    }
  }

  /**
   * Encode cursor from sort, search_after, and filters.
   * Used to generate cursor for next page with full context.
   *
   * @warning Cursors are base64-encoded (not encrypted) and visible to clients.
   * Do not include sensitive data in filters that will be embedded in cursors.
   * Consider implementing cursor encryption if handling sensitive filter values.
   */
  static encodeCursor(
    sort: EsSort | undefined,
    search_after: unknown[] | undefined,
    filter?: RawQueryStringFilters['filter'],
    filterOr?: RawQueryStringFilters['filterOr'],
    optionsOrFilterGroups?:
      | {
          after_key?: EsCompositeAfterKey
          distinctFields?: string[]
        }
      | RawQueryStringFilters['filterGroups'],
    maybeFilterGroups?: RawQueryStringFilters['filterGroups']
  ): string {
    const options = Array.isArray(optionsOrFilterGroups)
      ? undefined
      : optionsOrFilterGroups
    const filterGroups = Array.isArray(optionsOrFilterGroups)
      ? optionsOrFilterGroups
      : maybeFilterGroups

    const cursorData = {
      sort,
      search_after,
      filter,
      filterOr,
      filterGroups,
      after_key: options?.after_key,
      distinctFields: options?.distinctFields
    }

    return Buffer.from(JSON.stringify(cursorData)).toString('base64')
  }

  private static extractDistinctFields(
    params: OffsetPaginationListParams | CursorPaginationListParams
  ): string[] {
    const distinctFields = params.distinctFields
    if (!Array.isArray(distinctFields)) {
      return []
    }

    return distinctFields.filter(
      (field): field is string => typeof field === 'string' && field.length > 0
    )
  }

  private static extractDistinctOffset(
    params: {
      page?: number | null
      size?: number | null
      sort?: unknown
    },
    filterParams: FilterParams,
    distinctFields: string[]
  ): EsQueryParams {
    const page = params.page ?? paginationDefaultValues.DEFAULT_PAGINATION_PAGE
    const size = params.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE
    const from = (page - 1) * size

    const requestedBuckets = from + size + 1
    if (requestedBuckets > 10000) {
      throw new Error(
        'Distinct pagination depth exceeds safe limit. Use cursor pagination for deep distinct pagination.'
      )
    }

    const distinctSort = ListParamsToEsQuery.extractDistinctSort(
      params.sort,
      distinctFields
    )

    return {
      ...filterParams,
      size: 0,
      aggs: ListParamsToEsQuery.buildDistinctAggregations(
        distinctFields,
        distinctSort,
        requestedBuckets
      )
    }
  }

  private static extractDistinctCursor(
    params: {
      size?: number | null
      sort?: unknown
    },
    filterParams: FilterParams,
    distinctFields: string[],
    afterKey?: EsCompositeAfterKey
  ): EsQueryParams {
    const baseSize =
      params.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE
    const requestedBuckets = baseSize + 1

    const distinctSort = ListParamsToEsQuery.extractDistinctSort(
      params.sort,
      distinctFields
    )

    return {
      ...filterParams,
      size: 0,
      aggs: ListParamsToEsQuery.buildDistinctAggregations(
        distinctFields,
        distinctSort,
        requestedBuckets,
        afterKey
      )
    }
  }

  private static extractDistinctSort(
    sort: unknown,
    distinctFields: string[]
  ): Array<[string, SortOrderEnum]> {
    const normalizedSort = ListParamsToEsQuery.normalizeSortTuples(sort)

    if (!normalizedSort || normalizedSort.length === 0) {
      return distinctFields.map(field => [field, 'asc'])
    }

    for (const [field] of normalizedSort) {
      if (!distinctFields.includes(field)) {
        throw new Error(
          `Distinct mode sort field "${field}" must be included in distinctFields.`
        )
      }
    }

    const seen = new Set(normalizedSort.map(([field]) => field))
    const completeSort: Array<[string, SortOrderEnum]> = [...normalizedSort]

    // Append missing distinct fields for deterministic cursor/aggregation ordering.
    for (const field of distinctFields) {
      if (!seen.has(field)) {
        completeSort.push([field, 'asc'])
      }
    }

    return completeSort
  }

  private static normalizeSortTuples(
    sort: unknown
  ): Array<[string, SortOrderEnum]> | undefined {
    if (!Array.isArray(sort) || sort.length === 0) {
      return undefined
    }

    const tuples: Array<[string, SortOrderEnum]> = []

    for (const item of sort) {
      if (!Array.isArray(item) || item.length < 2) {
        continue
      }

      const field = item[0]
      const order = item[1]

      if (typeof field !== 'string' || field.length === 0) {
        continue
      }

      if (order !== 'asc' && order !== 'desc') {
        continue
      }

      tuples.push([field, order])
    }

    return tuples.length > 0 ? tuples : undefined
  }

  private static buildDistinctAggregations(
    distinctFields: string[],
    distinctSort: Array<[string, SortOrderEnum]>,
    size: number,
    after?: EsCompositeAfterKey
  ): EsCompositeAggregations {
    const orderByField = Object.fromEntries(distinctSort)

    const sources = distinctFields.map(field => ({
      [field]: {
        terms: {
          field,
          order: orderByField[field] ?? 'asc',
          missing_bucket: true
        }
      }
    }))

    const distinctTotal =
      distinctFields.length === 1
        ? {
            cardinality: {
              field: distinctFields[0],
              precision_threshold: 40000
            }
          }
        : {
            cardinality: {
              script: {
                source: distinctFields
                  .map(
                    field =>
                      `(doc['${field}'].size() != 0 ? doc['${field}'].value.toString() : '')`
                  )
                  .join(` + '|' + `)
              },
              precision_threshold: 40000
            }
          }

    return {
      distinct_values: {
        composite: {
          size,
          sources,
          ...(after ? { after } : {})
        }
      },
      distinct_total: distinctTotal
    }
  }
}
