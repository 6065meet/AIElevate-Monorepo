import qs from 'qs'
import { z } from 'zod'
import { SearchResults } from '../../../../../utils/parsers/SearchResults'
import {
  isNonEmptyObject,
  isNonEmptyValue
} from '../../../../../utils/predicates'
import {
  type FilterInvalidsOutput,
  filterInvalids
} from '../../../../utils/filterInvalids'
import type { EsSearchResults } from '../elasticSearch'
import {
  expandWildcardsInFilterGroups,
  expandWildcardsInFilters,
  type FilterExpression,
  type FilterGroups,
  type RawQueryStringFilters,
  type SingleFieldFilterExpression
} from './filter'
import type {
  CursorPaginationListParams,
  OffsetPaginationListParams
} from './index'
import { type EsSort, ListParamsToEsQuery } from './ListParamsToEsQuery'
import { getFieldsMetadata } from './listParamsUtils'
import {
  type PaginationOutputMetadata,
  paginationDefaultValues
} from './pagination'
import type {
  ListParamsResultsMetadata,
  ListParamsSearchResultsOutput
} from './results'
import type { ListParamsResultsFilterStrategy } from './types'

/**
 * Search results wrapper that works with validated ListParams.
 * Provides a unified interface for both offset and cursor pagination.
 *
 * @example
 * // Using fromQueryString (recommended - handles query string parsing automatically)
 * const queryString = request.url.split('?')[1]
 * const results = ListParamsSearchResults.fromQueryString(
 *   esDocuments,
 *   queryString,
 *   UserListParamsSchema
 * )
 *
 * @example
 * // Using constructor directly (if you already have validated listParams)
 * const listParams: OffsetPaginationListParams = { type: 'offset', filter: [...], page: 1, size: 10 }
 * const esQuery = ListParamsToEsQuery.extractAll(listParams)
 * const esDocuments = await searchDocuments(index, esQuery)
 * const results = new ListParamsSearchResults(esDocuments, listParams)
 */
export class ListParamsSearchResults {
  private readonly searchResults: SearchResults
  readonly listParams: OffsetPaginationListParams | CursorPaginationListParams
  /**
   * The actual Elasticsearch query that was sent for these results, if the
   * caller passed it in. When present, it is surfaced verbatim in
   * `metadata.debug.esQuery` so `debug=true` reflects everything that was
   * applied — scope filters (org narrowing), post-processed nested queries
   * (e.g. high-confidence), etc. — instead of re-extracting from `listParams`
   * alone (which omits server-injected constraints). Typed as an opaque
   * `object` because the debug output is `z.any()`; strictly typing it here
   * would force every caller to satisfy the internal `EsQueryParams` shape
   * even though the field is only echoed for humans to inspect.
   */
  private readonly executedEsQuery: object | null

  /**
   * Create ListParamsSearchResults from a raw query string.
   * This method handles query string parsing with qs.parse() automatically.
   *
   * IMPORTANT: Use this method instead of the constructor when working with
   * query strings from HTTP requests. Express/Fastify default query parsers
   * do NOT handle array notation (filter[0], filter[1]) correctly.
   *
   * @param results - Elasticsearch search results
   * @param queryString - Raw query string from the request (e.g., "filter[0]=user.active:eq:true&page=1")
   * @param schema - Zod schema for list params validation
   * @returns ListParamsSearchResults instance
   *
   * @example
   * // Express
   * app.get('/users/list', async (req, res) => {
   *   const queryString = req.url.split('?')[1] || ''
   *
   *   // Parse and validate query string
   *   const parsed = qs.parse(queryString)
   *   const listParams = UserListParamsSchema.parse(parsed)
   *
   *   // Execute ES query
   *   const esQuery = ListParamsToEsQuery.extractAll(listParams)
   *   const esResults = await esClient.search({ index: 'users', ...esQuery })
   *
   *   // Create results wrapper - will include filters in metadata
   *   const results = new ListParamsSearchResults(esResults, listParams)
   *   const output = results.parseHitsWithMetadata(UserSchema)
   *
   *   res.json(output)
   * })
   *
   * @example
   * // Or use the convenience method
   * app.get('/users/list', async (req, res) => {
   *   const queryString = req.url.split('?')[1] || ''
   *   const parsed = qs.parse(queryString)
   *   const listParams = UserListParamsSchema.parse(parsed)
   *   const esQuery = ListParamsToEsQuery.extractAll(listParams)
   *   const esResults = await esClient.search({ index: 'users', ...esQuery })
   *
   *   const results = new ListParamsSearchResults(esResults, listParams)
   *   res.json(results.parseHitsWithMetadata(UserSchema))
   * })
   */
  static fromQueryString<TSchema extends z.ZodType>(
    results: EsSearchResults,
    queryString: string,
    schema: TSchema
  ): ListParamsSearchResults {
    const parsed = qs.parse(queryString)
    const listParams = schema.parse(parsed) as
      | OffsetPaginationListParams
      | CursorPaginationListParams
    return new ListParamsSearchResults(results, listParams)
  }

