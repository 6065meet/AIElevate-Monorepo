import type { UseQueryResult } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import type {
  ColDef,
  ColumnVisibleEvent,
  ICellRendererParams,
  RowClickedEvent
} from 'ag-grid-community'
import type { AgGridReact } from 'ag-grid-react'
import { observer } from 'mobx-react-lite'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { DisplayValue, Skeleton } from '@/service-design-system'
import { DataGridSkeleton } from '@/src/components/ui/DataGrid/DataGridSkeleton'
import EdiDownload from '@/src/components/ui/EdiDownload'
import FancyDataTable from '@/src/components/ui/FancyDataTable'
import type {
  ClaimSummaryEntitiesResponse,
  ClaimSummaryEntity
} from '@/src/entities/ClaimSummaryEntity'
import type { GeneratedFileItem } from '@/src/entities/types'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ID_COLUMN_PROPS } from '@/src/utils/agGridCellTextMode'
import ClaimFlowColumnVisibilityAndOrderMenu from '../ClaimFlowColumnVisibilityAndOrderMenu'
import PatientIdDisplay from '../PatientIdDisplay'
import { ClaimActionsMenu } from './ClaimActionsMenu'
import { ClaimStatusRenderer } from './ClaimStatusRenderer'
import { DenialCodesCell } from './DenialCodesCell'
import { PotentialRevenueCell } from './PotentialRevenueCell'

// Set to false to disable filtering of hidden columns (those filters will be auto-hidden and cleared when the column is hidden)
const ALLOW_FILTER_OF_HIDDEN_COLUMNS = false

interface ClaimSummaryTableProps {
  claimsQuery: UseQueryResult<ClaimSummaryEntitiesResponse, Error>
  isLoading?: boolean
  onRowClicked: (claim: ClaimSummaryEntity) => void
  onViewDetails: (claim: ClaimSummaryEntity) => void
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
  ref?: React.Ref<AgGridReact<ClaimSummaryEntity>>
}

