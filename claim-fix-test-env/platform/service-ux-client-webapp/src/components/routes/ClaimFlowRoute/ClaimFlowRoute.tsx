import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import type { AgGridReact } from 'ag-grid-react'
import { observer } from 'mobx-react-lite'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { isDefined } from '@/library-common-resources/utils/predicates'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import type { ClaimSummaryEntity } from '@/src/entities/ClaimSummaryEntity'
import type { FileItemType } from '@/src/entities/types'
import { useNotImplemented } from '@/src/hooks/useNotImplemented'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { getDebugLogger } from '@/src/libs/logger'
import { useGetClaimByIdQuery } from '@/src/queries/useGetClaimByIdQuery'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { isOnClaimFlowRoute } from '@/src/utils/routeHelpers'
import ClaimDetailsModal from './ClaimDetailsModal'
import type { PrintTabEnum } from './ClaimDetailsRecommendationPrint'
import ClaimDetailsRecommendationPrint from './ClaimDetailsRecommendationPrint'
import {
  ClaimStatusRenderer,
  ClaimSummaryTable,
  ClaimSummaryTableFilters,
  ClaimSummaryTableHeader
} from './components'
import {
  useClaimFlowUrlState,
  useClaimNavigation,
  useClaimSummaryTableData
} from './hooks'
import { defaultTab, isValidTab, type ValidTab } from './tabs'

// Export for backward compatibility
export { ClaimStatusRenderer }

