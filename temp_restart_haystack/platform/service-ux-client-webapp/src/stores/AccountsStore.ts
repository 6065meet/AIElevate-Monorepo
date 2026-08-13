import type { CalendarDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import { action, computed, makeObservable, observable } from 'mobx'
import { isDefined } from '@/library-common-resources/utils/predicates'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import type { RootStore } from '@/src/stores/RootStore'
import {
  safeGetLocalStorageItem,
  safeSetLocalStorageItem
} from '../libs/helpers/localStorage'
import type { ColumnConfig } from './GridStore'
import { BaseTableStore } from './GridStore'

/**
 * Storage key for persisting AccountsStore table state in localStorage
 */
export const STORAGE_KEY = 'accounts_tableState'

/**
 * Storage key for persisting filter visibility state in localStorage
 */
export const FILTER_VISIBILITY_STORAGE_KEY = 'accounts_filterVisibility'

/**
 * Interface for row data used in AG Grid
 * TODO: Move it to an entity
 */
export interface AccountsRowData {
  email: string
  role: string
  lastSignIn: Date | undefined
  authType: string
  status: boolean
  account: UserDomain.UserAccount
  /** Only used for column declarations */
  actions: string
}

type AccountsGridFieldNames = keyof AccountsRowData

/**
 * Master column configuration - centralized definition of all columns and their default state
 */
export const COLUMNS_CONFIG: ColumnConfig<AccountsGridFieldNames>[] = [
  {
    id: 'email',
    defaultVisible: true,
    canHide: false, // Email column is always visible and cannot be hidden
    defaultOrder: 0
  },
  {
    id: 'role',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 1
  },
  {
    id: 'lastSignIn',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 2
  },
  {
    id: 'authType',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 3
  },
  {
    id: 'status',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 4
  },
  {
    id: 'actions',
    defaultVisible: true, // Actions column is always visible
    canHide: false, // Actions column is always visible and cannot be hidden
    defaultOrder: 5
  }
]

// Derive the default column visibility from the column configuration
export const DEFAULT_COLUMN_VISIBILITY = COLUMNS_CONFIG.reduce(
  (acc, column) => {
    acc[column.id] = column.defaultVisible
    return acc
  },
  {} as Record<string, boolean>
)

// Derive the default column order from the column configuration
export const DEFAULT_COLUMN_ORDER = [...COLUMNS_CONFIG]
  .sort((a, b) => a.defaultOrder - b.defaultOrder)
  .map(column => column.id)
  .filter(isDefined)

/**
 * Default page size for the accounts table
 */
export const DEFAULT_PAGE_SIZE = 25

/**
 * Default visible filters configuration
 */
export const DEFAULT_VISIBLE_FILTERS = {
  authType: true, // Auth type filter is visible by default
  status: true, // Status filter is visible by default
  role: false, // Role filter is hidden by default
  lastSignIn: false // lastSignIn filter is hidden by default
}

/**
 * Interface for visible filters configuration
 */
export interface VisibleFilters {
  authType: boolean
  status: boolean
  role: boolean
  lastSignIn: boolean
}

/**
 * Manages accounts table state, filters, and configuration with localStorage persistence
 */
export class AccountsStore extends BaseTableStore<AccountsRowData> {
  @observable private $selectedEmails: string[] = []
  @observable private $selectedAuthTypes: string[] = []
  @observable private $selectedStatuses: string[] = []
  @observable private $selectedRoles: string[] = []
  @observable
  private $selectedLastSignInRange: RangeValue<CalendarDate> | null = null
  @observable private $visibleFilters: VisibleFilters = {
    ...DEFAULT_VISIBLE_FILTERS
  }
  @observable private $lastSignInFilterKey: number = 0
  @observable private $ensureEmailsVisible: string[] = []
  @observable private $suppressResetEnsureEmailsVisible: boolean = false
  @observable private $bulkEditUsers: UserDomain.UserAccount[] = []

  constructor(rootStore: RootStore) {
    const config = {
      tableName: 'accounts',
      storageKey: STORAGE_KEY,
      columnsConfig: COLUMNS_CONFIG,
      defaultColumnVisibility: DEFAULT_COLUMN_VISIBILITY,
      defaultColumnOrder: DEFAULT_COLUMN_ORDER,
      defaultPageSize: DEFAULT_PAGE_SIZE
    }

    super(rootStore, config)

    makeObservable(this)
  }

  /**
   * Load persisted filter visibility or use defaults.
   */
  @action
  init() {
    const persistedFilterVisibility = this._loadFilterVisibility()

    if (persistedFilterVisibility) {
      this.$visibleFilters = persistedFilterVisibility
    }
  }

  /**
   * Public Methods
   */

  /**
   * Computed Properties
   */

  /**
   * Gets the selected email filters
   */
  @computed
  get selectedEmails(): string[] {
    return this.$selectedEmails
  }

  /**
   * Gets the selected auth type filters
   */
  @computed
  get selectedAuthTypes(): string[] {
    return this.$selectedAuthTypes
  }

  /**
   * Gets the selected status filters
   */
  @computed
  get selectedStatuses(): string[] {
    return this.$selectedStatuses
  }

  /**
   * Gets the selected role filters
   */
  @computed
  get selectedRoles(): string[] {
    return this.$selectedRoles
  }

  /**
   * Gets the selected last sign-in date range filter
   */
  @computed
  get selectedLastSignInRange(): RangeValue<CalendarDate> | null {
    return this.$selectedLastSignInRange
  }

  /**
   * Returns true if any filter (email, auth type, status, role, or last sign-in range) is active.
   */
  @computed
  get hasActiveFilters(): boolean {
    return (
      this.$selectedEmails.length > 0 ||
      this.$selectedAuthTypes.length > 0 ||
      this.$selectedStatuses.length > 0 ||
      this.$selectedRoles.length > 0 ||
      this.$selectedLastSignInRange !== null
    )
  }

  /**
   * Gets the visible filters configuration
   */
  @computed
  get visibleFilters(): VisibleFilters {
    return this.$visibleFilters
  }

  /**
   * Gets the last sign-in filter key for forcing re-renders
   */
  @computed
  get lastSignInFilterKey(): number {
    return this.$lastSignInFilterKey
  }

  /**
   * Gets the emails that should be ensured visible
   */
  @computed
  get ensureEmailsVisible(): string[] {
    return this.$ensureEmailsVisible
  }

  /**
   * Gets whether to suppress resetting ensure emails visible
   */
  @computed
  get suppressResetEnsureEmailsVisible(): boolean {
    return this.$suppressResetEnsureEmailsVisible
  }

  /**
   * Gets the bulk edit users for cross-navigation state preservation
   */
  @computed
  get bulkEditUsers(): UserDomain.UserAccount[] {
    return this.$bulkEditUsers
  }

  /**
   * Actions
   */

  /**
   * Sets the selected email filters
   */
  @action
  setSelectedEmails(emails: string[]): void {
    this.$selectedEmails = emails
  }

  /**
   * Sets the selected auth type filters
   */
  @action
  setSelectedAuthTypes(authTypes: string[]): void {
    this.$selectedAuthTypes = authTypes
  }

  /**
   * Sets the selected status filters
   */
  @action
  setSelectedStatuses(statuses: string[]): void {
    this.$selectedStatuses = statuses
  }

  /**
   * Sets the selected role filters
   */
  @action
  setSelectedRoles(roles: string[]): void {
    this.$selectedRoles = roles
  }

  /**
   * Sets the selected last sign-in date range filter
   */
  @action
  setSelectedLastSignInRange(range: RangeValue<CalendarDate> | null): void {
    this.$selectedLastSignInRange = range
  }

  /**
   * Sets the visible filters configuration
   */
  @action
  setVisibleFilters(filters: VisibleFilters): void {
    this.$visibleFilters = filters
    this._saveFilterVisibility()
  }

  /**
   * Updates a specific visible filter
   */
  @action
  updateVisibleFilter(
    filterKey: keyof VisibleFilters,
    isVisible: boolean
  ): void {
    this.$visibleFilters = {
      ...this.$visibleFilters,
      [filterKey]: isVisible
    }
    this._saveFilterVisibility()
  }

  /**
   * Increments the last sign-in filter key
   */
  @action
  incrementLastSignInFilterKey(): void {
    this.$lastSignInFilterKey += 1
  }

  /**
   * Sets the emails that should be ensured visible
   */
  @action
  setEnsureEmailsVisible(emails: string[]): void {
    this.$ensureEmailsVisible = emails
  }

  /**
   * Sets whether to suppress resetting ensure emails visible
   */
  @action
  setSuppressResetEnsureEmailsVisible(suppress: boolean): void {
    this.$suppressResetEnsureEmailsVisible = suppress
  }

  /**
   * Sets the bulk edit users for cross-navigation state preservation
   */
  @action
  setBulkEditUsers(users: UserDomain.UserAccount[]): void {
    this.$bulkEditUsers = users
  }

  /**
   * Clears the email filter
   */
  @action
  clearEmailFilter(): void {
    this.$selectedEmails = []
  }

  /**
   * Clears the auth type filter
   */
  @action
  clearAuthTypeFilter(): void {
    if (this.$selectedAuthTypes.length > 0) {
      this.$selectedAuthTypes = []
    }
  }

  /**
   * Clears the status filter
   */
  @action
  clearStatusFilter(): void {
    if (this.$selectedStatuses.length > 0) {
      this.$selectedStatuses = []
    }
  }

  /**
   * Clears the role filter
   */
  @action
  clearRoleFilter(): void {
    if (this.$selectedRoles.length > 0) {
      this.$selectedRoles = []
    }
  }

  /**
   * Clears the last sign-in filter
   */
  @action
  clearLastSignInFilter(): void {
    if (this.$selectedLastSignInRange) {
      this.$selectedLastSignInRange = null
      this.incrementLastSignInFilterKey()
    }
  }

  /**
   * Clears all filters and resets to defaults
   */
  @action
  clearAllFilters(): void {
    this.clearEmailFilter()
    this.clearAuthTypeFilter()
    this.clearStatusFilter()
    this.clearRoleFilter()
    this.clearLastSignInFilter()
    this.setVisibleFilters({ ...DEFAULT_VISIBLE_FILTERS })
    this.incrementLastSignInFilterKey()
    this.resetEnsureEmailsVisible()
  }

  /**
   * Clears the bulk edit users
   */
  @action
  clearBulkEditUsers(): void {
    this.$bulkEditUsers = []
  }

  /**
   * Resets ensure emails visible to empty array
   */
  @action
  resetEnsureEmailsVisible(): void {
    if (
      this.$suppressResetEnsureEmailsVisible ||
      this.$ensureEmailsVisible.length === 0
    ) {
      return
    }
    this.setEnsureEmailsVisible([])
  }

  /**
   * Private Methods
   */

  /**
   * Load filter visibility from localStorage
   */
  private _loadFilterVisibility(): VisibleFilters | null {
    const stored = safeGetLocalStorageItem<VisibleFilters>(
      this.environment.localStorage,
      FILTER_VISIBILITY_STORAGE_KEY,
      {
        parseJson: true
      }
    )
    return stored as VisibleFilters | null
  }

  /**
   * Save filter visibility to localStorage
   */
  private _saveFilterVisibility(): void {
    safeSetLocalStorageItem(
      this.environment.localStorage,
      FILTER_VISIBILITY_STORAGE_KEY,
      this.$visibleFilters
    )
  }

  /**
   * Static Methods
   */
}
