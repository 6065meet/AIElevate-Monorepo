import type { ICellRendererParams } from 'ag-grid-community'
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractModifiersStore } from '@/src/stores/ContractModifiersStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import {
  cellTextMode,
  ID_COLUMN_PROPS,
  MONOSPACE_COLUMN_PROPS
} from '@/src/utils/agGridCellTextMode'
import { MODIFIER_COLUMN_WIDTHS } from '../../shared/columnSizing'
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
      minWidth: MODIFIER_COLUMN_WIDTHS.description,
      ...cellTextMode('ellipsis'),
      tooltipField: 'modifierDescription',
      pinned: null,
      sort: 'asc'
    },
    {
      field: 'modifierCode',
      pinned: null,
      width: MODIFIER_COLUMN_WIDTHS.code,
      ...MONOSPACE_COLUMN_PROPS,
      tooltipField: 'modifierCode'
    },
    {
      field: 'licenseNumber',
      pinned: null,
      width: MODIFIER_COLUMN_WIDTHS.licenseNumber,
      ...ID_COLUMN_PROPS,
      tooltipField: 'licenseNumber'
    },
    {
      field: 'planType',
      pinned: null,
      width: MODIFIER_COLUMN_WIDTHS.plan,
      ...cellTextMode('ellipsis'),
      tooltipField: 'planType'
    },
    {
      field: 'payerModifierDescription',
      pinned: null,
      flex: 3,
      minWidth: MODIFIER_COLUMN_WIDTHS.payerDescription,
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
        )
      })
    }
  ]

  return ContractModifiersStore.processColumnDefinitions(columnDefs, t)
}