  constructor(
    results: EsSearchResults,
    listParams: OffsetPaginationListParams | CursorPaginationListParams,
    options?: { executedEsQuery?: object }
  ) {
    this.searchResults = new SearchResults(results)
    this.listParams = listParams
    this.executedEsQuery = options?.executedEsQuery ?? null
  }

  /**
   * Returns true if the search results are empty.
   */
  isEmpty(): boolean {
    return this.searchResults.isEmpty()
  }

  /**
   * Get raw hits without parsing.
   */
  getHits(): EsSearchResults['hits']['hits'] {
    return this.searchResults.getHits()
  }

  /**
   * Get total count from results.
   */
  getTotal(): number {
    return this.searchResults.getTotal()
  }

  /**
   * Returns the total number of pages based on pagination size.
   * Only available for offset pagination.
   * @param total - Optional total count override (e.g. a distinct cardinality estimate). Defaults to ES total hits.
   */
  getTotalPages(total?: number): number {
    if (this.listParams.type !== 'offset') {
      throw new Error('Total pages is only available for offset pagination')
    }

    const size =
      this.listParams.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE
    return Math.ceil((total ?? this.getTotal()) / size)
  }

  /**
   * Returns true if there are more results available.
   */
  getHasMore(): boolean {
    if (this.listParams.type === 'cursor') {
      // For cursor pagination, we requested size + 1
      // If we got more results than requested size, there are more pages
      const requestedSize =
        this.listParams.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE
      return this.searchResults.getHits().length > requestedSize
    }

    // Offset pagination
    const page =
      this.listParams.page ?? paginationDefaultValues.DEFAULT_PAGINATION_PAGE
    const size =
      this.listParams.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE
    const from = (page - 1) * size

    return from + this.searchResults.getHits().length < this.getTotal()
  }

  /**
   * Get the underlying SearchResults instance for direct access.
   */
  getSearchResults(): SearchResults {
    return this.searchResults
  }

  /**
   * Return computed pagination metadata.
   * Automatically handles offset vs cursor pagination based on listParams type.
   */
  getPaginationMetadata(params: {
    dataLength: number
    sort?: EsSort
    filter?: RawQueryStringFilters['filter']
    filterOr?: RawQueryStringFilters['filterOr']
    filterGroups?: RawQueryStringFilters['filterGroups']
    filteredOutCount?: number
    total?: number
    isDistinct?: boolean
    distinctAfterKey?: Record<string, unknown>
    distinctFields?: string[]
    hasMore?: boolean
  }): PaginationOutputMetadata {
    if (this.listParams.type === 'offset') {
      const size =
        this.listParams.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE
      const page =
        this.listParams.page ?? paginationDefaultValues.DEFAULT_PAGINATION_PAGE

      const total = params.total ?? this.getTotal()

      return {
        type: 'offset',
        size: Math.min(size, params.dataLength),
        page,
        total,
        totalPages: this.getTotalPages(total),
        hasMore:
          params.hasMore !== undefined ? params.hasMore : this.getHasMore()
      }
    }

    // Cursor pagination
    const requestedSize =
      this.listParams.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE
    const hasMore =
      params.hasMore !== undefined ? params.hasMore : this.getHasMore()

    const cursorMetadata: PaginationOutputMetadata = {
      type: 'cursor',
      size: Math.min(requestedSize, params.dataLength),
      hasMore
    }

    if (params.isDistinct && params.distinctAfterKey && params.distinctFields) {
      const cursor = ListParamsToEsQuery.encodeCursor(
        params.sort,
        undefined,
        params.filter,
        params.filterOr,
        {
          after_key: params.distinctAfterKey,
          distinctFields: params.distinctFields
        },
        params.filterGroups
      )

      return {
        ...cursorMetadata,
        cursor
      }
    }

    // Generate next cursor if there are more results
    // Use sort from params (extracted from cursor or listParams)
    if (hasMore && params.sort && this.searchResults.getHits().length > 0) {
      // Get the last hit's sort values (before we trimmed the extra result)
      const hits = this.searchResults.getHits()
      const lastHit = hits[Math.min(requestedSize - 1, hits.length - 1)]

      if (lastHit?.sort) {
        const cursor = ListParamsToEsQuery.encodeCursor(
          params.sort,
          lastHit.sort,
          params.filter,
          params.filterOr,
          undefined,
          params.filterGroups
        )

        return {
          ...cursorMetadata,
          cursor
        }
      }
    }

    return cursorMetadata
  }

