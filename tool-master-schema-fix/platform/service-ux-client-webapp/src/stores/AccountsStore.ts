import type { ColDef } from 'ag-grid-community'
import { action, computed, makeObservable, observable } from 'mobx'
import { isFetchClientError } from '@/library-common-resources/http'
import { TestSelectors } from '@/library-common-resources/testing'
import { extractDistinctValues } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { UserFieldMapping } from '@/library-common-resources/validators/domains/User/UserGet'
import type {
  ACCOUNTS_ALL_COLUMNS,
  ACCOUNTS_FILTER_KEYS,
  ACCOUNTS_SORTABLE_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences'
import type { AccountsUrlState } from '@/src/components/routes/ConfigRoute/AccountsRoute/schemas'
import {
  getRoleDisplayName,
  getRolesWithDisplayNames
} from '@/src/constants/UserRoles'
import { UserEntity } from '@/src/entities/UserEntity'
import type { RootStore } from '@/src/stores/RootStore'
import type {
  DataGridFilterConfig,
  PaginatedFilterOptionsResponse
} from './GridStore'
import {
  BaseDataGridStore,
  buildPaginatedFilterOptions,
  resolveFilterOptionsPageRequest,
  resolveFilterOptionsTotalCount
} from './GridStore'

type AuthType = NonNullable<UserDomain.UserAccount['authTypes']>[number]
export type AccountsSortableColumnId =
  (typeof ACCOUNTS_SORTABLE_COLUMNS)[number]
export type AccountsFilterKey = (typeof ACCOUNTS_FILTER_KEYS)[number]
export type AccountsColumnId = (typeof ACCOUNTS_ALL_COLUMNS)[number]

const AUTH_TYPE_VALUES: AuthType[] = [
  'MICROSOFT',
  'GOOGLE',
  'MAGICLINK',
  'SAML'
]

export interface AccountsRowData {
  email: string
  name: string
  role: string
  lastSignIn: Date | undefined
  authType: string
  status: boolean
  account: UserEntity
  actions: string
}

export interface AccountsUserFormData {
  email: string
  role: string
  active: boolean
}

export interface AccountsBulkEditUserFormData {
  userEmails: string[]
  role: string
  active: boolean
}

export type AccountsUserModalMode = 'add' | 'edit'

export interface AccountsUpsertUserResult {
  mode: AccountsUserModalMode
  email: string
}

export class AccountsUserAlreadyExistsError extends Error {
  readonly email: string

  constructor(email: string) {
    super(`User already exists: ${email}`)
    this.name = 'AccountsUserAlreadyExistsError'
    this.email = email
  }
}

export class AccountsInvalidUserRoleError extends Error {
  readonly role: string

  constructor(role: string) {
    super(`Invalid user role: ${role}`)
    this.name = 'AccountsInvalidUserRoleError'
    this.role = role
  }
}

export class AccountsStore extends BaseDataGridStore<
  AccountsRowData,
  AccountsColumnId,
  AccountsSortableColumnId,
  AccountsFilterKey,
  AccountsUrlState
> {
  @observable private $bulkEditUsers: UserEntity[] = []
  @observable private $accountsByEmail = new Map<string, UserEntity>()

  constructor(rootStore: RootStore) {
    super(rootStore, {
      gridName: 'accounts',
      filterPreferenceName: 'grid-filter-state-accounts',
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          email: 'emails',
          name: 'names',
          authType: 'authTypes',
          status: 'statuses',
          role: 'roles',
          lastSignIn: 'lastSignIns'
        },
        sortUrlKey: 'sort',
        sortOrderUrlKey: 'sortOrder'
      },
      createColumnDefinitions: () => [],
      filterConfigs: AccountsStore._createFilterConfigs(rootStore),
      // Typing a displayed account status ("Enabled"/"Disabled") or authentication
      // type ("Magic Link", "Google", …) scopes the search to that value. Typing
      // the Last Sign-In date matches the whole day; typing the full date+time
      // matches that minute (both locale-aware).
      typedSearch: {
        dateTimeFields: [UserFieldMapping.columnIdToField.lastSignIn],
        statusFields: [
          {
            field: UserFieldMapping.columnIdToField.status,
            options: [
              {
                value: 'true',
                label: rootStore.i18nHelpers.t('common.status.enabled')
              },
              {
                value: 'false',
                label: rootStore.i18nHelpers.t('common.status.disabled')
              }
            ]
          },
          {
            field: UserFieldMapping.columnIdToField.authType,
            options: AUTH_TYPE_VALUES.map(authType => ({
              value: authType,
              label: AccountsStore._getAuthTypeLabel(
                authType,
                rootStore.i18nHelpers.t
              )
            }))
          }
        ]
      },
      searchAriaLabel: rootStore.i18nHelpers.t(
        'components.textField.searchPlaceholder'
      ),
      rowModelType: 'serverSide',
      cacheBlockSize: 50,
      serverSideInitialRowCount: 50,
      getRowId: params => params.data.email,
      customEmptyMessage: {
        title: rootStore.i18nHelpers.t('routes.config.accounts.title'),
        description: rootStore.i18nHelpers.t(
          'routes.config.accounts.description'
        )
      },
      defaultColDef: {
        flex: 1,
        minWidth: 160,
        resizable: true,
        sortable: false,
        filter: false
      } satisfies Partial<ColDef<AccountsRowData>>
    })

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Resolves a user entity by email, preferring the local cache and falling
   * back to the accounts API.
   */
  async getUserEntityByEmail(email: string): Promise<UserEntity | null> {
    const normalizedEmail = AccountsStore._normalizeEmail(email)
    const cachedUser = this.getAccountByEmail(normalizedEmail)

    if (cachedUser) {
      return cachedUser
    }

    try {
      const response = await this.environment.restService.getUserByEmail({
        email: normalizedEmail
      })
      const user = UserEntity.fromUser(response.user)
      this.cacheAccount(user)
      return user
    } catch (error) {
      if (isFetchClientError(error) && error.response?.status === 404) {
        return null
      }

      throw error
    }
  }

  getAccountByEmail(email: string): UserEntity | undefined {
    return this.$accountsByEmail.get(AccountsStore._normalizeEmail(email))
  }

  async upsertUser(
    userData: AccountsUserFormData,
    editUser: UserEntity | null
  ): Promise<AccountsUpsertUserResult> {
    const email = AccountsStore._normalizeEmail(userData.email)
    const parsedRole = this._parseRole(userData.role)
    const mode: AccountsUserModalMode = editUser ? 'edit' : 'add'

    if (!editUser) {
      const existingUser = await this.getUserEntityByEmail(email)

      if (existingUser) {
        throw new AccountsUserAlreadyExistsError(email)
      }
    }

    await this.environment.restService.postUserUpsert({
      user: {
        email,
        roles: [parsedRole],
        active: userData.active
      }
    })

    this.removeCachedAccount(email)
    this.refreshGrid()

    return { mode, email }
  }

  async deleteUser(email: string): Promise<void> {
    const normalizedEmail = AccountsStore._normalizeEmail(email)

    await this.environment.restService.deleteUser({ email: normalizedEmail })
    this.removeCachedAccount(normalizedEmail)
    this.refreshGrid()
  }

  async deleteUsers(emails: string[]): Promise<void> {
    const normalizedEmails = emails.map(AccountsStore._normalizeEmail)

    await this.environment.restService.postBulkDeleteUsers({
      emails: normalizedEmails
    })
    this.removeCachedAccounts(normalizedEmails)
    this.clearBulkEditUsers()
    this.refreshGrid()
  }

  async updateBulkEditUsers(
    userData: AccountsBulkEditUserFormData
  ): Promise<void> {
    const parsedRole = this._parseRole(userData.role)
    const emails = userData.userEmails.map(AccountsStore._normalizeEmail)

    await this.environment.restService.postBulkEditUsers({
      emails,
      properties: {
        roles: [parsedRole],
        active: userData.active
      }
    })

    this.removeCachedAccounts(emails)
    this.clearBulkEditUsers()
    this.refreshGrid()
  }

  /**
   * Protected Utility Methods
   */

  protected async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: AccountsRowData[]; totalRows: number }> {
    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      selectedFilters: this.selectedFilters,
      searchText: this.searchInput,
      searchExtraAlternatives: this.searchExtraAlternatives,
      sortModel: this.sortModel,
      fieldMapping: UserFieldMapping
    })

    const response = await this.environment.restService.getUsers(queryParams)
    const rows = response.data.map(item =>
      AccountsStore.userListItemToRowData(item, this.t)
    )

    this.cacheAccounts(rows.map(row => row.account))

    return {
      rows,
      totalRows: BaseDataGridStore.calculateTotalRows(
        response.metadata.pagination,
        rows.length
      )
    }
  }

  protected formatRecordCountLabel(count: number, isFiltered: boolean): string {
    if (isFiltered) {
      return this.tPlural('components.dataGrid.recordCount.results', { count })
    }

    return this.tPlural('components.dataGrid.recordCount.totalRecords', {
      count
    })
  }

  /**
   * Computed Properties
   */

  @computed
  get bulkEditUsers(): UserEntity[] {
    return this.$bulkEditUsers
  }

  @computed
  get loadedAccountEmails(): string[] {
    return Array.from(this.$accountsByEmail.keys())
  }

  /**
   * Actions
   */

  @action
  setBulkEditUsers(users: UserEntity[]): void {
    this.$bulkEditUsers = users
  }

  @action
  removeUserFromBulkEdit(email: string): void {
    const normalizedEmail = AccountsStore._normalizeEmail(email)
    this.$bulkEditUsers = this.$bulkEditUsers.filter(
      user => AccountsStore._normalizeEmail(user.email) !== normalizedEmail
    )
  }

  @action
  clearBulkEditUsers(): void {
    this.$bulkEditUsers = []
  }

  @action
  cacheAccount(account: UserEntity): void {
    this.$accountsByEmail.set(
      AccountsStore._normalizeEmail(account.email),
      account
    )
  }

  @action
  cacheAccounts(accounts: UserEntity[]): void {
    for (const account of accounts) {
      this.cacheAccount(account)
    }
  }

  @action
  removeCachedAccount(email: string): void {
    this.$accountsByEmail.delete(AccountsStore._normalizeEmail(email))
  }

  @action
  removeCachedAccounts(emails: string[]): void {
    for (const email of emails) {
      this.removeCachedAccount(email)
    }
  }

  /**
   * Static Methods
   */

  static userListItemToRowData(
    item: UserDomain.UserGetListParamsData,
    t: (key: string) => string
  ): AccountsRowData {
    return AccountsStore.userToRowData(UserEntity.fromUser(item.user), t)
  }

  static userToRowData(
    user: UserEntity,
    t: (key: string) => string
  ): AccountsRowData {
    return {
      email: user.email,
      name: user.name,
      role: AccountsStore._formatRoles(user.roles, t),
      lastSignIn: user.lastSignInDate,
      authType: AccountsStore._formatAuthTypes(user.authTypes, t),
      status: user.active,
      account: user,
      actions: ''
    }
  }

  /**
   * Private Methods
   */

  private _parseRole(role: string): UserDomain.UserRoleEnum {
    const parsedRole = UserDomain.validators.UserRoleEnumSchema.safeParse(role)

    if (!parsedRole.success) {
      throw new AccountsInvalidUserRoleError(role)
    }

    return parsedRole.data
  }

  private static _normalizeEmail(email: string): string {
    return email.trim().toLowerCase()
  }

  private static async _fetchDistinctFieldOptions(
    rootStore: RootStore,
    filterKey: AccountsFilterKey,
    searchTerm: string,
    page?: number
  ): Promise<PaginatedFilterOptionsResponse> {
    const field = UserFieldMapping.columnIdToField[filterKey]
    const { startRow, pageSize } = resolveFilterOptionsPageRequest(page)

    if (!field) {
      return buildPaginatedFilterOptions([], false, 0)
    }

    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      selectedFilters: {},
      fieldMapping: UserFieldMapping,
      distinctFields: [field],
      advancedFilters: searchTerm
        ? [
            {
              field,
              operator: 'contains',
              value: searchTerm
            }
          ]
        : undefined
    })

    const response =
      await rootStore.environment.restService.getUsers(queryParams)
    const values = extractDistinctValues(response, field)

    return buildPaginatedFilterOptions(
      values,
      response.metadata.pagination?.hasMore ?? false,
      resolveFilterOptionsTotalCount(response.metadata.pagination)
    )
  }

  private static _createFilterConfigs(
    rootStore: RootStore
  ): DataGridFilterConfig<AccountsFilterKey>[] {
    const { t, tPlural } = rootStore.i18nHelpers

    return [
      {
        filterKey: 'email',
        testIdKey:
          TestSelectors.pages.AccountsRouteSelectors.filters.emailFilter,
        lang: {
          placeholder: t('routes.config.accounts.filters.email.placeholder'),
          selectedCountLabel: ({ count }) =>
            t('routes.config.accounts.filters.email.selectedCountLabel', {
              count
            }),
          totalCountLabel: ({ count }) =>
            tPlural('routes.config.accounts.filters.email.totalCountLabel', {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural('routes.config.accounts.filters.email.activeFilterLabel', {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: (searchTerm, page) =>
          AccountsStore._fetchDistinctFieldOptions(
            rootStore,
            'email',
            searchTerm,
            page
          )
      },
      {
        filterKey: 'name',
        testIdKey:
          TestSelectors.pages.AccountsRouteSelectors.filters.nameFilter,
        lang: {
          placeholder: t('routes.config.accounts.filters.name.placeholder'),
          selectedCountLabel: ({ count }) =>
            t('routes.config.accounts.filters.name.selectedCountLabel', {
              count
            }),
          totalCountLabel: ({ count }) =>
            tPlural('routes.config.accounts.filters.name.totalCountLabel', {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural('routes.config.accounts.filters.name.activeFilterLabel', {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: (searchTerm, page) =>
          AccountsStore._fetchDistinctFieldOptions(
            rootStore,
            'name',
            searchTerm,
            page
          )
      },
      {
        filterKey: 'authType',
        testIdKey:
          TestSelectors.pages.AccountsRouteSelectors.filters.authTypeFilter,
        lang: {
          placeholder: t('routes.config.accounts.filters.authType.placeholder'),
          selectedCountLabel: ({ count }) =>
            t('routes.config.accounts.filters.authType.selectedCountLabel', {
              count
            }),
          totalCountLabel: ({ count }) =>
            tPlural('routes.config.accounts.filters.authType.totalCountLabel', {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(
              'routes.config.accounts.filters.authType.activeFilterLabel',
              {
                count,
                first: firstLabel ?? ''
              }
            )
        },
        staticOptions: AUTH_TYPE_VALUES.map(authType => ({
          value: authType,
          label: AccountsStore._getAuthTypeLabel(authType, t)
        }))
      },
      {
        filterKey: 'status',
        testIdKey:
          TestSelectors.pages.AccountsRouteSelectors.filters.statusFilter,
        lang: {
          placeholder: t('routes.config.accounts.filters.status.placeholder'),
          selectedCountLabel: ({ count }) =>
            t('routes.config.accounts.filters.status.selectedCountLabel', {
              count
            }),
          totalCountLabel: ({ count }) =>
            tPlural('routes.config.accounts.filters.status.totalCountLabel', {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural('routes.config.accounts.filters.status.activeFilterLabel', {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions: [
          { value: 'true', label: t('common.status.enabled') },
          { value: 'false', label: t('common.status.disabled') }
        ]
      },
      {
        filterKey: 'role',
        testIdKey:
          TestSelectors.pages.AccountsRouteSelectors.filters.roleFilter,
        lang: {
          placeholder: t('routes.config.accounts.filters.role.placeholder'),
          selectedCountLabel: ({ count }) =>
            t('routes.config.accounts.filters.role.selectedCountLabel', {
              count
            }),
          totalCountLabel: ({ count }) =>
            tPlural('routes.config.accounts.filters.role.totalCountLabel', {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural('routes.config.accounts.filters.role.activeFilterLabel', {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions: getRolesWithDisplayNames(t).map(role => ({
          value: role.id,
          label: role.name
        }))
      },
      {
        filterKey: 'lastSignIn',
        filterType: 'dateRange',
        testIdKey:
          TestSelectors.pages.AccountsRouteSelectors.filters.lastSignInFilter,
        lang: {
          placeholder: t('routes.config.accounts.filters.lastSignIn.label'),
          selectedCountLabel: ({ count }) => String(count),
          totalCountLabel: ({ count }) => String(count),
          activeFilterLabel: () =>
            t('routes.config.accounts.filters.lastSignIn.label')
        }
      }
    ]
  }

  private static _formatRoles(
    roles: UserDomain.UserRoleEnum[],
    t: (key: string) => string
  ): string {
    return roles.map(role => getRoleDisplayName(role, t)).join(', ')
  }

  private static _formatAuthTypes(
    authTypes: UserDomain.UserAccount['authTypes'],
    t: (key: string) => string
  ): string {
    return (
      authTypes
        ?.map(authType => AccountsStore._getAuthTypeLabel(authType, t))
        .join(', ') ?? ''
    )
  }

  private static _getAuthTypeLabel(
    authType: AuthType,
    t: (key: string) => string
  ): string {
    switch (authType) {
      case 'MICROSOFT':
        return t('routes.config.accounts.userModal.microsoft')
      case 'GOOGLE':
        return t('routes.config.accounts.userModal.google')
      case 'MAGICLINK':
        return t('routes.config.accounts.userModal.magiclink')
      case 'SAML':
        return t('routes.config.accounts.userModal.saml')
    }
  }
}
