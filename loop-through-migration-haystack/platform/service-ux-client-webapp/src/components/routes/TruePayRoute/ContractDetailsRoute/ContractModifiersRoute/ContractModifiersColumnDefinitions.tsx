import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractModifiersStore } from '@/src/stores/ContractModifiersStore'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import type {
  ContractModifierColDef,
  ContractModifierColumnField,
  ContractModifierFilterKey,
  ContractModifiersUrlState,
  SortableModifierColumn
} from './schemas'

/**
 * Creates column definitions for the contract modifiers grid.
 * Note: The headerName property is automatically set via
 * ContractModifiersStore.processColumnDefinitions().
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  _store: BaseDataGridStore<
    ContractModifierEntity,
    ContractModifierColumnField,
    SortableModifierColumn,
    ContractModifierFilterKey,
    ContractModifiersUrlState
  >
): ContractModifierColDef[] => {
  const columnDefs: ContractModifierColDef[] = [
    {
      field: 'modifier',
      flex: 3,
      pinned: 'left',
      lockPosition: 'left',
      suppressMovable: true,
      lockVisible: true,
      lockPinned: true,
      sort: 'asc'
    },
    {
      field: 'licenseNumber',
      flex: 1.2
    },
    {
      field: 'plan',
      flex: 1
    },
    {
      field: 'description',
      flex: 3,
      ...cellTextMode('ellipsis'),
      tooltipField: 'description'
    }
  ]

  return ContractModifiersStore.processColumnDefinitions(columnDefs, t)
}
