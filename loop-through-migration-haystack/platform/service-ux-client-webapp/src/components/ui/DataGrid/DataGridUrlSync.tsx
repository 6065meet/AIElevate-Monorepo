import type { BaseUrlState } from '@/src/stores/GridStore'
import type { ValidRoutePath } from '@/src/types/router'

/**
 * URL synchronization configuration for DataGrid
 * When provided, enables automatic bidirectional sync between URL params and store state
 * @template TSortColumn - The sort column type from the store
 * @template TUrlState - The URL state type that extends BaseUrlState
 */

export interface DataGridUrlSync<
  TSortColumn extends string = string,
  TUrlState extends BaseUrlState<TSortColumn> = BaseUrlState<TSortColumn>
> {
  /**
   * The route pattern for URL state synchronization
   */
  routePattern: ValidRoutePath

  /**
   * The URL state from useSearch hook
   */
  urlState: Partial<TUrlState>

  /**
   * Optional route params that must match for URL updates
   * Example: { contractId: '123' } ensures URL only updates when on that specific contract
   */
  routeParams?: Record<string, string>
}
