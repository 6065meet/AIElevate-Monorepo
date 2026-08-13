import type { RangeValue } from '@react-types/shared'
import { useCallback, useEffect, useState } from 'react'
import type { DateValue } from 'react-aria-components'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import type { DateRange } from '@/library-common-resources/validators/utils/dates'
import { useEnvironment, useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { dateValueDateToISODateString } from '@/src/libs/helpers/dates'
import { getDebugLogger } from '@/src/libs/logger'
import { useGetClaimsQuery } from '@/src/queries/useGetClaimsQuery'
import type { ClaimFlowStore } from '@/src/stores/ClaimFlowStore'

export interface UseClaimTableDataProps {
  claimFlowStore: ClaimFlowStore
}

/**
 * Converts a date range value to the DateRange schema format
 */
function convertDateRangeToSchema(
  dateRange: RangeValue<DateValue> | null
): DateRange | undefined {
  if (!dateRange || !dateRange.start || !dateRange.end) {
    return undefined
  }

  return {
    start: dateValueDateToISODateString(dateRange.start),
    end: dateValueDateToISODateString(dateRange.end)
  }
}

/**
 * Converts the claim flow store filters to the ClaimFilter[] schema format
 */
function convertFiltersToSchema(
  claimFlowStore: ClaimFlowStore
): ClaimDomain.ClaimFilter[] {
  const filters: ClaimDomain.ClaimFilter[] = []

  // Convert terms filters
  const termsFilters = [
    {
      field: 'patientName' as const,
      values: claimFlowStore.selectedPatientNames
    },
    {
      field: 'id' as const,
      values: claimFlowStore.selectedClaimIds
    },
    {
      field: 'patientId' as const,
      values: claimFlowStore.selectedPatientIds
    },
    {
      field: 'payer' as const,
      values: claimFlowStore.selectedPayers
    },
    {
      field: 'claimStatus' as const,
      values: claimFlowStore.selectedClaimStatuses
    },
    {
      field: 'encounterId' as const,
      values: claimFlowStore.selectedEncounterIds
    },
    {
      field: 'denialCodes' as const,
      values: claimFlowStore.selectedDenialCodes
    }
  ]

  // Add terms filters that have values
  termsFilters.forEach(({ field, values }) => {
    if (values.length > 0) {
      filters.push({
        type: 'TERMS',
        field,
        values
      })
    }
  })

  // Add range filters
  if (claimFlowStore.selectedPotentialRevenueRange) {
    const rangeFilter = convertPotentialRevenueRangeToFilter(
      claimFlowStore.selectedPotentialRevenueRange
    )
    if (rangeFilter) {
      filters.push(rangeFilter)
    }
  }

  return filters
}

/**
 * Converts a potential revenue range string to a ClaimRangeFilter
 */
function convertPotentialRevenueRangeToFilter(
  range: string
): ClaimDomain.ClaimFilter | null {
  const rangeMap: Record<string, { gte_value?: number; lte_value?: number }> = {
    '0-10k': { gte_value: 0, lte_value: 10000 },
    '10k-50k': { gte_value: 10000, lte_value: 50000 },
    '50k-100k': { gte_value: 50000, lte_value: 100000 },
    '100k-500k': { gte_value: 100000, lte_value: 500000 },
    '500k+': { gte_value: 500000 }
  }

  const rangeValues = rangeMap[range]
  if (!rangeValues) {
    return null
  }

  return {
    type: 'RANGE',
    field: 'potentialAmount',
    ...rangeValues
  }
}

export const useClaimSummaryTableData = ({
  claimFlowStore
}: UseClaimTableDataProps) => {
  const { t } = useTypedI18n()
  const environment = useEnvironment()
  const { organizationsStore } = useStores()
  const { toast } = useToast()
  const logger = getDebugLogger(true)
  const [hasShownClaimsError, setHasShownClaimsError] = useState(false)

  // Get current searchAfter value from pagination history
  const currentSearchAfter =
    claimFlowStore.paginationHistory[claimFlowStore.currentPage - 1]
      ?.searchAfter

  const toQuerySort = (
    sortModel: typeof claimFlowStore.sortModel
  ): ClaimDomain.ClaimListRequest['sort'] => {
    if (!sortModel) return undefined

    return {
      // The store's sort field spans all ClaimSummaryEntity keys while the API
      // only accepts its sortable-field enum; validate through the shared
      // typeguard (same pattern as ClaimSummaryTable) instead of asserting.
      field: ClaimDomain.typeguards.ensureClaimSortField(sortModel.field),
      order: sortModel.direction
    }
  }

  // Convert filters to the new schema format
  const claimFilters = convertFiltersToSchema(claimFlowStore)
  const dateRange = convertDateRangeToSchema(
    claimFlowStore.selectedLastUpdatedRange
  )

  // Query for claims data with server-side pagination and sorting
  const claimsQuery = useGetClaimsQuery(
    {
      pageSize: claimFlowStore.pageSize,
      sort: toQuerySort(claimFlowStore.sortModel),
      search: claimFlowStore.search || undefined,
      searchAfter: currentSearchAfter,
      organizationIds: claimFlowStore.organizationIds,
      dateRange,
      claimFilters: claimFilters.length > 0 ? claimFilters : undefined
    },
    organizationsStore.hasOrganizationLoadCompleted
  )

  // Keep store totalCount in sync with the latest query result so exportCsv can use it
  useEffect(() => {
    if (claimsQuery.data?.totalCount !== undefined) {
      claimFlowStore.setTotalCount(claimsQuery.data.totalCount)
    }
  }, [claimsQuery.data?.totalCount, claimFlowStore])

  // Handle claims query errors
  useEffect(() => {
    if (claimsQuery.error && !hasShownClaimsError) {
      // Log error details but do not bubble error up to avoid hanging the page up
      logger.error(
        '[ClaimFlowRoute] Could not fetch claims data:',
        claimsQuery.error
      )
      toast({
        title: t('routes.claimFlow.1.errorToast.title'),
        description: t('routes.claimFlow.1.errorToast.description'),
        variant: 'destructive'
      })
      // Clear sort modal in the chance that it was causing the initial issue
      claimFlowStore.clearSortModel()
      logger.warn(
        '[ClaimFlowRoute] Cleared column sort order in case that was the cause for the error above'
      )
      setHasShownClaimsError(true)
    }
  }, [claimsQuery.error, logger, toast, t, hasShownClaimsError, claimFlowStore])

  // Debounced search effect - update search term after user stops typing
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (claimFlowStore.search !== claimFlowStore.searchInput) {
        claimFlowStore.setSearch(claimFlowStore.searchInput)
      }
    }, environment.config.SEARCH_DEBOUNCE_DELAY_MS) // Use configurable debounce delay

    return () => clearTimeout(timeoutId)
  }, [
    claimFlowStore.searchInput,
    claimFlowStore.search,
    environment.config.SEARCH_DEBOUNCE_DELAY_MS,
    claimFlowStore
  ])

  // Handle pagination changes via the custom pager
  const handlePageChange = useCallback(
    (newPage: number) => {
      claimFlowStore.handleNextOrBackClick(newPage, claimsQuery.data)
    },
    [claimFlowStore, claimsQuery.data]
  )

  const handlePageSizeChange = useCallback(
    (newPageSize: number) => {
      claimFlowStore.updatePageSize(newPageSize)
    },
    [claimFlowStore]
  )

  // Handle search changes with debouncing
  const handleSearchChange = useCallback(
    (newSearch: string) => {
      claimFlowStore.setSearchInput(newSearch)
      // The actual search will be updated by the debounced effect
    },
    [claimFlowStore]
  )

  return {
    claimsQuery,
    handlePageChange,
    handlePageSizeChange,
    handleSearchChange
  }
}
