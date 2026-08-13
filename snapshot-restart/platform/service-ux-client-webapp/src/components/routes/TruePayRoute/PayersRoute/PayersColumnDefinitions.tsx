import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import type { PayerEntity } from '@/src/entities/PayerEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { PayersStore } from '@/src/stores/PayersStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import {
  ContractPayerNameAndIconCellRenderer,
  type EntityWithPayerId
} from '../ContractDetailsRoute/CellRenderers'

/**
 * Creates column definitions for the payers grid
 * Uses PayersStore.processColumnDefinitions().
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t']
): ColDef<PayerEntity>[] => {
  const columnDefs: ColDef<PayerEntity>[] = [
    {
      field: 'name',
      // headerName set by processColumnDefinitions
      pinned: null,
      lockPinned: true,
      lockPosition: 'left',
      lockVisible: true,
      minWidth: 200,
      flex: 1,
      sort: 'asc',
      cellRenderer: ContractPayerNameAndIconCellRenderer<EntityWithPayerId>,
      // Transform PayerEntity to EntityWithPayerId for type-safe rendering
      cellRendererParams: (params: ICellRendererParams<PayerEntity>) => ({
        data: { payerId: params.data?.id }
      }),
      ...cellTextMode('ellipsis'),
      tooltipValueGetter: params => params.data?.name ?? ''
    },
    {
      field: 'externalPayerId',
      // headerName set by processColumnDefinitions ("Payer Id")
      pinned: null,
      lockPinned: true,
      minWidth: 200,
      ...cellTextMode('ellipsis'),
      tooltipValueGetter: params => params.data?.externalPayerId ?? ''
    },
    {
      ...actionsColumn<PayerEntity>({
        t,
        cellRenderer: () => null
      })
    }
  ]

  return PayersStore.processColumnDefinitions(columnDefs, t)
}
