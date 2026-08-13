import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { Menu } from 'lucide-react'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import { ContractChargesStore as ContractChargesStoreClass } from '@/src/stores/ContractChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import { getCodeTypeTooltip } from '../../shared/getCodeTypeTooltip'
import {
  getMethodologyCellStyle,
  getMethodologyTooltip
} from '../../shared/getMethodologyTooltip'
import {
  CodeTypeCellRenderer,
  ContractStandardChargeMethodologyCellRenderer,
  EstimatedAmountCellRenderer
} from '../CellRenderers'
import { ContractStandardChargesActionsMenuCellRenderer } from './ContractStandardChargesActionsMenuCellRenderer'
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
  store: ContractChargesStore,
  drawerStore?: DrawerStore<ContractChargeEntity>
): ColDef<ContractChargeEntity>[] => {
  const columnDefs: ContractChargeColDef[] = [
    {
      colId: 'methodologyIcon',
      field: 'methodology',
      width: 60,
      maxWidth: 60,
      pinned: 'left',
      lockPinned: true,
      lockPosition: 'left',
      suppressMovable: true,
      sortable: false,
      filter: false,
      lockVisible: true,
      suppressColumnsToolPanel: true,
      resizable: false,
      cellRenderer: ContractStandardChargeMethodologyCellRenderer,
      tooltipValueGetter: params => getMethodologyTooltip(params, store),
      cellStyle: getMethodologyCellStyle
    },
    {
      field: 'codeType',
      lockPinned: true,
      lockVisible: true,
      suppressMovable: true,
      lockPosition: 'left',
      flex: 1.5,
      minWidth: 120,
      pinned: 'left',
      cellRenderer: CodeTypeCellRenderer,
      tooltipValueGetter: getCodeTypeTooltip,
      sort: 'asc'
    },
    {
      field: 'code',
      flex: 1.2,
      minWidth: 100,
      pinned: 'left',
      ...cellTextMode('ellipsis'),
      tooltipField: 'code'
    },
    {
      field: 'contractedRate',
      flex: 1.8,
      minWidth: 140,
      pinned: 'left',
      valueFormatter: params =>
        t('common.unitsFull.currency', { count: params.value }),
      ...cellTextMode('ellipsis'),
      tooltipValueGetter: params =>
        t('common.unitsFull.currency', { count: params.value })
    },
    {
      field: 'estimatedAmount',
      flex: 2,
      minWidth: 180,
      cellRenderer: (params: { data: ContractChargeEntity }) => (
        <EstimatedAmountCellRenderer data={params.data} t={t} />
      ),
      tooltipValueGetter: params =>
        params.data?.estimatedAmount
          ? t('common.unitsFull.currency', {
              count: params.data.estimatedAmount
            })
          : ''
    },
    {
      field: 'plan',
      flex: 1.2,
      minWidth: 100,
      ...cellTextMode('ellipsis'),
      tooltipField: 'plan'
    },
    {
      field: 'description',
      flex: 2.5,
      minWidth: 200,
      ...cellTextMode('ellipsis'),
      tooltipField: 'description'
    },
    {
      field: 'methodology',
      flex: 2.5,
      minWidth: 200,
      ...cellTextMode('ellipsis'),
      tooltipField: 'methodology'
    },
    {
      field: 'grossCharge',
      flex: 1.5,
      minWidth: 150,
      valueFormatter: params =>
        params.value !== null && params.value !== undefined
          ? t('common.unitsFull.currency', { count: params.value })
          : '',
      tooltipValueGetter: params =>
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
          : '',
      tooltipValueGetter: params =>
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
          : '',
      tooltipValueGetter: params =>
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
          : '',
      tooltipValueGetter: params =>
        params.value !== null && params.value !== undefined
          ? t('common.unitsFull.currency', { count: params.value })
          : ''
    },
    {
      field: 'contractId',
      flex: 1.5,
      minWidth: 140,
      ...cellTextMode('ellipsis'),
      tooltipField: 'contractId'
    },
    {
      field: 'setting',
      flex: 1.2,
      minWidth: 120,
      ...cellTextMode('ellipsis'),
      tooltipField: 'setting'
    },
    {
      field: 'standardChargePercentage',
      flex: 1.5,
      minWidth: 180,
      valueFormatter: params =>
        params.value !== null && params.value !== undefined
          ? `${params.value}%`
          : '',
      tooltipValueGetter: params =>
        params.value !== null && params.value !== undefined
          ? `${params.value}%`
          : ''
    },
    {
      field: 'standardChargeAlgorithm',
      flex: 2,
      minWidth: 220,
      ...cellTextMode('ellipsis'),
      tooltipField: 'standardChargeAlgorithm'
    },
    {
      field: 'drugUnitOfMeasurement',
      flex: 1.2,
      minWidth: 160,
      ...cellTextMode('ellipsis'),
      tooltipField: 'drugUnitOfMeasurement'
    },
    {
      field: 'drugTypeOfMeasurement',
      flex: 1.2,
      minWidth: 200,
      ...cellTextMode('ellipsis'),
      tooltipField: 'drugTypeOfMeasurement'
    },
    {
      field: 'additionalGenericNotes',
      flex: 2.5,
      minWidth: 220,
      ...cellTextMode('ellipsis'),
      tooltipField: 'additionalGenericNotes'
    },
    {
      field: 'additionalPayerNotes',
      flex: 2.5,
      minWidth: 200,
      ...cellTextMode('ellipsis'),
      tooltipField: 'additionalPayerNotes'
    },
    {
      field: 'modifiers',
      flex: 1.5,
      minWidth: 120,
      ...cellTextMode('ellipsis'),
      tooltipField: 'modifiers'
    }
  ]

  // Add actions column if drawerStore is provided
  if (drawerStore) {
    columnDefs.push({
      ...actionsColumn<ContractChargeEntity>({
        t,
        cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) => (
          <ContractStandardChargesActionsMenuCellRenderer
            params={params}
            store={store}
            drawerStore={drawerStore}
          />
        ),
        width: 70,
        overrides: {
          headerName: '',
          headerComponent: () => (
            <div className="w-full h-full flex items-center justify-center">
              <Menu size={20} className="text-muted-foreground" />
            </div>
          ),
          suppressHeaderMenuButton: true
        }
      })
    })
  }

  return ContractChargesStoreClass.processColumnDefinitions(columnDefs, t)
}
