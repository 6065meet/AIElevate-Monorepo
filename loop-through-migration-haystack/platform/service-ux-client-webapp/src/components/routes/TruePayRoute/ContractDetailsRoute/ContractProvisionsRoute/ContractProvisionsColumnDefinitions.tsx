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
      field: 'plan',
      flex: 1,
      pinned: 'left',
      lockPosition: 'left',
      lockVisible: true,
      lockPinned: true,
      suppressMovable: true,
      sort: 'asc'
    },
    {
      field: 'description',
      flex: 5,
      ...cellTextMode('ellipsis'),
      tooltipField: 'description'
    }
  ]

  return ContractProvisionsStore.processColumnDefinitions(columnDefs, t)
}
