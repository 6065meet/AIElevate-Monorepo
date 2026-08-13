import type { FilterLanguage } from './filterLanguage'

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
   * Language configuration for the filter
   * Contains labels as either pre-translated strings or callback functions
   */
  lang: FilterLanguage
  /**
   * Static options for client-side filters (e.g., code types)
   */
  staticOptions?: Array<{ label: string; value: string }>
  /**
   * Function to fetch options from server for autocomplete
   */
  fetchOptions?: (
    searchTerm: string
  ) => Promise<Array<{ label: string; value: string }>>
}
