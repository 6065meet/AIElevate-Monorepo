import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import type { PayerEntity } from '@/src/entities/PayerEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { PayersStore } from '@/src/stores/PayersStore'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import { ContractPayerNameAndIconCellRenderer } from '../ContractDetailsRoute/CellRenderers'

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
      flex: 1,
      minWidth: 200,
      cellRenderer: ContractPayerNameAndIconCellRenderer,
      // Transform params.data to include the 'payer' property expected by the renderer
      cellRendererParams: (params: ICellRendererParams<PayerEntity>) => ({
        data: { payer: params.data?.id }
      }),
      ...cellTextMode('ellipsis'),
      tooltipValueGetter: params => params.data?.name ?? ''
    },
    {
      field: 'id',
      // headerName set by processColumnDefinitions
      width: 150,
      ...cellTextMode('ellipsis'),
      tooltipValueGetter: params => params.data?.id ?? ''
    }
  ]

  return PayersStore.processColumnDefinitions(columnDefs, t)
}