export const ClaimSummaryTable = observer(
  ({
    claimsQuery,
    isLoading: isOrgsLoading,
    onRowClicked,
    onViewDetails,
    onPageChange,
    onPageSizeChange,
    ref
  }: ClaimSummaryTableProps) => {
    const { t } = useTypedI18n()
    const { toast } = useToast()
    const router = useRouter()
    const { claimFlowStore } = useStores()
    const internalGridRef = useRef<AgGridReact<ClaimSummaryEntity>>(null)
    const { data, isLoading } = claimsQuery
    const totalCount = data?.totalCount || 0
    const claims = data?.claims || []

    const [ediForDownload, setEdiForDownload] =
      useState<GeneratedFileItem | null>(null)
    const handleDownloadEDI = useCallback((claim: ClaimSummaryEntity) => {
      setEdiForDownload(claim.ediFile)
    }, [])
    const ediDownload = ediForDownload ? (
      <EdiDownload edi={ediForDownload} setEdiForDownload={setEdiForDownload} />
    ) : null
    const handleShareLink = useCallback(
      (claim: ClaimSummaryEntity) => {
        // Create a deep link to this specific claim using TanStack Router
        const location = router.buildLocation({
          to: '/claim-flow/1/$id',
          params: { id: claim.uniqueId }
        })
        const claimLink = `${window.location.origin}${location.href}`

        navigator.clipboard
          .writeText(claimLink)
          .then(() => {
            toast({
              title: t('routes.claimFlow.1.shareLink.successToast.title'),
              description: t(
                'routes.claimFlow.1.shareLink.successToast.description'
              ),
              variant: 'success'
            })
          })
          .catch(() => {
            toast({
              title: t('routes.claimFlow.1.shareLink.errorToast.title'),
              description: t(
                'routes.claimFlow.1.shareLink.errorToast.description'
              ),
              variant: 'destructive'
            })
          })
      },
      [toast, t]
    )
    // Use the passed ref if it's a RefObject, otherwise use our internal ref
    const gridRef = ref && 'current' in ref ? ref : internalGridRef

    // Initialize the store's column definitions
    useEffect(() => {
      const initialColDefs: ColDef<ClaimSummaryEntity>[] = [
        {
          field: 'potentialAmount',
          minWidth: 170,
          flex: 3,
          headerName: t('routes.claimFlow.1.columns.potentialAmount'),
          cellRenderer: PotentialRevenueCell
        },
        {
          field: 'encounterId',
          width: 140,
          headerName: t('routes.claimFlow.1.columns.encounterId'),
          ...ID_COLUMN_PROPS
        },
        {
          field: 'id',
          width: 120,
          headerName: t('routes.claimFlow.1.columns.claimId'),
          ...ID_COLUMN_PROPS
        },
        {
          field: 'patientName',
          minWidth: 100,
          flex: 10,
          headerName: t('routes.claimFlow.1.columns.patientName'),
          sortable: true
        },
        {
          field: 'patientId',
          minWidth: 120,
          flex: 5,
          headerName: t('routes.claimFlow.1.columns.patientId'),
          ...ID_COLUMN_PROPS,
          cellRenderer: (params: { data?: ClaimSummaryEntity }) => (
            <PatientIdDisplay value={params.data?.patientId} />
          )
        },
        {
          field: 'payer',
          minWidth: 100,
          flex: 10,
          headerName: t('routes.claimFlow.1.columns.payer'),
          sortable: true
        },
        {
          field: 'lastUpdated',
          width: 140,
          headerName: t('routes.claimFlow.1.columns.lastUpdated'),
          sortable: true,
          cellRenderer: (params: { data?: ClaimSummaryEntity }) => {
            return (
              params?.data?.lastUpdatedDisplay ?? <DisplayValue name="date" />
            )
          }
        },
        {
          field: 'claimStatus',
          width: 135,
          headerName: t('routes.claimFlow.1.columns.claimStatus'),
          sortable: true,
          cellRenderer: (params: {
            data?: ClaimSummaryEntity
            className?: string
          }) => {
            if (!params?.data?.claimStatus) return null
            return (
              <ClaimStatusRenderer
                claimStatus={params?.data?.claimStatus}
                className={params?.className}
              />
            )
          }
        },
        {
          field: 'denialCodes',
          minWidth: 200,
          flex: 8,
          headerName: t('routes.claimFlow.1.columns.denialCodes'),
          sortable: false,
          cellRenderer: DenialCodesCell
        },
        {
          colId: 'actions',
          minWidth: 60,
          flex: 1,
          headerName: '', // No header name - just the hamburger menu
          headerComponent: () => (
            <ClaimFlowColumnVisibilityAndOrderMenu gridRef={gridRef} />
          ),
          cellRenderer: (params: ICellRendererParams<ClaimSummaryEntity>) => (
            <ClaimActionsMenu
              params={params}
              onViewDetails={onViewDetails}
              onShareLink={handleShareLink}
              onDownloadEDI={handleDownloadEDI}
            />
          ),
          sortable: false,
          filter: false,
          resizable: false
        }
      ]

      // Set the column definitions in the store - this will automatically apply
      // both column order/visibility and sort state from localStorage
      claimFlowStore.setColDefs(initialColDefs)
    }, [t, claimFlowStore, onViewDetails, handleShareLink, handleDownloadEDI])

    const handleSortChanged = useCallback(() => {
      // Handle sorting changes - restrict to single column sorting
      if (!gridRef.current?.api) return

      const sortModel = gridRef.current.api
        .getColumnState()
        .filter(
          col =>
            isDefined(col.sort) &&
            isDefined(col.colId) &&
            col.colId !== 'actions'
        )
        .sort((a, b) => (a.sortIndex || 0) - (b.sortIndex || 0))

      const firstOrNull = sortModel.length ? sortModel[0] : null
      // No sorting applied - clearing sort model
      if (
        !firstOrNull ||
        !isDefined(firstOrNull.sort) ||
        !isDefined(firstOrNull.colId)
      ) {
        claimFlowStore.clearSortModel()
        return
      }

      // apply sorting
      claimFlowStore.updateSortModel(
        ClaimDomain.typeguards.ensureClaimSortField(firstOrNull.colId),
        ClaimDomain.typeguards.ensureClaimSortOrder(firstOrNull.sort)
      )
    }, [claimFlowStore])

    const handleRowClicked = useCallback(
      (event: RowClickedEvent<ClaimSummaryEntity>) => {
        const claimEntity = event.data
        if (claimEntity) {
          onRowClicked(claimEntity)
        }
      },
      [onRowClicked]
    )

    const handleColumnVisible = useCallback(
      (event: ColumnVisibleEvent) => {
        const columnId = event.column?.getColId()

        if (
          ALLOW_FILTER_OF_HIDDEN_COLUMNS ||
          event.visible === true ||
          !columnId
        )
          return

        // When the column is hidden, clear the corresponding filter
        // and uncheck it in the filter dropdown menu
        switch (columnId) {
          case 'id':
            claimFlowStore.setSelectedClaimIds([])
            claimFlowStore.setFilterVisibility('id', false)
            break
          case 'payer':
            claimFlowStore.setSelectedPayers([])
            claimFlowStore.setFilterVisibility('payer', false)
            break
          case 'patientName':
            claimFlowStore.setSelectedPatientNames([])
            claimFlowStore.setFilterVisibility('patientName', false)
            break
          case 'patientId':
            claimFlowStore.setSelectedPatientIds([])
            claimFlowStore.setFilterVisibility('patientId', false)
            break
          case 'claimStatus':
            claimFlowStore.setSelectedClaimStatuses([])
            claimFlowStore.setFilterVisibility('claimStatus', false)
            break
          case 'lastUpdated':
            claimFlowStore.setSelectedLastUpdatedRange(null)
            claimFlowStore.setFilterVisibility('lastUpdated', false)
            break
          case 'encounterId':
            claimFlowStore.setSelectedEncounterIds([])
            claimFlowStore.setFilterVisibility('encounterId', false)
            break
          case 'potentialAmount':
            claimFlowStore.setSelectedPotentialRevenueRange(null)
            claimFlowStore.setFilterVisibility('potentialRevenue', false)
            break
          default:
            break
        }
      },
      [claimFlowStore]
    )

    const totalPages = Math.ceil(totalCount / claimFlowStore.pageSize)

    return (
      <div
        className="flex-1 screen:overflow-auto"
        data-testid={ClaimFlowRouteSelectors.table}
        data-testid-key="container"
      >
        {ediDownload}
        {isOrgsLoading ? (
          <div className="flex flex-col gap-2">
            <DataGridSkeleton />
            <Skeleton className="h-10 w-full rounded-md" />
          </div>
        ) : (
          <FancyDataTable<ClaimSummaryEntity>
            ref={gridRef}
            rowData={claims}
            columnDefs={claimFlowStore.colDefs}
            loading={isLoading || (isOrgsLoading ?? false)}
            suppressRowSelection={true}
            store={claimFlowStore}
            onRowClicked={handleRowClicked}
            noRowsMessage={t('routes.claimFlow.1.noRowsOverlay.title')}
            hasActiveFilters={claimFlowStore.hasActiveFilters}
            onSortChanged={handleSortChanged}
            onColumnVisible={handleColumnVisible}
            customPager={true}
            paginationPageSize={claimFlowStore.pageSize}
            paginationPageSizeSelector={[10, 25, 50, 100, 200, 300, 400, 500]}
            pagerLabels={{
              item: 'common.labels.claim',
              items: 'common.labels.claims'
            }}
            serverSidePagination={{
              currentPage: claimFlowStore.currentPage,
              totalPages: totalPages,
              totalRows: totalCount,
              onPageChange: onPageChange,
              onPageSizeChange: onPageSizeChange
            }}
            multiSortKey="ctrl" // Require Ctrl key for multi-sort (effectively single sort)
            suppressMultiSort={true} // Disable multi-column sorting
          />
        )}
      </div>
    )
  }
)
