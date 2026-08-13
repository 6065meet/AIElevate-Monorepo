import { useNavigate, useSearch } from '@tanstack/react-router'
import { useCallback, useEffect, useRef } from 'react'
import type { ClaimFlowStore } from '@/src/stores/ClaimFlowStore'
import { isOnClaimFlowRoute } from '@/src/utils/routeHelpers'
import type { ClaimFlowUrlState } from '../urlStateUtils'
import {
  cleanUrlParams,
  dateRangeToUrlParams,
  getVisibleFiltersFromUrlState,
  sortModelToUrlParams,
  urlParamsToDateRange
} from '../urlStateUtils'

/**
 * Hook to manage URL state synchronization for ClaimFlowRoute
 */
export function useClaimFlowUrlState({
  claimFlowStore
}: {
  claimFlowStore: ClaimFlowStore
}) {
  const navigate = useNavigate()
  // Safe: with strict:false TanStack returns the union of every route's search
  // params, erasing which route validated them. This hook only runs on claim
  // flow routes (guarded by isOnClaimFlowRoute below), whose search params are
  // parsed by claimFlowSearchSchema, so narrowing to ClaimFlowUrlState is
  // sound; a `from`-scoped useSearch would throw when the hook is mounted
  // outside a single specific route id.
  const search = useSearch({ strict: false }) as ClaimFlowUrlState
  const initialLoadRef = useRef(true)
  const updatingFromStoreRef = useRef(false)

  // Update URL when store state changes
  const updateUrl = useCallback(() => {
    if (updatingFromStoreRef.current) return

    // Only sync URL state when we're on the claim-flow route
    if (!isOnClaimFlowRoute()) {
      return
    }

    const storeState = claimFlowStore.urlState
    const dateParams = dateRangeToUrlParams(storeState.lastUpdatedRange || null)
    const sortParams = sortModelToUrlParams(claimFlowStore.sortModel || null)

    const urlParams: ClaimFlowUrlState = {
      ...storeState,
      ...dateParams,
      ...sortParams,
      potentialRevenueRange: storeState.potentialRevenueRange || undefined,
      // Preserve print parameter from current URL if present
      print: search.print
    }

    // Clean undefined values for cleaner URLs
    const cleanedParams = cleanUrlParams(urlParams)

    updatingFromStoreRef.current = true
    navigate({
      // Safe: navigate() here is not scoped to a route (`from`/`to` omitted so
      // the hook works from any claim flow route), which makes TanStack type
      // `search` against the whole route tree instead of claimFlowSearchSchema.
      // The params were built from ClaimFlowUrlState, so the shape is valid for
      // the claim flow routes this runs on (guarded by isOnClaimFlowRoute).
      search: cleanedParams as unknown as Parameters<
        typeof navigate
      >[0]['search'],
      replace: true // Use replace to avoid adding to browser history for state updates
    }).finally(() => {
      updatingFromStoreRef.current = false
    })
  }, [claimFlowStore, navigate, search.print])

  // Apply URL state to store on initial load
  useEffect(() => {
    if (initialLoadRef.current) {
      initialLoadRef.current = false

      // Only initialize URL state when we're on the claim-flow route
      if (!isOnClaimFlowRoute()) {
        return
      }

      // Check if URL has any meaningful parameters (excluding print which is not part of state)
      const hasUrlState = !!(
        search.page ||
        search.pageSize ||
        search.sort ||
        search.sortOrder ||
        (search.patientNames && search.patientNames.length > 0) ||
        (search.claimIds && search.claimIds.length > 0) ||
        (search.patientIds && search.patientIds.length > 0) ||
        (search.payers && search.payers.length > 0) ||
        (search.claimStatuses && search.claimStatuses.length > 0) ||
        (search.encounterIds && search.encounterIds.length > 0) ||
        (search.denialCodes && search.denialCodes.length > 0) ||
        search.lastUpdatedFrom ||
        search.lastUpdatedTo ||
        search.potentialRevenueRange
      )

      if (hasUrlState) {
        // URL has state - apply it to store
        const urlState = {
          page: search.page,
          pageSize: search.pageSize,
          sort: search.sort,
          sortOrder: search.sortOrder,
          patientNames: search.patientNames || [],
          claimIds: search.claimIds || [],
          patientIds: search.patientIds || [],
          payers: search.payers || [],
          claimStatuses: search.claimStatuses || [],
          encounterIds: search.encounterIds || [],
          denialCodes: search.denialCodes || [],
          lastUpdatedRange: urlParamsToDateRange(
            search.lastUpdatedFrom,
            search.lastUpdatedTo
          ),
          potentialRevenueRange: search.potentialRevenueRange || null,
          // Determine which filters should be visible based on URL values
          visibleFiltersOverride: getVisibleFiltersFromUrlState(search)
        }

        // Apply URL state to store
        claimFlowStore.applyUrlState(urlState)
      } else {
        // URL is empty - populate it with current store state
        // Use a small timeout to ensure store is fully initialized
        setTimeout(() => {
          updateUrl()
        }, 50)
      }
    }
  }, [claimFlowStore, search, updateUrl])

  // Watch for store changes and update URL
  useEffect(() => {
    // Skip initial load
    if (initialLoadRef.current) return

    // Only sync URL state when we're on the claim-flow route
    if (!isOnClaimFlowRoute()) {
      return
    }

    const timeoutId = setTimeout(() => {
      // Double-check we're still on the claim-flow route before updating
      // This prevents race conditions when navigating away
      if (isOnClaimFlowRoute()) {
        updateUrl()
      }
    }, 100) // Small debounce to avoid rapid URL updates

    return () => clearTimeout(timeoutId)
  }, [
    // Dependencies that should trigger URL updates
    claimFlowStore.currentPage,
    claimFlowStore.pageSize,
    claimFlowStore.sortModel,
    claimFlowStore.selectedPatientNames,
    claimFlowStore.selectedClaimIds,
    claimFlowStore.selectedPatientIds,
    claimFlowStore.selectedPayers,
    claimFlowStore.selectedClaimStatuses,
    claimFlowStore.selectedEncounterIds,
    claimFlowStore.selectedDenialCodes,
    claimFlowStore.selectedLastUpdatedRange,
    claimFlowStore.selectedPotentialRevenueRange,
    updateUrl
  ])

  return {
    updateUrl
  }
}
