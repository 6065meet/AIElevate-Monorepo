import type { ColDef } from 'ag-grid-community'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import {
  CodeTypeCellRenderer,
  EstimatedAmountCellRenderer,
  getUnitColor,
  UnitIconCellRenderer
} from '../CellRenderers'
import type { ContractChargeColDef } from './schemas'

/**
 * Creates column definitions for the contract standard charges grid.
 * Note: The sortable and headerName properties are automatically set via
 * ContractChargesStore.processColumnDefinitions().
 * - sortable: Set based on schema (set sortable: false explicitly if needed)
 * - headerName: Auto-generated from field using translation pattern
 */

export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  // biome-ignore lint/suspicious/noExplicitAny: Accept any store generics since we don't use the store parameter
  _store: BaseDataGridStore<ContractChargeEntity, any, any, any, any>
): ColDef<ContractChargeEntity>[] => {
  const columnDefs: ContractChargeColDef[] = [
    {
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
      field: 'codeType',
      flex: 1.5,
      pinned: 'left',
      cellRenderer: CodeTypeCellRenderer
    },
    {
      field: 'code',
      flex: 1.2,
      pinned: 'left'
    },
    {
      field: 'contractedRate',
      flex: 1.8,
      pinned: 'left',
      valueFormatter: params =>
        t('common.unitsFull.currency', { count: params.value })
    },
    {
      field: 'estimatedAmount',
      flex: 2,
      cellRenderer: (params: { data: ContractChargeEntity }) => (
        <EstimatedAmountCellRenderer data={params.data} t={t} />
      )
    },
    {
      field: 'plan',
      flex: 1.2
    },
    {
      field: 'description',
      flex: 2.5,
      ...cellTextMode('wrap')
    },
    {
      field: 'negotiatedAlgorithm',
      flex: 2.5,
      ...cellTextMode('wrap')
    }
  ]

  return ContractChargesStore.processColumnDefinitions(columnDefs, t)
}
