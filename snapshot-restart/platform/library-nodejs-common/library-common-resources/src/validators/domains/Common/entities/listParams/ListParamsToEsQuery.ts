import type { SortOrderEnum } from '../sort'
import type { CursorPaginationListParams, OffsetPaginationListParams } from '.'
import { type QueryStringFilters, queryStringFiltersToEsQuery } from './filter'
import { getFieldsMetadata } from './listParamsUtils'
import { paginationDefaultValues } from './pagination'
import type { FieldsMetadata } from './types'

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

/**
 * Elasticsearch query parameters extracted from ListParams.
 */
type EsQueryParams = {
  query: EsQuery
  sort?: EsSort
  from?: number
  size?: number
  search_after?: unknown[]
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
  sort: EsSort
  search_after: unknown[]
  filter?: QueryStringFilters<any>['filter']
  filterOr?: QueryStringFilters<any>['filterOr']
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
   * Extract all query parameters from offset-paginated list params.
   * Accepts validated OffsetPaginationListParams from Zod schema.
   */
  static extractAll(
    params: OffsetPaginationListParams | CursorPaginationListParams
  ): EsQueryParams {
    // Discriminate based on presence of page/cursor
    if (params.type === 'offset') {
      // Offset pagination
      const filterParams = ListParamsToEsQuery.extractFilters(
        {
          filter: params.filter || [],
          filterOr: params.filterOr || []
        },
        getFieldsMetadata(params)
      )
      const sortParams = ListParamsToEsQuery.extractSort(
        params.sort,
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
          (params.filterOr && params.filterOr.length > 0)
        const hasSort = params.sort && params.sort.length > 0

        if (hasFilters) {
          throw new Error(
            'Cannot provide filter or filterOr parameters when using a cursor. ' +
              'Filters are already encoded in the cursor. Remove filter/filterOr parameters.'
          )
        }

        if (hasSort) {
          throw new Error(
            'Cannot provide sort parameter when using a cursor. ' +
              'Sort is already encoded in the cursor. Remove sort parameter.'
          )
        }

        // Extract everything from cursor: sort, search_after, and filters
        const searchParams = ListParamsToEsQuery.extractSearchAfter(cursor)
        cursorSort = searchParams.sort
        cursorPaginationParams = ListParamsToEsQuery.extractCursorPagination(
          size,
          searchParams.search_after
        )
        filterParams = ListParamsToEsQuery.extractFilters(
          {
            filter: searchParams.filter || [],
            filterOr: searchParams.filterOr || []
          },
          getFieldsMetadata(params)
        )
      } else {
        // Initial request - use filters from params
        filterParams = ListParamsToEsQuery.extractFilters(
          {
            filter: params.filter || [],
            filterOr: params.filterOr || []
          },
          getFieldsMetadata(params)
        )
        cursorPaginationParams =
          ListParamsToEsQuery.extractCursorPagination(size)

        // Validate sort is provided for cursor pagination
        if (!params.sort || params.sort.length === 0) {
          throw new Error(
            'Cursor pagination requires at least one sort field. Provide a sort parameter or use offset pagination instead.'
          )
        }
      }

      const sortParams = ListParamsToEsQuery.extractSort(
        params.sort,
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
    filters: QueryStringFilters<any>,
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

      if (!cursorData.sort || !cursorData.search_after) {
        throw new Error('Invalid cursor structure')
      }

      return {
        sort: cursorData.sort,
        search_after: cursorData.search_after,
        filter: cursorData.filter,
        filterOr: cursorData.filterOr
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
    sort: EsSort,
    search_after: unknown[],
    filter?: QueryStringFilters<any>['filter'],
    filterOr?: QueryStringFilters<any>['filterOr']
  ): string {
    const cursorData = { sort, search_after, filter, filterOr }
    return Buffer.from(JSON.stringify(cursorData)).toString('base64')
  }
}
