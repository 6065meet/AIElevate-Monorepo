import type { ColDef } from 'ag-grid-community'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import {
  ActionCell,
  LastProcessedCell,
  PotentialRevenueCell
} from './TopClaimsTab.cellRenderers'
import type { TopClaim } from './TopClaimsTab.types'

// Build column definitions for the top claims table
export const buildColumnDefs = (t: UseTypedI18n['t']): ColDef<TopClaim>[] => [
  {
    field: 'potentialRevenue',
    headerName: t(
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.columns.potentialRevenue'
    ),
    cellRenderer: PotentialRevenueCell,
    sortable: false
  },
  {
    field: 'encounterId',
    headerName: t(
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.columns.encounterId'
    ),
    sortable: false
  },
  {
    field: 'claimId',
    headerName: t(
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.columns.claimId'
    ),
    sortable: false
  },
  {
    field: 'lastProcessed',
    headerName: t(
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.columns.lastProcessed'
    ),
    sortable: false,
    cellRenderer: LastProcessedCell
  },
  {
    ...actionsColumn<TopClaim>({
      t,
      cellRenderer: ActionCell,
      width: 60,
      overrides: {
        headerName: '',
        lockVisible: false,
        suppressColumnsToolPanel: false
      }
    })
  }
]