  /**
   * Parse hits from search results using the provided Zod schema.
   * For cursor pagination, automatically trims the extra result used for hasMore detection.
   * @param zodSchema - Schema for individual items. Will be used to validate each item in the array.
   */
  parseHits<TSchema extends z.ZodType>(
    zodSchema: TSchema,
    options?: {
      strategy?: ListParamsResultsFilterStrategy
    }
  ): FilterInvalidsOutput<TSchema> {
    let hits = this.searchResults.getHits()

    // For cursor pagination, trim the extra result
    if (this.listParams.type === 'cursor') {
      const requestedSize =
        this.listParams.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE
      hits = hits.slice(0, requestedSize)
    }

    if (hits.length === 0) {
      return {
        validItems: [],
        invalidItems: []
      }
    }

    const sources = hits.map(hit => {
      return { ...hit._source, _id: hit._id }
    })

    // Validate the entire array of sources using z.array() wrapper
    if (options?.strategy === 'filter') {
      return filterInvalids(sources, zodSchema)
    }

    return {
      validItems: z.array(zodSchema).parse(sources),
      invalidItems: []
    }
  }

  /**
   * Parse and return the first hit from search results using the provided Zod schema.
   */
  selectFirstParsedHit<TSchema extends z.ZodType>(
    zodSchema: TSchema
  ): z.infer<TSchema> | null {
    return this.searchResults.selectFirstParsedHit(zodSchema)
  }

