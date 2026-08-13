import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import type {
  ContractProvisionColDef,
  ContractProvisionColumnField,
  ContractProvisionFilterKey,
  ContractProvisionsUrlState,
  SortableProvisionColumn
} from './schemas'

/**
 * Creates column definitions for the contract provisions grid.
 * Note: The headerName property is automatically set via
 * ContractProvisionsStore.processColumnDefinitions().
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  _store: BaseDataGridStore<
    ContractProvisionEntity,
    ContractProvisionColumnField,
    SortableProvisionColumn,
    ContractProvisionFilterKey,
    ContractProvisionsUrlState
  >
): ContractProvisionColDef[] => {
  const columnDefs: ContractProvisionColDef[] = [
    {
      field: 'description',
      flex: 5,
      minWidth: 250,
      pinned: null,
      lockPosition: 'left',
      lockVisible: true,
      lockPinned: true,
      suppressMovable: true,
      ...cellTextMode('ellipsis'),
      tooltipField: 'description',
      sort: 'asc'
    },
    {
      field: 'plan',
      pinned: null,
      lockPinned: true,
      flex: 1,
      ...cellTextMode('ellipsis'),
      tooltipField: 'plan'
    }
  ]

  return ContractProvisionsStore.processColumnDefinitions(columnDefs, t)
}