export default observer(() => {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const params = useParams({ strict: false })
  const { print } = useSearch({ strict: false })
  const currentSearchParams = useSearch({ strict: false })
  const logger = getDebugLogger(true)
  const SHOW_EXPORT_CSV_BUTTON = true
  // Extract id and tab from params, with fallback for backwards compatibility
  const id = params.id || undefined
  const whichTab = params.tab || undefined
  const currentTab = isValidTab(whichTab) ? whichTab : defaultTab

  // Redirect to correct URL if invalid tab is detected
  useEffect(() => {
    // Don't interfere with navigation to non-claim-flow routes
    if (!isOnClaimFlowRoute()) {
      return
    }

    if (id && whichTab && !isValidTab(whichTab)) {
      const printParam = typeof print === 'boolean' ? print : undefined
      // Invalid tab detected, redirect to overview tab without the invalid tab in URL
      navigate({
        to: ROUTES.CLAIM_FLOW,
        params: { id },
        search: { ...currentSearchParams, print: printParam },
        replace: true // Use replace to avoid adding to browser history
      })
    }
  }, [id, whichTab, print, navigate, currentSearchParams])

  const { claimFlowStore } = useStores()
  const { handleNotImplemented } = useNotImplemented()

  // Initialize URL state management
  useClaimFlowUrlState({ claimFlowStore })

  // Clear search when component unmounts to prevent persistence across navigation
  useEffect(() => {
    return () => {
      claimFlowStore.setSearch(undefined)
      claimFlowStore.setSearchInput(undefined)
    }
  }, [claimFlowStore])

  const [isClaimsDetailsOpen, setIsClaimsDetailsOpen] = useState(false)
  const [selectedClaim, setSelectedClaim] = useState<ClaimSummaryEntity | null>(
    null
  )
  const [hasClaimsDetailBeenOpened, setHasClaimsDetailBeenOpened] =
    useState(false)
  const gridRef = useRef<AgGridReact<ClaimSummaryEntity>>(null)
  const isClosingModalRef = useRef(false)

  // Use the new hooks
  const {
    claimsQuery,
    handlePageChange,
    handlePageSizeChange,
    handleSearchChange
  } = useClaimSummaryTableData({ claimFlowStore })

  // Memoize organizationIds to prevent unnecessary re-renders of filters
  // This prevents autocomplete from refetching when other filters change
  const organizationIds = useMemo(
    () => claimFlowStore.organizationIds || [],
    [claimFlowStore.organizationIds]
  )

  // Query for individual claim if claimId is in URL
  const singleClaimQuery = useGetClaimByIdQuery({ id: id || '' }, isDefined(id))

  const handleViewDetails = useCallback(
    (claim: ClaimSummaryEntity) => {
      // Don't navigate if we're not on the claim-flow route
      if (!isOnClaimFlowRoute()) {
        return
      }

      setIsClaimsDetailsOpen(true)
      setHasClaimsDetailBeenOpened(true)
      setSelectedClaim(claim)

      // Navigate to the claim details route with the claim ID and current tab
      const printParam = typeof print === 'boolean' ? print : undefined

      // Preserve current URL search parameters
      const currentSearch = {
        ...currentSearchParams,
        print: printParam
      }

      if (currentTab && currentTab !== defaultTab) {
        navigate({
          to: ROUTES.CLAIM_FLOW_TAB,
          params: { id: claim.uniqueId, tab: currentTab },
          search: currentSearch
        })
      } else {
        navigate({
          to: ROUTES.CLAIM_FLOW,
          params: { id: claim.uniqueId },
          search: currentSearch
        })
      }
    },
    [currentTab, defaultTab, navigate, print, currentSearchParams]
  )

  const {
    pendingNavigation,
    setPendingNavigation,
    handleCycleClaim,
    canCycleClaim
  } = useClaimNavigation({
    claimFlowStore,
    claimsData: claimsQuery.data,
    onViewDetails: handleViewDetails
  })

  // Reset modal state when navigating to different claim via browser back/forward
  useEffect(() => {
    // Only reset the modal state when the id changes AND the modal is not currently open
    // This prevents the flicker when cycling through claims or changing tabs while modal is open
    if (!isClaimsDetailsOpen) {
      setHasClaimsDetailBeenOpened(false)
      setSelectedClaim(null)
    }
  }, [id, isClaimsDetailsOpen])

  // Separate effect to handle modal state cleanup when modal closes
  useEffect(() => {
    if (!isClaimsDetailsOpen && hasClaimsDetailBeenOpened) {
      setHasClaimsDetailBeenOpened(false)
      setSelectedClaim(null)
    }
  }, [isClaimsDetailsOpen, hasClaimsDetailBeenOpened])

  // Bubble error if claim cannot be loaded
  useEffect(() => {
    if (id && singleClaimQuery.error) {
      throw singleClaimQuery.error
    }
  }, [id, singleClaimQuery.error])

  // Call handleViewDetails if id is present in URL and claim is found
  useEffect(() => {
    // Don't interfere with navigation to non-claim-flow routes
    if (!isOnClaimFlowRoute()) {
      return
    }

    // Don't open modal if we're in the process of closing it or claims data is not yet available
    if (isClosingModalRef.current || !claimsQuery.data?.claims.length) {
      return
    }

    if (id && !isClaimsDetailsOpen && !hasClaimsDetailBeenOpened) {
      // First try to find the claim in the current page
      const claimFromPage = claimsQuery.data.claims.find(
        (claim: ClaimSummaryEntity) => claim.uniqueId === id
      )

      if (claimFromPage) {
        // Claim found on current page, use it
        handleViewDetails(claimFromPage)
      } else if (singleClaimQuery.data) {
        // Claim not on current page but found via single claim query
        logger.warn(
          `[ClaimFlowRoute] Claim with id ${id} not found in current page: disabling next/previous buttons.`
        )
        // Open modal without a selectedClaim summary entity since modal no longer requires it
        setIsClaimsDetailsOpen(true)
        setHasClaimsDetailBeenOpened(true)
        setSelectedClaim(null) // No summary entity needed

        // Navigate to the claim details route with the claim ID
        const printParam = typeof print === 'boolean' ? print : undefined
        const claimUniqueId: string = id
        if (currentTab && currentTab !== defaultTab) {
          navigate({
            to: ROUTES.CLAIM_FLOW_TAB,
            params: { id: claimUniqueId, tab: currentTab },
            search: { ...currentSearchParams, print: printParam }
          })
        } else {
          navigate({
            to: ROUTES.CLAIM_FLOW,
            params: { id: claimUniqueId },
            search: { ...currentSearchParams, print: printParam }
          })
        }
      }
      // Don't fall back to first claim if specific claim ID was requested
    }
    // Include singleClaimQuery.data in dependencies to handle when single claim loads
  }, [
    id,
    claimsQuery.data,
    singleClaimQuery.data,
    singleClaimQuery.error,
    isClaimsDetailsOpen,
    hasClaimsDetailBeenOpened,
    handleViewDetails,
    logger,
    navigate,
    currentTab,
    defaultTab,
    print
  ])

  const handleClaimDetailsClose = useCallback(() => {
    // Don't navigate if we're not on the claim-flow route
    if (!isOnClaimFlowRoute()) {
      return
    }

    isClosingModalRef.current = true
    setIsClaimsDetailsOpen(false)

    // Navigate back to the base claim flow route when closing the modal
    // This will remove the id from the URL, preventing the modal from reopening
    navigate({
      to: ROUTES.CLAIM_FLOW_BASE,
      search: currentSearchParams // Preserve URL state when closing modal
    })

    // Reset the flag after navigation
    setTimeout(() => {
      isClosingModalRef.current = false
    }, 100)
  }, [navigate, currentSearchParams])

  const handleTabChange = useCallback(
    (tab: ValidTab) => {
      // Don't navigate if we're not on the claim-flow route
      if (!isOnClaimFlowRoute()) {
        return
      }

      // Get the claim ID from either selectedClaim or singleClaimQuery data
      const uniqueClaimId = selectedClaim?.uniqueId || id
      if (!uniqueClaimId) return

      const printParam = typeof print === 'boolean' ? print : undefined

      // if tab is not the default, redirect to the tab
      if (tab !== defaultTab) {
        navigate({
          to: ROUTES.CLAIM_FLOW_TAB,
          params: { id: uniqueClaimId, tab },
          search: { ...currentSearchParams, print: printParam }
        })
        return
      }

      // otherwise, redirect to the "home" of the modal
      navigate({
        to: ROUTES.CLAIM_FLOW,
        params: { id: uniqueClaimId },
        search: { ...currentSearchParams, print: printParam }
      })
    },
    [
      selectedClaim?.uniqueId,
      params.id,
      print,
      navigate,
      defaultTab,
      currentSearchParams
    ]
  )

  // Handle claim selection after pagination navigation
  useEffect(() => {
    if (
      pendingNavigation &&
      claimsQuery.data?.claims &&
      !claimsQuery.isLoading
    ) {
      const { direction, targetPage } = pendingNavigation

      // Verify we're on the expected page
      if (claimFlowStore.currentPage === targetPage) {
        const claims = claimsQuery.data.claims
        if (claims.length > 0) {
          // Select first claim for next page navigation, last claim for previous page navigation
          const targetClaim =
            direction === 1 ? claims[0] : claims[claims.length - 1]
          handleViewDetails(targetClaim)
        }
        setPendingNavigation(null)
      }
    }
  }, [
    pendingNavigation,
    claimsQuery.data,
    claimsQuery.isLoading,
    claimFlowStore.currentPage,
    handleViewDetails,
    setPendingNavigation
  ])

  const handleExportCSV = useCallback(() => {
    if (gridRef.current?.api) {
      // Get all displayed columns except the actions column
      const columnsToExport = gridRef.current.api
        .getAllDisplayedColumns()
        .filter(column => column.getColId() !== 'actions')
        .map(column => column.getColId())

      const currentPage = claimFlowStore.currentPage
      const totalPages = Math.ceil(
        (claimsQuery.data?.totalCount || 0) / claimFlowStore.pageSize
      )
      const totalRows = claimsQuery.data?.totalCount || 0
      const currentDate = new Date().toISOString().split('T')[0]

      // Create a descriptive filename that indicates this is a single page export
      const fileName = `${t('routes.claimFlow.title')}_Page-${currentPage}-of-${totalPages}_${totalRows}-total-claims_${currentDate}.csv`

      gridRef.current.api.exportDataAsCsv({
        fileName,
        allColumns: false, // Only export visible columns
        onlySelected: false, // Export all rows, regardless of selection
        columnKeys: columnsToExport, // Exclude actions column
        processCellCallback: params => {
          const columnId = params.column.getColId()
          const value = params.value

          // Format Potential Revenue with proper currency formatting
          if (columnId === 'potentialAmount' && value !== null) {
            return new Intl.NumberFormat('en-US', {
              style: 'currency',
              currency: 'USD'
            }).format(value)
          }

          // Capitalize first letter for text fields (e.g., status fields)
          if (typeof value === 'string' && value.length > 0) {
            // Apply capitalization for specific columns that need it
            const columnsToCapitalize = ['claimStatus']
            if (columnsToCapitalize.includes(columnId)) {
              return (
                value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()
              )
            }
          }

          return value
        }
      })
    }
  }, [claimFlowStore.currentPage, claimFlowStore.pageSize, claimsQuery.data, t])

  const handleExport = useCallback(
    (type: FileItemType) => {
      switch (type) {
        case 'CSV':
          return handleExportCSV()
      }
      handleNotImplemented({
        feature: t(`routes.claimFlow.claim.files.types.${type}`)
      })
    },
    [handleExportCSV, handleNotImplemented, t]
  )

  // Render claim recommendation if print is true
  if (print && whichTab === 'recommendation') {
    const uniqueClaimId = selectedClaim?.uniqueId || id
    return uniqueClaimId && singleClaimQuery.data ? (
      <ClaimDetailsRecommendationPrint
        claimEntity={singleClaimQuery.data}
        printTab={whichTab as PrintTabEnum}
      />
    ) : (
      <div />
    )
  }

  // Determine if modal should be shown
  // This modal is shown when a claim is selected or when the details view is open
  // by showing it when it is selected, we can show the loading state
  const shouldShowModal =
    selectedClaim || (isClaimsDetailsOpen && singleClaimQuery.data)

  return (
    <Page
      breadcrumb={{
        label: t('routes.claimFlow.title'),
        navigation: ROUTES.CLAIM_FLOW_BASE
      }}
    >
      <PageContent className="gap-4 h-full">
        <ClaimSummaryTableHeader onExport={handleExport} />

        {/* Content */}
        <div
          className="rounded-lg flex flex-col gap-4 flex-1 screen:overflow-auto mb-8 screen:p-4 bg-white dark:bg-[#3A3A3A] dark:text-[#F5F5F5]"
          data-testid={ClaimFlowRouteSelectors.content}
          data-testid-key="main"
        >
          {/* Search and Filters */}
          <ClaimSummaryTableFilters
            organizationIds={organizationIds}
            onSearchChange={handleSearchChange}
          />

          <ClaimSummaryTable
            ref={gridRef}
            claimsQuery={claimsQuery}
            onRowClicked={handleViewDetails}
            onViewDetails={handleViewDetails}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
          />
        </div>
      </PageContent>

      {shouldShowModal && (
        <ClaimDetailsModal
          key="claim-details-modal" // Stable key to prevent remounting
          isOpen={isClaimsDetailsOpen}
          onClose={handleClaimDetailsClose}
          claimEntity={singleClaimQuery.data}
          canGoPrevious={canCycleClaim({
            claims: claimsQuery.data?.claims || [],
            selectedClaim,
            direction: -1
          })}
          canGoNext={canCycleClaim({
            claims: claimsQuery.data?.claims || [],
            selectedClaim,
            direction: 1
          })}
          onPreviousClaim={() => {
            if (!claimsQuery.data?.claims) return
            handleCycleClaim({
              claims: claimsQuery.data.claims,
              selectedClaim,
              direction: -1
            })
          }}
          onNextClaim={() => {
            if (!claimsQuery.data?.claims) return
            handleCycleClaim({
              claims: claimsQuery.data.claims,
              selectedClaim,
              direction: 1
            })
          }}
          printTab={print && whichTab ? (whichTab as PrintTabEnum) : undefined}
          initialTab={currentTab}
          onTabChange={handleTabChange}
        />
      )}
    </Page>
  )
})
