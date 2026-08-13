import { action } from 'mobx'
import type { UserEntity } from '@/src/entities/UserEntity'
import type {
  AccountsBulkEditUserFormData,
  AccountsRowData,
  AccountsStore,
  AccountsUpsertUserResult,
  AccountsUserFormData,
  AccountsUserModalMode
} from '@/src/stores/AccountsStore'
import { AccountsUserAlreadyExistsError } from '@/src/stores/AccountsStore'
import { type AccountsUrlState, accountsSearchSchema } from './schemas'

interface AccountsRouteMatch {
  routeId: string
  params?: object
}

interface UserModalRouteSyncOptions {
  store: AccountsStore
  matches: readonly AccountsRouteMatch[]
  isUserModalOpen: boolean
  setEditUser: (user: UserEntity | null) => void
  setUserModalLoading: (isLoading: boolean) => void
  setUserModalOpen: (isOpen: boolean) => void
}

interface UserModalSubmitOptions {
  store: AccountsStore
  getEditUser: () => UserEntity | null
  setUserModalLoading: (isLoading: boolean) => void
  onClose: () => void
}

interface BulkEditSubmitOptions {
  store: AccountsStore
  setUserModalLoading: (isLoading: boolean) => void
  onClose: () => void
}

const TRANS_BASE_DELETE_USERS = 'routes.config.accounts.bulkDeleteUsers'

function getModalFailureTitle(
  store: AccountsStore,
  mode: AccountsUserModalMode
): string {
  if (mode === 'add') {
    return store.t('routes.config.accounts.userModal.add.failure.title')
  }

  return store.t('routes.config.accounts.userModal.edit.failure.title')
}

function getModalFailureDescription(
  store: AccountsStore,
  mode: AccountsUserModalMode
): string {
  if (mode === 'add') {
    return store.t('routes.config.accounts.userModal.add.failure.description')
  }

  return store.t('routes.config.accounts.userModal.edit.failure.description')
}

function getModalSuccessTitle(
  store: AccountsStore,
  mode: AccountsUserModalMode
): string {
  if (mode === 'add') {
    return store.t('routes.config.accounts.userModal.add.success.title')
  }

  return store.t('routes.config.accounts.userModal.edit.success.title')
}

function showUpsertSuccessToast(
  store: AccountsStore,
  result: AccountsUpsertUserResult
): void {
  store.ui.toast({
    title: getModalSuccessTitle(store, result.mode),
    description:
      result.mode === 'add'
        ? store.ui.tReact(
            'routes.config.accounts.userModal.add.success.description',
            { email: result.email }
          )
        : undefined,
    variant: 'success'
  })
}

function showUpsertFailureToast(
  store: AccountsStore,
  mode: AccountsUserModalMode,
  error: unknown
): void {
  store.ui.toast({
    title: getModalFailureTitle(store, mode),
    description:
      error instanceof AccountsUserAlreadyExistsError
        ? store.t('routes.config.accounts.userModal.emailExists')
        : getModalFailureDescription(store, mode),
    variant: 'destructive'
  })
}

function showUserNotFoundToast(store: AccountsStore, email: string): void {
  store.ui.toast({
    title: store.t('common.userNotFound'),
    description: store.t('common.userNotFoundWithEmail', { email }),
    variant: 'destructive'
  })
}

function confirmDeleteUsers(store: AccountsStore, count: number) {
  return store.ui.showConfirm(
    store.tPlural(`${TRANS_BASE_DELETE_USERS}.description`, { count }),
    {
      title: store.tPlural(`${TRANS_BASE_DELETE_USERS}.title`, { count }),
      confirmLabel: store.tPlural(`${TRANS_BASE_DELETE_USERS}.confirmLabel`, {
        count
      }),
      cancelLabel: store.t('common.labels.cancel'),
      confirmButtonProps: {
        iconBefore: store.ui.createStandardIcon('delete')
      }
    }
  )
}

function getUserIdParam(match: AccountsRouteMatch): string | undefined {
  if (!match.params) {
    return undefined
  }

  const userId = Reflect.get(match.params, 'userId')
  return typeof userId === 'string' ? userId : undefined
}

function getAccountsRouteSearchSnapshot(
  store: AccountsStore
): Partial<AccountsUrlState> {
  const parsedSearch = accountsSearchSchema.safeParse(
    store.getCurrentUrlSearchSnapshot() ?? {}
  )

  if (!parsedSearch.success) {
    return {}
  }

  return parsedSearch.data
}

