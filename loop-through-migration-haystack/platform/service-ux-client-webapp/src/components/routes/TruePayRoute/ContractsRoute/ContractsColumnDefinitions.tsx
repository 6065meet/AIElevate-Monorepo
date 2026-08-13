import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { DateCellRenderer } from '@/src/components/ui/DateCellRenderer'
import { OrganizationIdsRenderer } from '@/src/components/ui/OrganizationIdsRenderer'
import type { ContractEntity } from '@/src/entities/ContractEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractsStore } from '@/src/stores/ContractsStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import { ContractPayerNameAndIconCellRenderer } from '../ContractDetailsRoute/CellRenderers'
import { getPayerTooltip } from '../shared/getPayerTooltip'
import { ContractStatusCellRenderer } from './ContractStatusCellRenderer'
import { ContractsActionsMenuCellRenderer } from './ContractsActionsMenuCellRenderer'
import type { ContractColDef } from './schemas'

/**
 * Creates column definitions for the contracts DataGrid.
 * Note: The headerName property is automatically set via
 * the static ContractsStore.processColumnDefinitions() method for fields
 * with a matching translation key.
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  store: ContractsStore
): ColDef<ContractEntity>[] => {
  const columnDefs: ContractColDef<ContractEntity>[] = [
    {
      field: 'contractName',
      minWidth: 400,
      flex: 4,
      lockPosition: 'left',
      lockVisible: true,
      lockPinned: true,
      suppressMovable: true,
      pinned: 'left',
      sort: 'asc',
      ...cellTextMode('ellipsis'),
      tooltipField: 'contractName'
    },
    {
      field: 'payer',
      width: 200,
      cellRenderer: ContractPayerNameAndIconCellRenderer,
      tooltipValueGetter: params =>
        getPayerTooltip(params.data?.payer, store.rootStore.stores.payersStore)
    },
    {
      field: 'organizationIds',
      width: 200,
      cellRenderer: (p: ICellRendererParams<ContractEntity>) => (
        <OrganizationIdsRenderer ids={p.data?.organizationIds} maxVisible={1} />
      )
    },
    {
      field: 'effectiveDate',
      width: 150,
      cellRenderer: (p: ICellRendererParams<ContractEntity>) => (
        <DateCellRenderer params={p} />
      )
    },
    {
      field: 'endDate',
      width: 150,
      cellRenderer: (p: ICellRendererParams<ContractEntity>) => (
        <DateCellRenderer params={p} />
      )
    },
    {
      field: 'status',
      width: 160,
      minWidth: 160,
      cellRenderer: ContractStatusCellRenderer
    },
    {
      field: 'hospitalName',
      width: 120,
      ...cellTextMode('ellipsis'),
      tooltipField: 'hospitalName'
    },
    {
      ...actionsColumn<ContractEntity>({
        t,
        cellRenderer: ContractsActionsMenuCellRenderer
      })
    }
  ]

  return ContractsStore.processColumnDefinitions(columnDefs, t)
}
