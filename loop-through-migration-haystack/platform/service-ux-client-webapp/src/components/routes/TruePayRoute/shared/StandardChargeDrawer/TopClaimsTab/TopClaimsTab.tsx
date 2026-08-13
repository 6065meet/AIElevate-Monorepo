import type { ColDef } from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import { useMemo } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import MetricTag from '@/src/components/routes/ClaimFlowRoute/MetricTag'
import { AgGridCellContent } from '@/src/components/ui/AgGridCellContent/AgGridCellContent'
import FancyDataTable from '@/src/components/ui/FancyDataTable'
import { UndefinedValueDisplay } from '@/src/components/ui/UndefinedValueDisplay'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

// Define the shape of a top claim row
interface TopClaim {
  potentialRevenue: number
  encounterId: string
  claimId: string
  lastProcessed: string
}

// Custom cell renderer for Potential Revenue
const PotentialRevenueCell = ({ data }: { data: TopClaim }) => {
  return (
    <AgGridCellContent verticalAlignment="middle" className="scale-[85%]">
      <MetricTag
        value={data.potentialRevenue}
        currency={true}
        variant="positive"
        iconVariant="trending-up"
      />
    </AgGridCellContent>
  )
}

// Custom component to display when there are no rows
const NoRowsOverlay = () => {
  const { t } = useTypedI18n()
  return (
    <div className="h-full flex flex-col items-center justify-center">
      <h2 className="text-lg font-semibold mb-2">
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.noData.title'
        )}
      </h2>
      <p className="text-muted-foreground text-center max-w-md">
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.noData.description'
        )}
      </p>
    </div>
  )
}

export const TopClaimsTab = observer(function TopClaimsTab() {
  const { t } = useTypedI18n()

  // Mock data - empty array since backend support is not yet available
  const claims: TopClaim[] = []

  // Define column definitions
  const columnDefs = useMemo<ColDef<TopClaim>[]>(
    () => [
      {
        field: 'potentialRevenue',
        minWidth: 170,
        flex: 3,
        headerName: t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.columns.potentialRevenue'
        ),
        cellRenderer: PotentialRevenueCell,
        sortable: false
      },
      {
        field: 'encounterId',
        width: 140,
        headerName: t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.columns.encounterId'
        ),
        sortable: false
      },
      {
        field: 'claimId',
        width: 140,
        headerName: t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.columns.claimId'
        ),
        sortable: false
      },
      {
        field: 'lastProcessed',
        width: 160,
        headerName: t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.columns.lastProcessed'
        ),
        sortable: false,
        cellRenderer: (params: { value?: string }) => {
          return params?.value ?? <UndefinedValueDisplay name="date" />
        }
      }
    ],
    [t]
  )

  return (
    <div
      className="flex flex-col h-full"
      data-testid={
        TestSelectors.pages.ContractStandardChargesRouteSelectors.topClaimsTab
          .containerKey
      }
    >
      {/* Description */}
      <div className="mb-4 text-sm text-muted-foreground">
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.description'
        )}
      </div>

      {/* Table */}
      <div className="flex-1 min-h-0">
        <FancyDataTable<TopClaim>
          columnDefs={columnDefs}
          rowData={claims}
          pagination={false}
          domLayout="autoHeight"
          noRowsOverlayComponent={NoRowsOverlay}
          className="ag-theme-quartz h-full"
          suppressRowSelection={true}
        />
      </div>
    </div>
  )
})
