import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { Status } from '@/service-design-system'
import { stringTagColumn } from '@/src/components/ui/DataGridMultiTagCell'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { AccountsRowData } from '@/src/stores/AccountsStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import {
  cellTextMode,
  MONOSPACE_COLUMN_PROPS
} from '@/src/utils/agGridCellTextMode'
import { AccountsActionsMenuCellRenderer } from './AccountsActionsMenuCellRenderer'

export function createColumnDefinitions(
  t: UseTypedI18n['t']
): ColDef<AccountsRowData>[] {
  return [
    {
      field: 'email',
      minWidth: 300,
      flex: 10,
      sortable: true,
      sort: 'asc',
      ...MONOSPACE_COLUMN_PROPS,
      tooltipField: 'email',
      headerName: t('routes.config.accounts.columns.email.headerName')
    },
    {
      field: 'name',
      minWidth: 220,
      flex: 4,
      sortable: true,
      ...cellTextMode('ellipsis'),
      tooltipField: 'name',
      headerName: t('routes.config.accounts.columns.name.headerName')
    },
    stringTagColumn<AccountsRowData>({
      field: 'role',
      getValues: data => data.role,
      colDef: {
        width: 150,
        sortable: true,
        headerName: t('routes.config.accounts.columns.role.headerName')
      }
    }),
    {
      field: 'lastSignIn',
      width: 190,
      sortable: true,
      headerName: t('routes.config.accounts.columns.lastSignIn.headerName'),
      cellRenderer: (
        params: ICellRendererParams<AccountsRowData, Date | undefined>
      ) => {
        const date = params.value
        return date
          ? `${date.toLocaleDateString()}, ${date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
          : ''
      }
    },
    stringTagColumn<AccountsRowData>({
      field: 'authType',
      getValues: data => data.authType,
      colDef: {
        minWidth: 230,
        sortable: true,
        headerName: t('routes.config.accounts.columns.authType.headerName')
      }
    }),
    {
      field: 'status',
      width: 100,
      sortable: true,
      headerName: t('routes.config.accounts.columns.status.headerName'),
      cellRenderer: (params: ICellRendererParams<AccountsRowData>) => (
        <Status
          isEnabled={params.value}
          rightLabel={
            params.value
              ? t('common.status.enabled')
              : t('common.status.disabled')
          }
        />
      )
    },
    actionsColumn<AccountsRowData>({
      t,
      cellRenderer: AccountsActionsMenuCellRenderer
    })
  ]
}
