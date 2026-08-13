import type { ICellRendererParams } from 'ag-grid-community'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  ActionMenuCellRenderer,
  type ActionsMenuItem
} from '@/service-design-system'
import { StandardIcons } from '@/src/components/ui/StandardIcon'
import { useStores } from '@/src/hooks/useStores'
import type { AccountsRowData } from '@/src/stores/AccountsStore'
import { handleDeleteUser, handleEditUser } from './AccountsRoute.handlers'

const AccountsRouteSelectors = TestSelectors.pages.AccountsRouteSelectors

export function AccountsActionsMenuCellRenderer(
  params: ICellRendererParams<AccountsRowData>
) {
  const { accountsStore } = useStores()
  const { t } = accountsStore
  const rowData = params.data

  if (!rowData) {
    return null
  }

  const menuItems: ActionsMenuItem<AccountsRowData>[] = [
    {
      id: AccountsRouteSelectors.dataTable.rowActionsMenu.keys.edit,
      label: t('common.labels.edit'),
      icon: StandardIcons.edit,
      onAction: handleEditUser(accountsStore)
    },
    {
      id: AccountsRouteSelectors.dataTable.rowActionsMenu.keys.delete,
      label: t('common.labels.delete'),
      icon: StandardIcons.delete,
      onAction: handleDeleteUser(accountsStore)
    }
  ]

  return <ActionMenuCellRenderer params={params} menuItems={menuItems} />
}
