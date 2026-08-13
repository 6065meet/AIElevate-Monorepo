import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import { DateCellRenderer } from '@/src/components/ui/DateCellRenderer'
import { OrganizationIdsRenderer } from '@/src/components/ui/OrganizationIdsRenderer'
import { PayerEntity } from '@/src/entities/PayerEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  type ContractsRowData,
  ContractsStore
} from '@/src/stores/ContractsStore'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import { ContractStatusCellRenderer } from './ContractStatusCellRenderer'
import { ContractsActionsMenu } from './ContractsActionsMenu'
import type { ContractColDef } from './schemas'

/**
 * Creates column definitions for the contracts DataGrid.
 * Note: The headerName property is automatically set via
 * ContractsStore.processColumnDefinitions() for fields with a matching
 * translation key.
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  // biome-ignore lint/suspicious/noExplicitAny: Accept any store generics since we don't use the store parameter
  _store: BaseDataGridStore<ContractsRowData, any, any, any, any>
): ColDef<ContractsRowData>[] => {
  const columnDefs: ContractColDef<ContractsRowData>[] = [
    {
      field: 'contractName',
      minWidth: 400,
      flex: 4,
      sortable: true,
      cellRenderer: (p: ICellRendererParams<ContractsRowData>) => (
        <div className="flex items-center h-full gap-1">
          <span className="break-words">{p.data?.contractName}</span>
        </div>
      )
    },
    {
      field: 'payer',
      width: 200,
      sortable: true,
      cellRenderer: (p: ICellRendererParams<ContractsRowData>) =>
        p.data?.payer && (
          <ContractPayerNameAndIcon
            payer={
              new PayerEntity({
                payer_id: p.data.payer,
                payer_name: p.data.payer
              })
            }
          />
        )
    },
    {
      field: 'organizationIds',
      width: 200,
      sortable: true,
      cellRenderer: (p: ICellRendererParams<ContractsRowData>) => (
        <OrganizationIdsRenderer ids={p.data?.organizationIds} maxVisible={1} />
      )
    },
    {
      field: 'effectiveDate',
      width: 150,
      sortable: true,
      cellRenderer: (p: ICellRendererParams<ContractsRowData>) => (
        <DateCellRenderer params={p} />
      )
    },
    {
      field: 'endDate',
      width: 150,
      sortable: true,
      cellRenderer: (p: ICellRendererParams<ContractsRowData>) => (
        <DateCellRenderer params={p} />
      )
    },
    {
      field: 'status',
      width: 120,
      sortable: true,
      cellRenderer: ContractStatusCellRenderer
    },
    {
      colId: 'actions',
      field: 'actions',
      minWidth: 60,
      width: 60,
      headerName: '',
      cellRenderer: ContractsActionsMenu,
      sortable: false,
      filter: false,
      resizable: false,
      cellClass: 'cell-interactive'
    }
  ]

  return ContractsStore.processColumnDefinitions(columnDefs, t)
}
