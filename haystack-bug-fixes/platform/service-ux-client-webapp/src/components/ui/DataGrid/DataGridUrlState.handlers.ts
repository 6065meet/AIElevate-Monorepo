import type { NavigateOptions } from '@tanstack/react-router'
import { action } from 'mobx'
import type { DataGridState } from '@/library-common-resources/types/dataGridState'
import type { BaseDataGridStore, BaseUrlState } from '@/src/stores/GridStore'
import type { ValidRoutePath } from '@/src/types/router'
import { matchesRoutePattern } from '@/src/utils/routeHelpers'

/**
 * Parameters for creating a URL change handler
 */
interface CreateUrlChangeHandlerParams<
  TEntity extends object,
  TColumnId extends string,
  TSortableColumnId extends TColumnId,
  TFilterKey extends string,
  TUrlState extends BaseUrlState<TSortableColumnId>
> {
  /**
   * The data grid store that manages state
   */
  store: BaseDataGridStore<
    TEntity,
    TColumnId,
    TSortableColumnId,
    TFilterKey,
    TUrlState
  >

  /**
   * Function to navigate to a new URL
   */
  navigate: (options: NavigateOptions) => void

  /**
   * The route pattern that this component is responsible for
   */
  routePattern: ValidRoutePath

  /**
   * Optional params that must match for the route to be considered active
   */
  routeParams?: Record<string, string>

  /**
   * Current URL state to preserve non-DataGrid parameters
   */
  currentUrlState?: Partial<TUrlState>

  /**
   * Current URL hash to preserve during navigation
   */
  currentHash?: string
}

/**
 * Creates a handler function for URL state changes from the data grid store.
 * This function is NOT memoized with useCallback, avoiding potential memory leaks
 * from storing React callback references in the store.
 *
 * The handler:
 * 1. Validates we're still on the correct route
 * 2. Converts store state to clean URL params
 * 3. Updates the URL via navigation
 *
 * @param params - Configuration for the handler
 * @returns A function that handles URL updates when store state changes
 */
export function createUrlChangeHandler<
  TEntity extends object,
  TColumnId extends string,
  TSortableColumnId extends TColumnId,
  TFilterKey extends string,
  TUrlState extends BaseUrlState<TSortableColumnId>
>(
  params: CreateUrlChangeHandlerParams<
    TEntity,
    TColumnId,
    TSortableColumnId,
    TFilterKey,
    TUrlState
  >
): (state: DataGridState<TSortableColumnId, TFilterKey>) => void {
  const {
    store,
    navigate,
    routePattern,
    routeParams,
    currentUrlState,
    currentHash
  } = params

  return action((state: DataGridState<TSortableColumnId, TFilterKey>) => {
    // Validate we're still on the correct route with matching params
    const isOnRoute = matchesRoutePattern(routePattern, routeParams)

    if (!isOnRoute) {
      // Prevent URL updates if not on the correct route or if params changed
      return
    }

    // Convert store state to clean URL params using the base store method
    const cleanUrlState = store.createCleanUrlState(state)

    // Get the set of URL keys managed by the DataGrid
    const managedKeys = store.getManagedUrlKeys()

    // Preserve any URL parameters that aren't managed by the DataGrid
    // This allows other components (like legacy mode) to coexist with grid state
    // These values are safe because they originate from TanStack Router's URL parsing,
    // which only produces URL-serializable primitives (string/number/boolean/arrays)
    const preservedParams: Record<string, unknown> = {}
    if (currentUrlState) {
      for (const key in currentUrlState) {
        // Only preserve params that are NOT managed by the DataGrid
        if (!managedKeys.has(key)) {
          const value = currentUrlState[key]
          if (value !== undefined) {
            preservedParams[key] = value
          }
        }
      }
    }

    // Merge preserved params with clean state
    const mergedUrlState = { ...preservedParams, ...cleanUrlState }

    // Update URL with new state, preserving hash if present
    navigate({
      search: mergedUrlState,
      hash: currentHash,
      replace: true
    })
  })
}
