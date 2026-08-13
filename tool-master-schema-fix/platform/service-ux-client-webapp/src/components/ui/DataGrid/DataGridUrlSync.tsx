import type { BaseUrlState } from '@/src/stores/GridStore'
import type { ValidRoutePath } from '@/src/types/router'

/**
 * URL synchronization configuration for DataGrid
 * When provided, enables automatic bidirectional sync between URL params and store state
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
   * The URL state from TanStack Router useSearch.
   *
   * Important route-transition pattern:
   * If the grid component can remain mounted while navigating to child routes
   * (for example, drawers or detail routes rendered in parallel), avoid passing
   * a strictly scoped `useSearch({ from: ... })` result directly.
   * During transition frames that can throw an active-match invariant before
   * unmount. Prefer `useSearch({ strict: false })` and conditionally enable
   * urlSync only when the current pathname matches routePattern.
   */
  urlState: Partial<TUrlState>

  /**
   * Optional route params that must match for URL updates
   * Example: { contractId: '123' } ensures URL only updates when on that specific contract
   */
  routeParams?: Record<string, string>
}
