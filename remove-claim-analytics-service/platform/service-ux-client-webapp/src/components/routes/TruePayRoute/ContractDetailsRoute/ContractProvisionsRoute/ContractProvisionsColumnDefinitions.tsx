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
  SortableProvisionField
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
    SortableProvisionField,
    ContractProvisionFilterKey,
    ContractProvisionsUrlState
  >
): ContractProvisionColDef[] => {
  const columnDefs: ContractProvisionColDef[] = [
    {
      field: 'payer',
      flex: 2
    },
    {
      field: 'plan',
      flex: 1
    },
    {
      field: 'description',
      flex: 4,
      ...cellTextMode('wrap')
    }
  ]

  return ContractProvisionsStore.processColumnDefinitions(columnDefs, t)
}