  /**
   * Parse hits and return with computed metadata.
   * This is the main method you'll use to get data + pagination info.
   *
   * NOTE: When using strategy 'filter', some items may be filtered out due to validation failures.
   * Check metadata.pagination.filtering for details about filtered items.
   */
  parseHitsWithMetadata<
    TListParamsSearchResultsOutput extends ListParamsSearchResultsOutput
  >(
    zodSchema: z.ZodType,
    options?: {
      strategy?: ListParamsResultsFilterStrategy
    }
  ): TListParamsSearchResultsOutput {
    // The caller supplies the full domain response type (e.g. ContractsGetResponse) as the
    // generic argument so that TypeScript keeps call-sites type-safe all the way to `send()`.
    // The cast below is intentional: metadata.sort contains raw field names from the ES
    // response, so we cannot re-validate them against the domain's sort-field enum at this
    // layer without parsing the full response through the domain Zod schema a second time.
    // That would be the only way to remove this cast entirely.
    let distinctFields = this.listParams.distinctFields

    // For cursor-based distinct pagination, distinctFields are encoded in the cursor
    // (per the API contract, distinctFields must not be provided alongside a cursor).
    // Decode the cursor to recover them so subsequent pages enter parseDistinctWithMetadata.
    if (
      (!Array.isArray(distinctFields) || distinctFields.length === 0) &&
      this.listParams.type === 'cursor' &&
      this.listParams.cursor
    ) {
      try {
        const cursorData = ListParamsToEsQuery.extractSearchAfter(
          this.listParams.cursor
        )
        if (
          Array.isArray(cursorData.distinctFields) &&
          cursorData.distinctFields.length > 0
        ) {
          distinctFields = cursorData.distinctFields
        }
      } catch {
        // Invalid cursor will be caught and rethrown in the normal flow below
      }
    }

    if (Array.isArray(distinctFields) && distinctFields.length > 0) {
      // Same intentional cast as below — see the comment at the top of this method.
      return this.parseDistinctWithMetadata(
        distinctFields
      ) as unknown as TListParamsSearchResultsOutput // see comment above
    }

    const parsedHits = this.parseHits(zodSchema, options)

    // Track total items received from ES before filtering
    const totalItemsOnPage = this.searchResults.getHits().length

    // For cursor pagination, extract filters and sort from cursor if present
    let filter:
      | Array<FilterExpression | SingleFieldFilterExpression>
      | undefined = this.listParams.filter
    let filterOr:
      | Array<FilterExpression | SingleFieldFilterExpression>
      | undefined = this.listParams.filterOr
    let filterGroups: FilterGroups | undefined = this.listParams.filterGroups
    let sort = this.listParams.sort
    let cursorSort: EsSort | undefined

    if (this.listParams.type === 'cursor' && this.listParams.cursor) {
      try {
        const cursorData = ListParamsToEsQuery.extractSearchAfter(
          this.listParams.cursor
        )
        // Use filters from cursor if they exist
        filter = cursorData.filter || filter
        filterOr = cursorData.filterOr || filterOr
        filterGroups = cursorData.filterGroups || filterGroups
        cursorSort = cursorData.sort
        if (cursorData.sort) {
          sort = cursorData.sort.map(sortObj => {
            const [field, order] = Object.entries(sortObj)[0]
            return [field, order]
          })
        }
      } catch (error) {
        // Cursor extraction failure means the cursor is invalid/corrupted
        // We cannot safely continue as pagination state would be inconsistent
        throw new Error(
          `Invalid or malformed cursor provided. Cannot extract pagination context. ${
            error instanceof Error ? error.message : String(error)
          }`
        )
      }
    }

    // Expand wildcards in filters for metadata response
    // This ensures the response metadata contains actual field names, not wildcards
    const fieldsMetadata = getFieldsMetadata(this.listParams)
    const expandedFilter = expandWildcardsInFilters(filter, fieldsMetadata)
    const expandedFilterOr = expandWildcardsInFilters(filterOr, fieldsMetadata)
    const expandedFilterGroups = expandWildcardsInFilterGroups(
      filterGroups,
      fieldsMetadata
    )

    const paginationMetadata = this.getPaginationMetadata({
      dataLength: parsedHits.validItems.length,
      sort:
        cursorSort ||
        (sort ? sort.map(([field, order]) => ({ [field]: order })) : undefined),
      filter,
      filterOr,
      filterGroups,
      filteredOutCount: parsedHits.invalidItems.length
    })

    // Add filtering info to pagination metadata if items were filtered out
    const paginationWithFiltering =
      parsedHits.invalidItems.length > 0
        ? {
            ...paginationMetadata,
            filtering: {
              totalItemsOnPage,
              validItems: parsedHits.validItems.length,
              filteredOut: parsedHits.invalidItems.length
            }
          }
        : paginationMetadata

    const metadata: ListParamsResultsMetadata = {
      pagination: paginationWithFiltering,
      sort,
      filter: expandedFilter,
      filterOr: expandedFilterOr,
      filterGroups: expandedFilterGroups
    }

    const isProduction = /prod/.test(process.env.NODE_ENV ?? '')

    // Include Elasticsearch query in metadata if not production and if debug mode is enabled
    if (!isProduction && this.listParams.debug) {
      metadata.debug = {
        filteredOut: {
          count: parsedHits.invalidItems.length,
          items: parsedHits.invalidItems
        },
        // Prefer the actual query the caller sent to ES (includes scope
        // filters and any post-processed nested queries) over a fresh
        // extraction from listParams (which omits server-injected filters).
        esQuery:
          this.executedEsQuery ??
          ListParamsToEsQuery.extractAll(this.listParams)
      }
    }

    return {
      data: parsedHits.validItems,
      metadata
    } as unknown as TListParamsSearchResultsOutput // see comment above
  }

