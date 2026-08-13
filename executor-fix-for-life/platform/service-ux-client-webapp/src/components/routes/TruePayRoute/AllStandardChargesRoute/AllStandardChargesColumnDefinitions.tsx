import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import type { AllStandardChargeColDef } from '@/src/components/routes/TruePayRoute/AllStandardChargesRoute/schemas'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractsStore } from '@/src/stores/ContractsStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import type { PayersStore } from '@/src/stores/PayersStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import {
  CodeTypeCellRenderer,
  ContractStandardChargeMethodologyCellRenderer,
  EstimatedAmountCellRenderer,
  PayerIconCellRenderer
} from '../ContractDetailsRoute/CellRenderers'
import {
  getCurrencyTooltip,
  getPercentageTooltip,
  renderCurrencyCell,
  renderPercentageCell
} from '../shared/currencyAndPercentageCellRenderers'
import { getCodeTypeTooltip } from '../shared/getCodeTypeTooltip'
import {
  getMethodologyCellStyle,
  getMethodologyTooltip
} from '../shared/getMethodologyTooltip'
import { getPayerTooltip } from '../shared/getPayerTooltip'
import { AllStandardChargesActionsMenuCellRenderer } from './AllStandardChargesActionsMenuCellRenderer'
import { ContractNameCellRenderer } from './ContractNameCellRenderer'

/**
 * Creates column definitions for the all standard charges grid.
 * Note: The sortable and headerName properties are automatically set via
 * AllStandardChargesStore.processColumnDefinitions().
 * - sortable: Set based on schema (set sortable: false explicitly if needed)
 * - headerName: Auto-generated from field using translation pattern
 */

export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  store: AllStandardChargesStore,
  payersStore: PayersStore,
  contractsStore: ContractsStore,
  drawerStore?: DrawerStore<ContractChargeEntity>
): ColDef<ContractChargeEntity>[] => {
  const columnDefs: AllStandardChargeColDef[] = [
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
      suppressAutoSize: true,
      cellRenderer: ContractStandardChargeMethodologyCellRenderer,
      tooltipValueGetter: params => getMethodologyTooltip(params, store),
      cellStyle: getMethodologyCellStyle
    },
    {
      field: 'payerId',
      sort: 'asc',
      headerName: 'Payer',
      width: 100,
      maxWidth: 100,
      pinned: 'left',
      lockPinned: true,
      lockVisible: true,
      lockPosition: 'left',
      suppressMovable: true,
      resizable: false,
      suppressHeaderMenuButton: true,
      suppressAutoSize: true,
      cellRenderer: PayerIconCellRenderer,
      tooltipValueGetter: params =>
        getPayerTooltip(params.data?.payerId, payersStore)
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
      tooltipValueGetter: getCodeTypeTooltip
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
      cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) =>
        renderCurrencyCell(params.value, t),
      ...cellTextMode('ellipsis'),
      tooltipValueGetter: params => getCurrencyTooltip(params.value, t)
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
      cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => getCurrencyTooltip(params.value, t)
    },
    {
      field: 'discountedCash',
      flex: 1.5,
      minWidth: 160,
      cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => getCurrencyTooltip(params.value, t)
    },
    {
      field: 'minimumCharge',
      flex: 1.5,
      minWidth: 160,
      cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => getCurrencyTooltip(params.value, t)
    },
    {
      field: 'maximumCharge',
      flex: 1.5,
      minWidth: 170,
      cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => getCurrencyTooltip(params.value, t)
    },
    {
      field: 'contractId',
      flex: 1.5,
      minWidth: 140,
      cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) => (
        <ContractNameCellRenderer
          contractId={params.data?.contractId}
          allStandardChargesStore={store}
        />
      ),
      tooltipValueGetter: params =>
        contractsStore.getContractNameTooltip(params.data?.contractId)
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
      cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) =>
        renderPercentageCell(params.value, t),
      tooltipValueGetter: params => getPercentageTooltip(params.value, t)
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
          <AllStandardChargesActionsMenuCellRenderer
            params={params}
            store={store}
          />
        )
      })
    })
  }

  return AllStandardChargesStore.processColumnDefinitions(columnDefs, t)
}
