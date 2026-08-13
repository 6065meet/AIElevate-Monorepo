import { useLocation, useMatches, useSearch } from '@tanstack/react-router'
import type { AgGridReact } from 'ag-grid-react'
import { ChevronDownIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicMenu, Button, MenuItem } from '@/service-design-system'
import { DataGrid } from '@/src/components/ui/DataGrid'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentHeader from '@/src/components/ui/PageContentHeader'
import PageHeader from '@/src/components/ui/PageHeader'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import type { UserEntity } from '@/src/entities/UserEntity'
import { useStores } from '@/src/hooks/useStores'
import type { AccountsRowData } from '@/src/stores/AccountsStore'
import { matchesRoutePattern } from '@/src/utils/routeHelpers'
import { createColumnDefinitions } from './AccountsColumnDefinitions'
import {
  handleBulkEditUsers,
  handleCloseUserModal,
  handleCreateUser,
  handleDeleteSelectedUsers,
  handleEditSelectedUsers,
  handleRemoveUserFromBulkEdit,
  handleUpsertUser,
  handleUserModalRouteSync
} from './AccountsRoute.handlers'
import { AccountsUniversalMenu } from './AccountsUniversalMenu'
import { handleExportCsv } from './AccountsUniversalMenu.handlers'
import { accountsSearchSchema } from './schemas'
import UserModal from './UserModal'

const AccountsRouteSelectors = TestSelectors.pages.AccountsRouteSelectors

export default observer(function AccountsRoute() {
  const { accountsStore, rootStore } = useStores()
  const { t } = rootStore.i18nHelpers
  const location = useLocation()
  const matches = useMatches()
  const rawUrlState = useSearch({ strict: false })
  const parsedUrlState = accountsSearchSchema.safeParse(rawUrlState)
  const urlState = parsedUrlState.success ? parsedUrlState.data : {}
  const gridRef = useRef<AgGridReact<AccountsRowData>>(null)
  const [editUser, setEditUser] = useState<UserEntity | null>(null)
  const [isUserModalLoading, setUserModalLoading] = useState(false)
  const [isUserModalOpen, setUserModalOpen] = useState(false)

  const closeUserModal = handleCloseUserModal(accountsStore)
  const hasSelectedRows = accountsStore.hasSelectedRows
  const exportCsv = handleExportCsv(accountsStore, gridRef)
  const isAccountsListRoute = matchesRoutePattern(
    '/config/accounts',
    undefined,
    location.pathname
  )

  useEffect(() => {
    handleUserModalRouteSync({
      store: accountsStore,
      matches,
      isUserModalOpen,
      setEditUser,
      setUserModalLoading,
      setUserModalOpen
    })()
  }, [accountsStore, matches, isUserModalOpen])

  return (
    <Page
      breadcrumb={{
        label: t('routes.config.accounts.title'),
        navigation: '/config/accounts'
      }}
    >
      <PageContent
        className="gap-4 h-full"
        testIdKey={AccountsRouteSelectors.container}
      >
        <PageContentHeader>
          <PageHeader
            title={t('routes.config.accounts.title')}
            instructions={t('routes.config.accounts.description')}
            testIdKey={AccountsRouteSelectors.pageHeader}
            rightSlot={
              <AccountsUniversalMenu store={accountsStore} gridRef={gridRef} />
            }
          />
        </PageContentHeader>

        <DataGrid
          ref={gridRef}
          store={accountsStore}
          testIdKey={AccountsRouteSelectors.dataTable.container}
          createColumnDefinitions={createColumnDefinitions}
          customActions={
            <div className="flex flex-wrap justify-end items-center gap-4 min-h-9">
              {hasSelectedRows && (
                <>
                  <span
                    className="text-sm font-medium"
                    data-testid={
                      AccountsRouteSelectors.bulkActions.selectedCountLabel
                    }
                  >
                    {t('common.dataTable.selectedCountLabel', {
                      count: accountsStore.selectedRowCount
                    })}
                  </span>
                  <BasicMenu
                    label={t('common.labels.actions')}
                    variant="outline"
                    icon={null}
                    iconAfter={<ChevronDownIcon size={16} />}
                    testIdKey={AccountsRouteSelectors.bulkActions.actionsMenu}
                  >
                    <MenuItem
                      id={AccountsRouteSelectors.bulkActions.keys.edit}
                      onAction={handleEditSelectedUsers(accountsStore)}
                    >
                      {t('common.labels.edit')}
                    </MenuItem>
                    <MenuItem
                      id={AccountsRouteSelectors.bulkActions.keys.export}
                      onAction={exportCsv}
                    >
                      {t('common.labels.exportCsv')}
                    </MenuItem>
                    <MenuItem
                      id={AccountsRouteSelectors.bulkActions.keys.delete}
                      onAction={handleDeleteSelectedUsers(accountsStore)}
                    >
                      {t('common.labels.delete')}
                    </MenuItem>
                  </BasicMenu>
                </>
              )}
              <Button
                testIdKey={AccountsRouteSelectors.addUserButton}
                iconBefore={<StandardIcon type="create" />}
                onClick={handleCreateUser(accountsStore)}
              >
                {t('routes.config.accounts.addUser')}
              </Button>
            </div>
          }
          rowSelection="multiple"
          urlSync={
            isAccountsListRoute
              ? {
                  routePattern: '/config/accounts',
                  urlState,
                  routeParams: {}
                }
              : undefined
          }
        />

        {isUserModalOpen && (
          <UserModal
            editUser={editUser}
            existingEmails={accountsStore.loadedAccountEmails}
            bulkEditUsers={accountsStore.bulkEditUsers}
            isOpen={isUserModalOpen}
            onClose={closeUserModal}
            onUpsertUser={handleUpsertUser({
              store: accountsStore,
              getEditUser: () => editUser,
              setUserModalLoading,
              onClose: closeUserModal
            })}
            onRemoveUserFromBulkEdit={handleRemoveUserFromBulkEdit(
              accountsStore,
              closeUserModal
            )}
            onBulkEditUsers={handleBulkEditUsers({
              store: accountsStore,
              setUserModalLoading,
              onClose: closeUserModal
            })}
            isLoading={isUserModalLoading}
          />
        )}
      </PageContent>
    </Page>
  )
})
