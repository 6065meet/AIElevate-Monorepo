import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { DateCellRenderer } from '@/src/components/ui/DateCellRenderer'
import { OrganizationIdsRenderer } from '@/src/components/ui/OrganizationIdsRenderer'
import type { ContractEntity } from '@/src/entities/ContractEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractsStore } from '@/src/stores/ContractsStore'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { ContractPayerNameAndIconCellRenderer } from '../ContractDetailsRoute/CellRenderers'
import { ContractStatusCellRenderer } from './ContractStatusCellRenderer'
import { ContractsActionsMenuCellRenderer } from './ContractsActionsMenuCellRenderer'
import type { ContractColDef } from './schemas'

/**
 * Creates column definitions for the contracts DataGrid.
 * Note: The headerName property is automatically set via
 * ContractsStore.processColumnDefinitions() for fields with a matching
 * translation key.
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  // biome-ignore lint/suspicious/noExplicitAny: Accept any store generics
  _store: BaseDataGridStore<ContractEntity, any, any, any, any>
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
      cellRenderer: (p: ICellRendererParams<ContractEntity>) => (
        <div className="flex items-center h-full gap-1">
          <span className="break-words">{p.data?.contractName}</span>
        </div>
      )
    },
    {
      field: 'payer',
      width: 200,
      cellRenderer: ContractPayerNameAndIconCellRenderer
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
      width: 120
    },
    {
      ...actionsColumn<ContractEntity>({
        cellRenderer: ContractsActionsMenuCellRenderer
      })
    }
  ]

  return ContractsStore.processColumnDefinitions(columnDefs, t)
}
