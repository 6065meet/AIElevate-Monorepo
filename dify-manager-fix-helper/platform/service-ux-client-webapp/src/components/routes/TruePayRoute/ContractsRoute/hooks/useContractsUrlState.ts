import { useNavigate, useSearch } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { contractsSearchSchema } from '@/src/components/routes/TruePayRoute/ContractsRoute/schemas'
import type { ContractsStore } from '@/src/stores/ContractsStore'
import { ENABLED_FILTERS } from '@/src/stores/ContractsStore'
import {
  type ContractsUrlState,
  cleanUrlParams,
  getVisibleFiltersFromUrlState,
  sortModelToUrlParams
} from '../urlStateUtils'

/**
 * Hook to manage URL state synchronization for ContractsRoute
 */
export function useContractsUrlState({
  contractsStore
}: {
  contractsStore: ContractsStore
}) {
  const navigate = useNavigate()
  const unsafeSearch = useSearch({ strict: false })
  const initialLoadRef = useRef(true)
  const updatingFromStoreRef = useRef(false)
  const [isInitialized, setIsInitialized] = useState(false)

  const unsafeSearchResults = contractsSearchSchema.safeParse(unsafeSearch)
  const search = unsafeSearchResults.success ? unsafeSearchResults.data : {}

  // Update URL when store state changes
  const updateUrl = useCallback(() => {
    if (updatingFromStoreRef.current) return

    const storeState = contractsStore.urlState
    const sortParams = sortModelToUrlParams(contractsStore.sortModel || null)

    const urlParams: ContractsUrlState = {
      ...storeState,
      ...sortParams
    }

    // Clean undefined values for cleaner URLs
    const cleanedParams = cleanUrlParams(urlParams)

    updatingFromStoreRef.current = true
    navigate({
      // biome-ignore lint/suspicious/noExplicitAny: Navigate expects specific search type but cleanedParams is a generic object from URL cleaning utility
      search: cleanedParams as any,
      replace: true // Use replace to avoid adding to browser history for state updates
    }).finally(() => {
      updatingFromStoreRef.current = false
    })
  }, [contractsStore, navigate])

  // Apply URL state to store on initial load
  useEffect(() => {
    if (initialLoadRef.current) {
      initialLoadRef.current = false

      // Check if URL has any meaningful parameters
      // Only check enabled filters
      const hasUrlState = !!(
        search.page ||
        search.pageSize ||
        search.search ||
        search.sort ||
        search.sortOrder ||
        (ENABLED_FILTERS.payer && search.payers && search.payers.length > 0) ||
        (ENABLED_FILTERS.organizationIds &&
          search.organizations &&
          search.organizations.length > 0) ||
        (ENABLED_FILTERS.status &&
          search.statuses &&
          search.statuses.length > 0)
      )

      if (hasUrlState) {
        // URL has state - apply it to store
        const urlState = {
          page: search.page,
          pageSize: search.pageSize,
          search: search.search,
          sort: search.sort,
          sortOrder: search.sortOrder,
          payers: ENABLED_FILTERS.payer ? search.payers || [] : [],
          organizations: ENABLED_FILTERS.organizationIds
            ? search.organizations || []
            : [],
          statuses: ENABLED_FILTERS.status
            ? ((search.statuses || []) as ContractDomain.ContractStatusEnum[])
            : [],
          // Determine which filters should be visible based on URL values
          visibleFiltersOverride: getVisibleFiltersFromUrlState(search)
        }

        // Apply URL state to store
        // Type assertion is safe because we're casting sort to the correct type above
        contractsStore.applyUrlState(urlState)
      } else {
        // URL is empty - populate it with current store state
        // Use a small timeout to ensure store is fully initialized
        setTimeout(() => {
          updateUrl()
        }, 50)
      }

      setIsInitialized(true)
    }
  }, [contractsStore, search, updateUrl])

  // Watch for store changes and update URL (only after initialization)
  useEffect(() => {
    // Skip initial load and wait for initialization
    if (!isInitialized) return

    const timeoutId = setTimeout(() => {
      updateUrl()
    }, 100) // Small debounce to avoid rapid URL updates

    return () => clearTimeout(timeoutId)
  }, [
    // Dependencies that should trigger URL updates
    isInitialized,
    contractsStore.currentPage,
    contractsStore.pageSize,
    contractsStore.search,
    contractsStore.sortModel,
    // Only watch enabled filters
    ...(ENABLED_FILTERS.payer ? [contractsStore.selectedPayers] : []),
    ...(ENABLED_FILTERS.organizationIds
      ? [contractsStore.selectedOrganizationIds]
      : []),
    ...(ENABLED_FILTERS.status ? [contractsStore.selectedStatuses] : []),
    updateUrl
  ])

  return {
    updateUrl
  }
}
