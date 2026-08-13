import type { ICellRendererParams } from 'ag-grid-community'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import { PROVISION_COLUMN_WIDTHS } from '../../shared/columnSizing'
import { ContractProvisionsActionsMenuCellRenderer } from './ContractProvisionsActionsMenuCellRenderer'
import type { ContractProvisionColDef } from './schemas'

/**
 * Creates column definitions for the contract provisions grid.
 * Note: The headerName property is automatically set via
 * ContractProvisionsStore.processColumnDefinitions().
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  store: ContractProvisionsStore
): ContractProvisionColDef[] => {
  const columnDefs: ContractProvisionColDef[] = [
    {
      field: 'description',
      flex: 5,
      minWidth: PROVISION_COLUMN_WIDTHS.description,
      pinned: null,
      ...cellTextMode('ellipsis'),
      tooltipField: 'description',
      sort: 'asc'
    },
    {
      field: 'plan',
      pinned: null,
      // Design keeps this narrow so Provision takes the width; fixed rather
      // than flexed so it doesn't drift wider than its "PPO"-sized content.
      width: PROVISION_COLUMN_WIDTHS.plan,
      ...cellTextMode('ellipsis'),
      tooltipField: 'plan'
    },
    {
      ...actionsColumn<ContractProvisionEntity>({
        t,
        cellRenderer: (
          params: ICellRendererParams<ContractProvisionEntity>
        ) => (
          <ContractProvisionsActionsMenuCellRenderer
            params={params}
            store={store}
          />
        )
      })
    }
  ]

  return ContractProvisionsStore.processColumnDefinitions(columnDefs, t)
}