export function handleUserModalRouteSync({
  store,
  matches,
  isUserModalOpen,
  setEditUser,
  setUserModalLoading,
  setUserModalOpen
}: UserModalRouteSyncOptions) {
  return action((): void => {
    const createMatch = matches.find(
      match => match.routeId === '/config/accounts/add'
    )
    const editMatch = matches.find(
      match => match.routeId === '/config/accounts/$userId/edit'
    )
    const bulkEditMatch = matches.find(
      match => match.routeId === '/config/accounts/bulk-edit'
    )

    if (createMatch) {
      setEditUser(null)
      store.clearBulkEditUsers()
      setUserModalLoading(false)
      setUserModalOpen(true)
      return
    }

    if (editMatch) {
      const userId = getUserIdParam(editMatch)

      if (!userId) {
        return
      }

      const email = decodeURIComponent(userId)
      const cachedUser = store.getAccountByEmail(email)

      if (cachedUser) {
        setEditUser(cachedUser)
        store.clearBulkEditUsers()
        setUserModalLoading(false)
        setUserModalOpen(true)
        return
      }

      setUserModalLoading(true)
      void store
        .getUserEntityByEmail(email)
        .then(
          action(user => {
            if (!user) {
              showUserNotFoundToast(store, email)
              store.ui.navigate({
                to: '/config/accounts',
                search: getAccountsRouteSearchSnapshot(store)
              })
              return
            }

            setEditUser(user)
            store.clearBulkEditUsers()
            setUserModalOpen(true)
          })
        )
        .catch(
          action(error => {
            store.logger.error('Failed to load user for edit route', {
              email,
              error
            })
            showUserNotFoundToast(store, email)
            store.ui.navigate({
              to: '/config/accounts',
              search: getAccountsRouteSearchSnapshot(store)
            })
          })
        )
        .finally(
          action(() => {
            setUserModalLoading(false)
          })
        )
      return
    }

    if (bulkEditMatch) {
      if (store.bulkEditUsers.length === 0) {
        store.logger.warn(
          'No users selected for bulk edit, navigating back to Accounts route'
        )
        store.ui.navigate({
          to: '/config/accounts',
          search: getAccountsRouteSearchSnapshot(store)
        })
        return
      }

      setEditUser(null)
      setUserModalLoading(false)
      setUserModalOpen(true)
      return
    }

    if (isUserModalOpen) {
      store.clearBulkEditUsers()
      setUserModalLoading(false)
      setUserModalOpen(false)
      setTimeout(
        action(() => {
          setEditUser(null)
          store.clearBulkEditUsers()
        }),
        0
      )
    }
  })
}

export function handleCreateUser(store: AccountsStore) {
  return action((): void => {
    store.ui.navigate({
      to: '/config/accounts/add',
      search: getAccountsRouteSearchSnapshot(store)
    })
  })
}

export function handleCloseUserModal(store: AccountsStore) {
  return action((): void => {
    store.ui.navigate({
      to: '/config/accounts',
      search: getAccountsRouteSearchSnapshot(store)
    })
  })
}

export function handleEditUser(store: AccountsStore) {
  return action((rowData: AccountsRowData): void => {
    store.ui.navigate({
      to: '/config/accounts/$userId/edit',
      params: { userId: encodeURIComponent(rowData.email) },
      search: getAccountsRouteSearchSnapshot(store)
    })
  })
}

export function handleDeleteUser(store: AccountsStore) {
  return action((rowData: AccountsRowData): void => {
    void confirmDeleteUsers(store, 1).then(
      action(confirmed => {
        if (!confirmed) {
          return
        }

        void store
          .deleteUser(rowData.email)
          .then(
            action(() => {
              store.ui.toast({
                title: store.t(
                  'routes.config.accounts.deleteUserSuccessToast.title'
                ),
                description: store.t(
                  'routes.config.accounts.deleteUserSuccessToast.description',
                  { email: rowData.email }
                ),
                variant: 'success'
              })
            })
          )
          .catch(
            action(error => {
              store.logger.error('Failed to delete user from Accounts route', {
                email: rowData.email,
                error
              })
              store.ui.toast({
                title: store.t(
                  'routes.config.accounts.deleteUserErrorToast.title',
                  { email: rowData.email }
                ),
                description: store.t(
                  'routes.config.accounts.deleteUserErrorToast.description',
                  { email: rowData.email }
                ),
                variant: 'destructive'
              })
            })
          )
      })
    )
  })
}

