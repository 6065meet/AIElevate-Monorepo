import type { AgGridReact } from 'ag-grid-react'
import { action } from 'mobx'
import type { RefObject } from 'react'
import { exportDataGridCsv } from '@/src/components/ui/DataGrid'
import type { AccountsRowData, AccountsStore } from '@/src/stores/AccountsStore'

export function handleExportCsv(
  store: AccountsStore,
  gridRef: RefObject<AgGridReact<AccountsRowData> | null>
) {
  return action((): void => {
    // The handler appends the date suffix + `.csv` and excludes the actions
    // column. `onlySelected` defaults to 'auto': only the selected accounts are
    // exported when a selection exists (including "select all"), otherwise every
    // row.
    exportDataGridCsv(gridRef, {
      fileNameBase: store.t('routes.config.accounts.title')
    })
  })
}
