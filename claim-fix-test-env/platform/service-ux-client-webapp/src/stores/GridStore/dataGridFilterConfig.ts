import type { FilterLanguage } from './filterLanguage'

/**
 * Response type for paginated filter options
 */
export interface PaginatedFilterOptionsResponse {
  /** Array of option items for the current page */
  items: Array<{ label: string; value: string }>
  /** Whether there are more items to load */
  hasMore: boolean
}

/**
 * Type of filter to display
 */
export type FilterType =
  | 'multiSelect'
  | 'numeric'
  | 'currencyRange'
  | 'percentageRange'

/**
 * Configuration for a single filter in the DataGrid
 * @template TFilterKey - The type for the filter key (default: string)
 */
export interface DataGridFilterConfig<TFilterKey extends string = string> {
  /**
   * Unique key for the filter
   */
  filterKey: TFilterKey
  /**
   * Type of filter control to display
   * - multiSelect: BasicPicker with multiple selection (default)
   * - numeric: Input with operator dropdown for numeric comparisons
   */
  filterType?: FilterType
  /**
   * Language configuration for the filter
   * Contains labels as either pre-translated strings or callback functions
   */
  lang: FilterLanguage
  /**
   * Static options for client-side filters (e.g., code types)
   * Only used with multiSelect filterType
   */
  staticOptions?: Array<{ label: string; value: string }>
  /**
   * Function to fetch options from server for autocomplete.
   * Can return either an array of options or a PaginatedFilterOptionsResponse object.
   * When returning PaginatedFilterOptionsResponse, infinite scroll is enabled.
   * Only used with multiSelect filterType
   */
  fetchOptions?: (
    searchTerm: string,
    page?: number
  ) => Promise<
    Array<{ label: string; value: string }> | PaginatedFilterOptionsResponse
  >
}
