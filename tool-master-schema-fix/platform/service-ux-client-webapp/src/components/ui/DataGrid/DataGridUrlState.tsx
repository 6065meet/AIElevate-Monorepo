import { useLocation, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import type { BaseDataGridStore, BaseUrlState } from '@/src/stores/GridStore'
import type { ValidRoutePath } from '@/src/types/router'
import { createUrlChangeHandler } from './DataGridUrlState.handlers'

/**
 * Props for the DataGridUrlState component
 */
interface DataGridUrlStateProps<
  TEntity extends object,
  TUrlState extends BaseUrlState<TSortableColumnId>,
  TColumnId extends string,
  TSortableColumnId extends TColumnId,
  TFilterKey extends string,
  TRoutePattern extends ValidRoutePath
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
   * The route pattern that this component is responsible for
   * Used to prevent URL updates when navigating away from the route
   */
  routePattern: TRoutePattern

  /**
   * The URL state from the route's useSearch hook
   */
  urlState: Partial<TUrlState>

  /**
   * Optional params that must match for the route to be considered active
   * Example: { contractId: '123' } ensures URL only updates when on that specific contract
   */
  routeParams?: Record<string, string>
}

/**
 * Generic component for synchronizing DataGrid state with URL parameters
 * This component renders no UI but handles the bidirectional sync between:
 * - URL search params (source of truth)
 * - BaseDataGridStore state (reactive state for the grid)
 *
 * Key responsibilities:
 * 1. Applies URL state to store when URL changes
 * 2. Updates URL when store state changes (via store's internal callbacks)
 * 3. Prevents URL updates when navigating away from the route
 *
 * @example
 * ```tsx
 * <DataGridUrlState
 *   store={contractChargesStore}
 *   urlState={urlState}
 *   routePattern={'/true-pay/contract-details/$contractId/standard-charges'}
 *   routeParams={{ contractId }}
 * />
 * ```
 */
export function DataGridUrlState<
  TEntity extends object,
  TUrlState extends BaseUrlState<TSortableColumnId>,
  TColumnId extends string = string,
  TSortableColumnId extends TColumnId = TColumnId,
  TFilterKey extends string = string,
  TRoutePattern extends ValidRoutePath = ValidRoutePath
>({
  store,
  urlState,
  routePattern,
  routeParams
}: DataGridUrlStateProps<
  TEntity,
  TUrlState,
  TColumnId,
  TSortableColumnId,
  TFilterKey,
  TRoutePattern
>): null {
  const navigate = useNavigate()
  const location = useLocation()
  const urlStateDependency = JSON.stringify(urlState)
  const routeParamsDependency = JSON.stringify(routeParams ?? {})

  /**
   * Apply URL state to store on mount and when URL changes
   * The store will only actually update if it's the first time or if URL has state
   *
   * We create the handler inline on each effect run to avoid storing React callback
   * references in the store, which could cause memory leaks when components unmount.
   */
  useEffect(() => {
    const updateUrl = createUrlChangeHandler({
      store,
      navigate,
      routePattern,
      routeParams,
      currentUrlState: urlState,
      currentHash: location.hash
    })

    store.applyUrlState(urlState, updateUrl)
  }, [
    store,
    navigate,
    routePattern,
    location.hash,
    urlStateDependency,
    routeParamsDependency
  ])

  // This component renders nothing - it only manages the URL sync side effect
  return null
}
