/**
 * URL Filter Persistence Configuration
 *
 * This module provides type-safe configuration for syncing grid filters with URL search params.
 *
 * Type Safety Guarantees:
 * - Filter keys must match the store's TFilterKey union type
 * - URL parameter names must match keys defined in the TUrlState schema
 * - Sort URL keys must exist in the TUrlState type
 * - Changes to either the filter schema or URL schema will trigger TypeScript errors
 *
 * Example:
 * ```typescript
 * const config: UrlFilterPersistenceConfig<ContractChargeFilterKey, ContractStandardChargesUrlState> = {
 *   filterKeyToUrlKey: {
 *     code: 'codes',        // ✓ Both 'code' and 'codes' are valid
 *     codeType: 'codeType', // ✓ Valid mapping
 *     invalid: 'missing'    // ✗ TypeScript error: 'invalid' is not a ContractChargeFilterKey
 *     code: 'wrongKey'      // ✗ TypeScript error: 'wrongKey' is not in ContractStandardChargesUrlState
 *   },
 *   sortUrlKey: 'sort',     // ✓ 'sort' exists in URL state
 *   sortOrderUrlKey: 'sortOrder' // ✓ 'sortOrder' exists in URL state
 * }
 * ```
 */

/**
 * Configuration for URL-based filter persistence
 * When provided, filters will be synced with URL search params instead of localStorage
 *
 * @template TFilterKey - Union type of filter keys used in the store
 * @template TUrlState - Type of URL state object (inferred from Zod schema)
 */
export interface UrlFilterPersistenceConfig<
  TFilterKey extends string = string,
  TUrlState extends Record<string, unknown> = Record<string, unknown>
> {
  /**
   * Mapping from filter key (used in store) to URL search param key
   * Example: { codeType: 'codeTypes', code: 'codes' }
   *
   * Type-safe: Keys must be valid TFilterKey, values must be keys in TUrlState
   */
  filterKeyToUrlKey: {
    [K in TFilterKey]?: Extract<keyof TUrlState, string>
  }
  /**
   * URL key for sort column
   * Example: 'sort'
   *
   * Type-safe: Must be a key in TUrlState
   */
  sortUrlKey: Extract<keyof TUrlState, string>
  /**
   * URL key for sort order
   * Example: 'sortOrder'
   *
   * Type-safe: Must be a key in TUrlState
   */
  sortOrderUrlKey: Extract<keyof TUrlState, string>
}
