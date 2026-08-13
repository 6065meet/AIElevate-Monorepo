import type { ColDef } from 'ag-grid-community'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { ID_COLUMN_PROPS } from '@/src/utils/agGridCellTextMode'
import {
  ActionCell,
  LastProcessedCell,
  PotentialRevenueCell
} from './TopClaimsTab.cellRenderers'
import type { TopClaim } from './TopClaimsTab.types'

const TRANS_BASE_COLUMNS =
  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.columns' as const

// Build column definitions for the top claims table
export const buildColumnDefs = (t: UseTypedI18n['t']): ColDef<TopClaim>[] => [
  {
    field: 'potentialRevenue',
    headerName: t(`${TRANS_BASE_COLUMNS}.potentialRevenue`),
    cellRenderer: PotentialRevenueCell,
    sortable: false
  },
  {
    field: 'encounterId',
    headerName: t(`${TRANS_BASE_COLUMNS}.encounterId`),
    ...ID_COLUMN_PROPS
  },
  {
    field: 'claimId',
    headerName: t(`${TRANS_BASE_COLUMNS}.claimId`),
    ...ID_COLUMN_PROPS
  },
  {
    field: 'lastProcessed',
    headerName: t(`${TRANS_BASE_COLUMNS}.lastProcessed`),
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
