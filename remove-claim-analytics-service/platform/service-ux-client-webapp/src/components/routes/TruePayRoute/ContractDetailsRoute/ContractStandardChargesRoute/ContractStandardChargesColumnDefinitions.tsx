import type { ColDef } from 'ag-grid-community'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import {
  CodeTypeCellRenderer,
  ContractStandardChargeMethodologyCellRenderer,
  EstimatedAmountCellRenderer,
  getMethodologyColor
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
      colId: 'methodology',
      field: 'methodology',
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
      cellRenderer: ContractStandardChargeMethodologyCellRenderer,
      cellStyle: params => {
        if (!params.data) return undefined
        return {
          borderLeft: `var(--border-thick-4, 4px) solid ${getMethodologyColor(params.data.methodology)}`
        }
      }
    },
    {
      field: 'codeType',
      flex: 1.5,
      minWidth: 120,
      pinned: 'left',
      cellRenderer: CodeTypeCellRenderer
    },
    {
      field: 'code',
      flex: 1.2,
      minWidth: 100,
      pinned: 'left'
    },
    {
      field: 'contractedRate',
      flex: 1.8,
      minWidth: 140,
      pinned: 'left',
      valueFormatter: params =>
        t('common.unitsFull.currency', { count: params.value })
    },
    {
      field: 'estimatedAmount',
      flex: 2,
      minWidth: 180,
      cellRenderer: (params: { data: ContractChargeEntity }) => (
        <EstimatedAmountCellRenderer data={params.data} t={t} />
      )
    },
    {
      field: 'plan',
      flex: 1.2,
      minWidth: 100
    },
    {
      field: 'description',
      flex: 2.5,
      minWidth: 200,
      ...cellTextMode('wrap')
    },
    {
      field: 'negotiatedAlgorithm',
      flex: 2.5,
      minWidth: 200,
      ...cellTextMode('wrap')
    },
    {
      field: 'payerId',
      flex: 1.5,
      minWidth: 120
    },
    {
      field: 'grossCharge',
      flex: 1.5,
      minWidth: 150,
      valueFormatter: params =>
        params.value !== null && params.value !== undefined
          ? t('common.unitsFull.currency', { count: params.value })
          : ''
    },
    {
      field: 'discountedCash',
      flex: 1.5,
      minWidth: 160,
      valueFormatter: params =>
        params.value !== null && params.value !== undefined
          ? t('common.unitsFull.currency', { count: params.value })
          : ''
    },
    {
      field: 'minimumCharge',
      flex: 1.5,
      minWidth: 160,
      valueFormatter: params =>
        params.value !== null && params.value !== undefined
          ? t('common.unitsFull.currency', { count: params.value })
          : ''
    },
    {
      field: 'maximumCharge',
      flex: 1.5,
      minWidth: 170,
      valueFormatter: params =>
        params.value !== null && params.value !== undefined
          ? t('common.unitsFull.currency', { count: params.value })
          : ''
    },
    {
      field: 'contractId',
      flex: 1.5,
      minWidth: 140
    },
    {
      field: 'setting',
      flex: 1.2,
      minWidth: 120
    },
    {
      field: 'standardChargePercentage',
      flex: 1.5,
      minWidth: 180,
      valueFormatter: params =>
        params.value !== null && params.value !== undefined
          ? `${params.value}%`
          : ''
    },
    {
      field: 'standardChargeAlgorithm',
      flex: 2,
      minWidth: 220,
      ...cellTextMode('wrap')
    },
    {
      field: 'drugUnitOfMeasurement',
      flex: 1.2,
      minWidth: 160
    },
    {
      field: 'drugTypeOfMeasurement',
      flex: 1.2,
      minWidth: 200
    },
    {
      field: 'additionalGenericNotes',
      flex: 2.5,
      minWidth: 220,
      ...cellTextMode('wrap')
    },
    {
      field: 'additionalPayerNotes',
      flex: 2.5,
      minWidth: 200,
      ...cellTextMode('wrap')
    },
    {
      field: 'modifiers',
      flex: 1.5,
      minWidth: 120
    }
  ]

  return ContractChargesStore.processColumnDefinitions(columnDefs, t)
}
