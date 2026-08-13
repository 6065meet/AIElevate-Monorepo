import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import type { AllStandardChargeColDef } from '@/src/components/routes/TruePayRoute/AllStandardChargesRoute/schemas'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractsStore } from '@/src/stores/ContractsStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import {
  cellTextMode,
  MONOSPACE_COLUMN_PROPS
} from '@/src/utils/agGridCellTextMode'
import { payerIconColumnSizing } from '@/src/utils/agGridPayerColumn'
import {
  CodeTypeCellRenderer,
  EstimatedAmountCellRenderer,
  PayerIconCellRenderer
} from '../ContractDetailsRoute/CellRenderers'
import { STANDARD_CHARGE_COLUMN_WIDTHS } from '../shared/columnSizing'
import { createMethodologyIconColumn } from '../shared/createMethodologyIconColumn'
import {
  getCurrencyTooltip,
  getPercentageTooltip,
  renderCurrencyCell,
  renderPercentageCell
} from '../shared/currencyAndPercentageCellRenderers'
import { getCodeTypeTooltip } from '../shared/getCodeTypeTooltip'
import { createStandardChargeHeaderInfoProps } from '../shared/standardChargeHeaderInfoColumns'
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
  contractsStore: ContractsStore,
  drawerStore?: DrawerStore<ContractChargeEntity>
): ColDef<ContractChargeEntity>[] => {
  const headerInfoProps = createStandardChargeHeaderInfoProps(t)

  const columnDefs: AllStandardChargeColDef[] = [
    createMethodologyIconColumn(store),
    {
      field: 'payerName',
      sort: 'asc',
      ...payerIconColumnSizing<ContractChargeEntity>(),
      pinned: 'left',
      cellRenderer: PayerIconCellRenderer,
      tooltipValueGetter: params => params.data?.payerName ?? ''
    },
    {
      field: 'codeType',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.codeType,
      pinned: 'left',
      cellRenderer: CodeTypeCellRenderer,
      tooltipValueGetter: getCodeTypeTooltip
    },
    {
      field: 'code',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.code,
      pinned: 'left',
      ...MONOSPACE_COLUMN_PROPS,
      tooltipField: 'code'
    },
    {
      field: 'contractedRate',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.contractedRate,
      pinned: 'left',
      ...headerInfoProps.contractedRate,
      cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) =>
        renderCurrencyCell(params.value, t),
      ...cellTextMode('ellipsis'),
      tooltipValueGetter: params => getCurrencyTooltip(params.value, t)
    },
    {
      field: 'estimatedAmount',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.estimatedAmount,
      ...headerInfoProps.estimatedAmount,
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
      width: STANDARD_CHARGE_COLUMN_WIDTHS.plan,
      ...cellTextMode('ellipsis'),
      tooltipField: 'plan'
    },
    {
      field: 'description',
      flex: 2.5,
      minWidth: STANDARD_CHARGE_COLUMN_WIDTHS.description,
      ...cellTextMode('ellipsis'),
      tooltipField: 'description'
    },
    {
      field: 'methodology',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.methodology,
      ...cellTextMode('ellipsis'),
      tooltipField: 'methodology'
    },
    {
      field: 'grossCharge',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.grossCharge,
      cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => getCurrencyTooltip(params.value, t)
    },
    {
      field: 'discountedCash',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.discountedCash,
      cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => getCurrencyTooltip(params.value, t)
    },
    {
      field: 'minimumCharge',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.minimumCharge,
      cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => getCurrencyTooltip(params.value, t)
    },
    {
      field: 'maximumCharge',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.maximumCharge,
      cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => getCurrencyTooltip(params.value, t)
    },
    {
      field: 'contractName',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.contract,
      ...MONOSPACE_COLUMN_PROPS,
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
      width: STANDARD_CHARGE_COLUMN_WIDTHS.setting,
      ...cellTextMode('ellipsis'),
      tooltipField: 'setting'
    },
    {
      field: 'standardChargePercentage',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.standardChargePercentage,
      ...headerInfoProps.standardChargePercentage,
      cellRenderer: (params: ICellRendererParams<ContractChargeEntity>) =>
        renderPercentageCell(params.value, t),
      tooltipValueGetter: params => getPercentageTooltip(params.value, t)
    },
    {
      field: 'standardChargeAlgorithm',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.standardChargeAlgorithm,
      ...cellTextMode('ellipsis'),
      tooltipField: 'standardChargeAlgorithm'
    },
    {
      field: 'drugUnitOfMeasurement',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.drugUnitOfMeasurement,
      ...cellTextMode('ellipsis'),
      tooltipField: 'drugUnitOfMeasurement'
    },
    {
      field: 'drugTypeOfMeasurement',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.drugTypeOfMeasurement,
      ...cellTextMode('ellipsis'),
      tooltipField: 'drugTypeOfMeasurement'
    },
    {
      field: 'additionalGenericNotes',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.additionalGenericNotes,
      ...cellTextMode('ellipsis'),
      tooltipField: 'additionalGenericNotes'
    },
    {
      field: 'additionalPayerNotes',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.additionalPayerNotes,
      ...cellTextMode('ellipsis'),
      tooltipField: 'additionalPayerNotes'
    },
    {
      field: 'modifiers',
      width: STANDARD_CHARGE_COLUMN_WIDTHS.modifiers,
      ...MONOSPACE_COLUMN_PROPS,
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