  /**
   * Parse distinct-mode aggregation results into a structured output with metadata.
   *
   * Used when `distinctFields` is present in the listParams (or encoded in the cursor).
   * Reads `distinct_values` and `distinct_total` aggregations from the ES response,
   * applies offset/cursor pagination logic, and returns an empty `data` array alongside
   * a populated `distinctData` array.
   *
   * @param distinctFields - Field names used to group the composite aggregation.
   */
  private parseDistinctWithMetadata(distinctFields: string[]): {
    data: []
    distinctData: Record<string, unknown>[]
    metadata: ListParamsResultsMetadata
  } {
    const aggregations = this.searchResults.getRawResults().aggregations
    const distinctAggregation:
      | { buckets: Array<{ key: Record<string, unknown> }> }
      | undefined = aggregations?.distinct_values

    const buckets = Array.isArray(distinctAggregation?.buckets)
      ? distinctAggregation.buckets
      : []

    const distinctTotal: { value?: number } | undefined =
      aggregations?.distinct_total
    const totalDistinct = Number(distinctTotal?.value ?? buckets.length)

    const pageSize =
      this.listParams.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE

    let hasMore = false
    let offsetBuckets = buckets
    if (this.listParams.type === 'offset') {
      const page =
        this.listParams.page ?? paginationDefaultValues.DEFAULT_PAGINATION_PAGE
      const from = (page - 1) * pageSize

      // For offset distinct mode we request from+size+1 buckets.
      // Slice out just the page window after we detect hasMore.
      const withOffsetHasMore = buckets.length > from + pageSize
      if (withOffsetHasMore) {
        hasMore = true
      }

      offsetBuckets = buckets.slice(from, from + pageSize)
    } else if (buckets.length > pageSize) {
      hasMore = true
      offsetBuckets = buckets.slice(0, pageSize)
    }

    // Build a map of field → search terms for contains filters that target a
    // distinct field. The composite aggregation emits ALL values from matching
    // documents, not just the values that matched the search — so we narrow the
    // buckets here to only those whose values contain the search term.
    const containsFiltersByField = new Map<string, string[]>()
    for (const expr of this.listParams.filter ?? []) {
      if (
        'field' in expr &&
        typeof expr.field === 'string' &&
        'operator' in expr &&
        expr.operator === 'contains' &&
        'value' in expr &&
        typeof expr.value === 'string' &&
        distinctFields.includes(expr.field)
      ) {
        const field: string = expr.field
        const existing = containsFiltersByField.get(field) ?? []
        containsFiltersByField.set(field, [
          ...existing,
          expr.value.toLowerCase()
        ])
      }
    }

    const matchesContainsFilters = (row: Record<string, unknown>): boolean => {
      for (const [field, terms] of containsFiltersByField) {
        const value = String(row[field] ?? '').toLowerCase()
        if (!terms.some(term => value.includes(term))) {
          return false
        }
      }
      return true
    }

    const distinctData = offsetBuckets
      .map((bucket: { key: Record<string, unknown> } | null | undefined) => {
        const key = bucket?.key

        if (key == null) {
          return null
        }

        if (typeof key === 'object' && !Array.isArray(key)) {
          return distinctFields.reduce<Record<string, unknown>>(
            (acc, field) => {
              const value = key[field]
              if (isNonEmptyValue(value)) {
                acc[field] = value
              }
              return acc
            },
            {}
          )
        }

        return {
          [distinctFields[0]]: key
        }
      })
      .filter((item): item is Record<string, unknown> => isNonEmptyObject(item))
      .filter(matchesContainsFilters)

    // For cursor responses, next cursor starts after the last returned bucket key.
    const nextAfterKey =
      this.listParams.type === 'cursor' && hasMore && distinctData.length > 0
        ? offsetBuckets[offsetBuckets.length - 1]?.key
        : undefined

    // For cursor pagination, sort can come from the incoming cursor.
    let sort = this.listParams.sort
    let filterGroups: FilterGroups | undefined = this.listParams.filterGroups
    if (this.listParams.type === 'cursor' && this.listParams.cursor) {
      const cursorData = ListParamsToEsQuery.extractSearchAfter(
        this.listParams.cursor
      )

      filterGroups = cursorData.filterGroups || filterGroups

      if (cursorData.sort) {
        sort = cursorData.sort
          .map(sortObj => Object.entries(sortObj)[0])
          .filter(
            (entry): entry is [string, 'asc' | 'desc'] =>
              Array.isArray(entry) &&
              entry.length === 2 &&
              (entry[1] === 'asc' || entry[1] === 'desc')
          )
      }
    }

    if (!sort || sort.length === 0) {
      sort = distinctFields.map(field => [field, 'asc'])
    }

    const expandedFilter = expandWildcardsInFilters(
      this.listParams.filter,
      getFieldsMetadata(this.listParams)
    )
    const expandedFilterOr = expandWildcardsInFilters(
      this.listParams.filterOr,
      getFieldsMetadata(this.listParams)
    )
    const expandedFilterGroups = expandWildcardsInFilterGroups(
      filterGroups,
      getFieldsMetadata(this.listParams)
    )

    const paginationMetadata = this.getPaginationMetadata({
      dataLength: distinctData.length,
      sort: sort.map(([field, order]) => ({ [field]: order })),
      filter: this.listParams.filter,
      filterOr: this.listParams.filterOr,
      filterGroups,
      total: totalDistinct,
      isDistinct: true,
      distinctAfterKey: nextAfterKey,
      distinctFields,
      hasMore
    })

    const metadata: ListParamsResultsMetadata = {
      pagination: paginationMetadata,
      sort,
      filter: expandedFilter,
      filterOr: expandedFilterOr,
      filterGroups: expandedFilterGroups
    }

    const isProduction = /prod/.test(process.env.NODE_ENV ?? '')
    if (!isProduction && this.listParams.debug) {
      metadata.debug = {
        filteredOut: {
          count: 0,
          items: []
        },
        esQuery:
          this.executedEsQuery ??
          ListParamsToEsQuery.extractAll(this.listParams)
      }
    }

    return {
      data: [],
      distinctData,
      metadata
    }
  }
}