export function handleEditSelectedUsers(store: AccountsStore) {
  return action((): void => {
    const selectedRows = store.selectedRows

    if (selectedRows.length === 0) {
      store.ui.toast({
        title: store.t('routes.config.accounts.bulkEdit.noSelection.title'),
        description: store.t(
          'routes.config.accounts.bulkEdit.noSelection.description'
        ),
        variant: 'destructive'
      })
      return
    }

    store.setBulkEditUsers(selectedRows.map(row => row.account))
    store.ui.navigate({
      to: '/config/accounts/bulk-edit',
      search: getAccountsRouteSearchSnapshot(store)
    })
  })
}

export function handleDeleteSelectedUsers(store: AccountsStore) {
  return action((): void => {
    const selectedRows = store.selectedRows

    if (selectedRows.length === 0) {
      store.logger.warn(
        'Attempted bulk delete from Accounts route without selected users'
      )
      return
    }

    const emails = selectedRows.map(row => row.email)

    void confirmDeleteUsers(store, emails.length).then(
      action(confirmed => {
        if (!confirmed) {
          return
        }

        void store
          .deleteUsers(emails)
          .then(
            action(() => {
              store.clearSelection()
              store.ui.toast({
                title: store.t(
                  'routes.config.accounts.bulkDeleteUsers.success.title_other'
                ),
                description: store.t(
                  'routes.config.accounts.bulkDeleteUsers.success.description_other',
                  { count: emails.length }
                ),
                variant: 'success'
              })
            })
          )
          .catch(
            action(error => {
              store.logger.error(
                'Failed to bulk delete users from Accounts route',
                { emails, error }
              )
              store.ui.toast({
                title: store.t(
                  'routes.config.accounts.bulkDeleteUsers.failure.title_other'
                ),
                description: store.t(
                  'routes.config.accounts.bulkDeleteUsers.failure.description_other'
                ),
                variant: 'destructive'
              })
            })
          )
      })
    )
  })
}

export function handleUpsertUser({
  store,
  getEditUser,
  setUserModalLoading,
  onClose
}: UserModalSubmitOptions) {
  return action((userData: AccountsUserFormData): void => {
    const editUser = getEditUser()
    const mode: AccountsUserModalMode = editUser ? 'edit' : 'add'

    setUserModalLoading(true)
    void store
      .upsertUser(userData, editUser)
      .then(
        action(result => {
          showUpsertSuccessToast(store, result)
          onClose()
        })
      )
      .catch(
        action(error => {
          if (!(error instanceof AccountsUserAlreadyExistsError)) {
            store.logger.error('Failed to upsert user from Accounts route', {
              email: userData.email,
              error
            })
          }

          showUpsertFailureToast(store, mode, error)
        })
      )
      .finally(
        action(() => {
          setUserModalLoading(false)
        })
      )
  })
}

export function handleRemoveUserFromBulkEdit(
  store: AccountsStore,
  onClose: () => void
) {
  return action((email: string): void => {
    store.removeUserFromBulkEdit(email)

    if (store.bulkEditUsers.length === 0) {
      onClose()
    }
  })
}

export function handleBulkEditUsers({
  store,
  setUserModalLoading,
  onClose
}: BulkEditSubmitOptions) {
  return action((userData: AccountsBulkEditUserFormData): void => {
    setUserModalLoading(true)
    void store
      .updateBulkEditUsers(userData)
      .then(
        action(() => {
          store.ui.toast({
            title: store.t(
              'routes.config.accounts.userModal.bulkEdit.success.title'
            ),
            description: store.t(
              'routes.config.accounts.userModal.bulkEdit.success.description',
              { count: userData.userEmails.length }
            ),
            variant: 'success'
          })
          onClose()
          store.clearSelection()
        })
      )
      .catch(
        action(error => {
          store.logger.error('Failed to bulk edit users from Accounts route', {
            emails: userData.userEmails,
            error
          })
          store.ui.toast({
            title: store.t(
              'routes.config.accounts.userModal.bulkEdit.failure.title'
            ),
            description: store.t(
              'routes.config.accounts.userModal.bulkEdit.failure.description'
            ),
            variant: 'destructive'
          })
        })
      )
      .finally(
        action(() => {
          setUserModalLoading(false)
        })
      )
  })
}
