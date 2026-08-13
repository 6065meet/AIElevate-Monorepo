import type { ColDef } from 'ag-grid-community'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import {
  CodeTypeCellRenderer,
  EstimatedAmountCellRenderer,
  getUnitColor,
  UnitIconCellRenderer
} from '../CellRenderers'

/**
 * Creates column definitions for the contract standard charges grid
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t']
): ColDef<ContractChargeEntity>[] => {
  return [
    {
      headerName: '',
      colId: 'amountUnit',
      field: 'amountUnit',
      width: 60,
      maxWidth: 60,
      pinned: 'left',
      lockPinned: true,
      suppressMovable: true,
      sortable: false,
      filter: false,
      lockVisible: true,
      suppressColumnsToolPanel: true,
      resizable: false,
      cellRenderer: UnitIconCellRenderer,
      cellStyle: params => {
        if (!params.data) return undefined
        return {
          borderLeft: `var(--border-thick-4, 4px) solid ${getUnitColor(params.data.amountUnit)}`
        }
      }
    },
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.standardCharges.columns.codeType'
      ),
      field: 'codeType',
      flex: 1.5,
      pinned: 'left',
      sortable: true,
      cellRenderer: CodeTypeCellRenderer
    },
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.standardCharges.columns.code'
      ),
      field: 'code',
      flex: 1.2,
      pinned: 'left',
      sortable: true
    },
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.standardCharges.columns.contractedRate'
      ),
      field: 'contractedRate',
      flex: 1.8,
      pinned: 'left',
      sortable: true,
      valueFormatter: params =>
        t('common.unitsFull.currency', { count: params.value })
    },
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.standardCharges.columns.estimatedAmount'
      ),
      field: 'estimatedAmount',
      flex: 2,
      sortable: true,
      cellRenderer: (params: { data: ContractChargeEntity }) => (
        <EstimatedAmountCellRenderer data={params.data} t={t} />
      )
    },
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.standardCharges.columns.plan'
      ),
      field: 'plan',
      flex: 1.2,
      sortable: true
    },
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.standardCharges.columns.description'
      ),
      field: 'description',
      flex: 2.5,
      sortable: true,
      ...cellTextMode('wrap')
    },
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.standardCharges.columns.negotiatedAlgorithm'
      ),
      field: 'negotiatedAlgorithm',
      flex: 2.5,
      sortable: true,
      ...cellTextMode('wrap')
    }
  ]
}
