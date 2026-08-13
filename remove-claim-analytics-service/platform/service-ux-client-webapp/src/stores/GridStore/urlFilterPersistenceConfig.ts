/**
 * Configuration for URL-based filter persistence
 * When provided, filters will be synced with URL search params instead of localStorage
 */
export interface UrlFilterPersistenceConfig {
  /**
   * Mapping from filter key (used in store) to URL search param key
   * Example: { codeType: 'codeTypes', code: 'codes' }
   */
  filterKeyToUrlKey: Record<string, string>
  /**
   * URL key for sort column
   * Example: 'sort'
   */
  sortUrlKey: string
  /**
   * URL key for sort order
   * Example: 'sortOrder'
   */
  sortOrderUrlKey: string
}
