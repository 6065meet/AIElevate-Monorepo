import qs from 'qs'
import { z } from 'zod'
import {
  type FilterInvalidsOutput,
  filterInvalids
} from '../../../../utils/filterInvalids'
import type { EsSearchResults } from '../elasticSearch'
import { expandWildcardsInFilters, type QueryStringFilters } from './filter'
import type {
  CursorPaginationListParams,
  OffsetPaginationListParams
} from './index'
import { ListParamsToEsQuery } from './ListParamsToEsQuery'
import { getFieldsMetadata } from './listParamsUtils'
import {
  type PaginationOutputMetadata,
  paginationDefaultValues
} from './pagination'
import type {
  ListParamsResultsMetadata,
  ListParamsSearchResultsOutput
} from './results'
import { SearchResults } from './SearchResults'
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
    listParams: OffsetPaginationListParams | CursorPaginationListParams
  ) {
    this.searchResults = new SearchResults(results)
    this.listParams = listParams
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
   */
  getTotalPages(): number {
    if (this.listParams.type !== 'offset') {
      throw new Error('Total pages is only available for offset pagination')
    }

    const size =
      this.listParams.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE
    return Math.ceil(this.getTotal() / size)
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
    sort?: Array<Record<string, 'asc' | 'desc'>>
    filter?: QueryStringFilters<any>['filter']
    filterOr?: QueryStringFilters<any>['filterOr']
    filteredOutCount?: number
  }): PaginationOutputMetadata {
    if (this.listParams.type === 'offset') {
      const size =
        this.listParams.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE
      const page =
        this.listParams.page ?? paginationDefaultValues.DEFAULT_PAGINATION_PAGE

      return {
        type: 'offset',
        size: Math.min(size, params.dataLength),
        page,
        total: this.getTotal(),
        totalPages: this.getTotalPages(),
        hasMore: this.getHasMore()
      }
    }

    // Cursor pagination
    const requestedSize =
      this.listParams.size ?? paginationDefaultValues.DEFAULT_PAGINATION_SIZE
    const hasMore = this.getHasMore()

    const cursorMetadata: PaginationOutputMetadata = {
      type: 'cursor',
      size: Math.min(requestedSize, params.dataLength),
      hasMore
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
          params.filterOr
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
    const parsedHits = this.parseHits(zodSchema, options)

    // Track total items received from ES before filtering
    const totalItemsOnPage = this.searchResults.getHits().length

    // For cursor pagination, extract filters and sort from cursor if present
    let filter = this.listParams.filter
    let filterOr = this.listParams.filterOr
    let sort = this.listParams.sort
    let cursorSort: Array<Record<string, 'asc' | 'desc'>> | undefined

    if (this.listParams.type === 'cursor' && this.listParams.cursor) {
      try {
        const cursorData = ListParamsToEsQuery.extractSearchAfter(
          this.listParams.cursor
        )
        // Use filters from cursor if they exist
        filter = cursorData.filter || filter
        filterOr = cursorData.filterOr || filterOr
        cursorSort = cursorData.sort
        sort = cursorData.sort.map(sortObj => {
          const [field, order] = Object.entries(sortObj)[0]
          return [field, order]
        })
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

    const paginationMetadata = this.getPaginationMetadata({
      dataLength: parsedHits.validItems.length,
      sort:
        cursorSort ||
        (sort ? sort.map(([field, order]) => ({ [field]: order })) : undefined),
      filter,
      filterOr,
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
      filterOr: expandedFilterOr
    }

    const isProduction = /prod/.test(process.env.NODE_ENV ?? '')

    // Include Elasticsearch query in metadata if not production and if debug mode is enabled
    if (!isProduction && this.listParams.debug) {
      metadata.debug = {
        filteredOut: {
          count: parsedHits.invalidItems.length,
          items: parsedHits.invalidItems
        },
        esQuery: ListParamsToEsQuery.extractAll(this.listParams)
      }
    }

    return {
      data: parsedHits.validItems,
      metadata
    } as TListParamsSearchResultsOutput
  }
}
