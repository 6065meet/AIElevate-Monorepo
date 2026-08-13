import type { ICellRendererParams } from 'ag-grid-community'
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractModifiersStore } from '@/src/stores/ContractModifiersStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import { ContractModifiersActionsMenuCellRenderer } from './ContractModifiersActionsMenuCellRenderer'
import type { ContractModifierColDef } from './schemas'

/**
 * Creates column definitions for the contract modifiers grid.
 * Note: The headerName property is automatically set via
 * ContractModifiersStore.processColumnDefinitions().
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  store: ContractModifiersStore
): ContractModifierColDef[] => {
  const columnDefs: ContractModifierColDef[] = [
    {
      field: 'modifierDescription',
      flex: 3,
      ...cellTextMode('ellipsis'),
      tooltipField: 'modifierDescription',
      pinned: null,
      lockPosition: 'left',
      suppressMovable: true,
      lockVisible: true,
      lockPinned: true,
      sort: 'asc'
    },
    {
      field: 'modifierCode',
      pinned: null,
      lockPinned: true,
      flex: 2,
      ...cellTextMode('ellipsis'),
      tooltipField: 'modifierCode'
    },
    {
      field: 'licenseNumber',
      pinned: null,
      lockPinned: true,
      flex: 1.5,
      ...cellTextMode('ellipsis'),
      tooltipField: 'licenseNumber'
    },
    {
      field: 'planType',
      pinned: null,
      lockPinned: true,
      flex: 1.5,
      ...cellTextMode('ellipsis'),
      tooltipField: 'planType'
    },
    {
      field: 'payerModifierDescription',
      pinned: null,
      lockPinned: true,
      flex: 3,
      ...cellTextMode('ellipsis'),
      tooltipField: 'payerModifierDescription'
    },
    {
      ...actionsColumn<ContractModifierEntity>({
        t,
        cellRenderer: (params: ICellRendererParams<ContractModifierEntity>) => (
          <ContractModifiersActionsMenuCellRenderer
            params={params}
            store={store}
          />
        ),
        width: 60
      })
    }
  ]

  return ContractModifiersStore.processColumnDefinitions(columnDefs, t)
}
