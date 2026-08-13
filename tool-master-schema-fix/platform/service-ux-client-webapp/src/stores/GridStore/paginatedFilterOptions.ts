import type { PaginatedFilterOptionsResponse } from './dataGridFilterConfig'

export const DEFAULT_FILTER_OPTIONS_PAGE_SIZE = 100

/**
 * Resolves the pagination parameters for a filter options request based on the provided page index and page size.
 * If the page index is not provided, it defaults to 0 (the first page).
 *
 * Returns an object containing the resolved pageIndex, startRow, and pageSize for the request.
 */
export function resolveFilterOptionsPageRequest(
  pageIndex?: number,
  pageSize: number = DEFAULT_FILTER_OPTIONS_PAGE_SIZE
) {
  const resolvedPage = pageIndex ?? 0

  return {
    pageIndex: resolvedPage,
    startRow: resolvedPage * pageSize,
    pageSize
  }
}

/**
 * Resolves the total count of items for a filter options request based on the pagination information provided in the response metadata.
 *
 * Returns the total count of items if available, otherwise undefined.
 */
export function resolveFilterOptionsTotalCount(
  pagination:
    | { type: 'offset'; total: number }
    | { type: string }
    | null
    | undefined
) {
  if (
    pagination?.type !== 'offset' ||
    typeof pagination !== 'object' ||
    !('total' in pagination)
  ) {
    return undefined
  }

  return pagination.total
}

/**
 * Builds a paginated filter options response based on the provided values, hasMore flag, and optional total count.
 *
 * Returns a PaginatedFilterOptionsResponse object containing the items, hasMore flag, and optional total count.
 */
export function buildPaginatedFilterOptions(
  values: string[],
  hasMore: boolean,
  totalCount?: number
): PaginatedFilterOptionsResponse {
  return {
    items: values
      .map(value => ({
        label: value,
        value
      }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    hasMore,
    ...(totalCount !== undefined ? { totalCount } : {})
  }
}
