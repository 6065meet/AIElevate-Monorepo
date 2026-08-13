import type { CalendarDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import { action, computed, makeObservable, observable } from 'mobx'
import { ensureValue } from '@/library-common-resources/utils/guards'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type {
  ContractFilterDateRangeType,
  ContractFilterType,
  ContractPickerFilterType,
  FilterOptionsResult
} from '@/src/components/routes/TruePayRoute/ContractsRoute/types'
import type { ContractsUrlState } from '@/src/components/routes/TruePayRoute/ContractsRoute/urlStateUtils'
import { ContractChargesStoreManager } from '@/src/stores/ContractChargesStoreManager'
import { ContractDetailsStoreManager } from '@/src/stores/ContractDetailsStoreManager'
import { ContractModifiersStoreManager } from '@/src/stores/ContractModifiersStoreManager'
import { ContractProvisionsStoreManager } from '@/src/stores/ContractProvisionsStoreManager'
import type { RootStore } from '@/src/stores/RootStore'
import {
  safeGetLocalStorageItem,
  safeSetLocalStorageItem
} from '../libs/helpers/localStorage'
import type { ColumnConfig } from './GridStore'
import { BaseTableStore } from './GridStore'

/**
 * Storage key for persisting ContractsStore table state in localStorage
 */
export const STORAGE_KEY = 'contracts_tableState'

/**
 * Storage key for persisting filter visibility state in localStorage
 */
export const FILTER_VISIBILITY_STORAGE_KEY = 'contracts_filterVisibility'

/**
 * Query key factory for contracts-related queries
 */
export const contractsKeys = {
  all: ['contracts'] as const,
  list: (request: ContractDomain.ContractsGetRequest) =>
    [...contractsKeys.all, 'list', request] as const,
  payers: () => [...contractsKeys.all, 'payers'] as const
}

/**
 * Interface for row data used in AG Grid
 * Note: The `contract` field contains the full contract object with all metadata,
 * so additional fields like _uploadUrl should be accessed through contract._uploadUrl
 */
export interface ContractsRowData {
  id: string
  contractName: string
  payer: string
  organizationIds: string[]
  effectiveDate: Date
  endDate: Date
  status: ContractDomain.ContractStatusEnum
  contract: ContractDomain.Contract
  /** Only used for column declarations */
  actions: string
}

type ContractsGridFieldNames = keyof ContractsRowData

/**
 * Valid sortable fields that can be used in URL parameters
 */
export type SortableContractField = NonNullable<ContractsUrlState['sort']>

/**
 * Master column configuration - centralized definition of all columns and their default state
 */
export const COLUMNS_CONFIG: ColumnConfig<ContractsGridFieldNames>[] = [
  {
    id: 'contractName',
    defaultVisible: true,
    canHide: false, // Contract name column is always visible and cannot be hidden
    defaultOrder: 0
  },
  {
    id: 'payer',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 1
  },
  {
    id: 'organizationIds',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 2
  },
  {
    id: 'effectiveDate',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 3
  },
  {
    id: 'endDate',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 4
  },
  {
    id: 'status',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 5
  },
  {
    id: 'actions',
    defaultVisible: true, // Actions column is always visible
    canHide: false, // Actions column is always visible and cannot be hidden
    defaultOrder: 6
  }
]

// Derive the default column visibility from the column configuration
export const DEFAULT_COLUMN_VISIBILITY = COLUMNS_CONFIG.reduce(
  (acc, column) => {
    acc[column.id] = column.defaultVisible
    return acc
  },
  ensureValue<Record<string, boolean>>({})
)

// Derive the default column order from the column configuration
export const DEFAULT_COLUMN_ORDER = [...COLUMNS_CONFIG]
  .sort((a, b) => a.defaultOrder - b.defaultOrder)
  .map(column => column.id)

/**
 * Default page size for the contracts table
 */
export const DEFAULT_PAGE_SIZE = 10

/**
 * All filter types in order
 * This array defines the canonical order and set of all available filter types
 */
export const FILTER_TYPES: ContractFilterType[] = [
  'contractName',
  'payer',
  'organizationIds',
  'effectiveDate',
  'endDate',
  'status'
] as const

/**
 * Feature flags for enabling/disabling filters entirely
 * Set to false to completely remove a filter from the UI and logic
 */
export const ENABLED_FILTERS: Record<ContractFilterType, boolean> = {
  payer: true,
  organizationIds: false, // organizations is disabled for now, set to true to enable and allow filtering on organizations
  status: true,
  contractName: true,
  effectiveDate: false, // effectiveDate filter is disabled for now, set to true to enable
  endDate: false // endDate filter is disabled for now, set to true to enable
}

/**
 * Interface for enabled filters configuration
 */
export interface EnabledFilters {
  payer: boolean
  organizationIds: boolean
  status: boolean
  contractName: boolean
  effectiveDate: boolean
  endDate: boolean
}

/**
 * Default visible filters configuration
 * Only includes filters that are enabled
 */
export const DEFAULT_VISIBLE_FILTERS = {
  payer: ENABLED_FILTERS.payer,
  organizationIds: ENABLED_FILTERS.organizationIds,
  status: ENABLED_FILTERS.status,
  contractName: ENABLED_FILTERS.contractName,
  effectiveDate: false, // Hidden by default
  endDate: false // Hidden by default
}

/**
 * Interface for visible filters configuration
 */
export interface VisibleFilters {
  payer: boolean
  organizationIds: boolean
  status: boolean
  contractName: boolean
  effectiveDate: boolean
  endDate: boolean
}

/**
 * Helper to get all filter keys from VisibleFilters type
 * Used throughout the store to avoid manually listing keys
 */
const VISIBLE_FILTER_KEYS: Array<keyof VisibleFilters> = [
  'payer',
  'organizationIds',
  'status',
  'contractName',
  'effectiveDate',
  'endDate'
] as const

/**
 * Manages contracts table state, filters, and configuration with localStorage persistence
 */
export class ContractsStore extends BaseTableStore<ContractsRowData> {
  @observable private $search?: string
  @observable private $selectedPayers: string[] = []
  @observable private $selectedOrganizationIds: string[] = []
  @observable private $selectedStatuses: ContractDomain.ContractStatusEnum[] =
    []
  @observable private $selectedContractNames: string[] = []
  @observable
  private $selectedEffectiveDateRange: RangeValue<CalendarDate> | null = null
  @observable private $selectedEndDateRange: RangeValue<CalendarDate> | null =
    null
  @observable private $effectiveDateFilterKey: number = 0
  @observable private $endDateFilterKey: number = 0
  @observable private $visibleFilters: VisibleFilters = {
    ...DEFAULT_VISIBLE_FILTERS
  }
  @observable private $contracts: ContractDomain.Contract[] = []
  @observable private $isLoading = false
  @observable private $error: Error | null = null
  private _urlStateApplied = false // Track if URL state was applied to prevent localStorage override
  private $contractDetailsStoreManager: ContractDetailsStoreManager
  private $contractChargesStoreManager: ContractChargesStoreManager
  private $contractModifiersStoreManager: ContractModifiersStoreManager
  private $contractProvisionsStoreManager: ContractProvisionsStoreManager

  constructor(rootStore: RootStore) {
    const config = {
      tableName: 'contracts',
      storageKey: STORAGE_KEY,
      columnsConfig: COLUMNS_CONFIG,
      defaultColumnVisibility: DEFAULT_COLUMN_VISIBILITY,
      defaultColumnOrder: DEFAULT_COLUMN_ORDER,
      defaultPageSize: DEFAULT_PAGE_SIZE
    }

    super(rootStore, config)

    this.$contractDetailsStoreManager = new ContractDetailsStoreManager(
      rootStore
    )
    this.$contractChargesStoreManager = new ContractChargesStoreManager(
      rootStore
    )
    this.$contractModifiersStoreManager = new ContractModifiersStoreManager(
      rootStore
    )
    this.$contractProvisionsStoreManager = new ContractProvisionsStoreManager(
      rootStore
    )

    makeObservable(this)
  }

  /**
   * Initialize the store and load contracts
   */
  async init() {
    // Load contracts on initialization
    await this.loadContracts({})

    // Load persisted filter visibility from localStorage
    // Only do this if URL state wasn't already applied
    // This prevents localStorage from overriding URL-driven state
    if (!this._urlStateApplied) {
      const persistedFilterVisibility = this._loadFilterVisibility()

      if (persistedFilterVisibility) {
        this.setVisibleFilters(persistedFilterVisibility)
      }
    }
  }

  /**
   * Load contracts from the API using TanStack Query
   */
  async loadContracts(
    request: ContractDomain.ContractsGetRequest
  ): Promise<void> {
    this._setIsLoading(true)
    this._setError(null)

    try {
      const response = await this.environment.queryClient.fetchQuery({
        queryKey: contractsKeys.list(request),
        queryFn:
          async (): Promise<ContractDomain.ContractsGetPaginatedResponse> => {
            // Call the contracts REST API to get contracts
            return await this.environment.contractsRestService.getContracts(
              request
            )
          },
        staleTime: 1000 * 60 * 5, // 5 minutes - consider data fresh for 5 minutes
        gcTime: 1000 * 60 * 30 // 30 minutes - keep in cache for 30 minutes
      })
      // Extract docs array from paginated response
      this._setContracts(response.docs)
    } catch (error) {
      this.logger.error('Failed to load contracts', error)
      this._setError(error as Error)
    } finally {
      setTimeout(() => {
        this._setIsLoading(false)
      }, 300) // Slight delay to prevent flicker
    }
  }

  /**
   * Invalidate and refetch contracts
   */
  async refreshContracts(): Promise<void> {
    await this.environment.queryClient.invalidateQueries({
      queryKey: contractsKeys.all
    })
    await this.loadContracts({})
  }

  /**
   * Public Methods
   */

  /**
   * Gets or creates a ContractDetailsStore for the specified contract ID
   */
  getDetailsStore(contractId: string) {
    return this.$contractDetailsStoreManager.getStore(contractId)
  }

  /**
   * Gets or creates a ContractChargesStore for the specified contract ID
   */
  getChargesStore(contractId: string) {
    return this.$contractChargesStoreManager.getStore(contractId)
  }

  /**
   * Gets or creates a ContractProvisionsStore for the specified contract ID
   */
  getProvisionsStore(contractId: string) {
    return this.$contractProvisionsStoreManager.getStore(contractId)
  }

  /**
   * Gets or creates a ContractModifiersStore for the specified contract ID
   */
  getModifiersStore(contractId: string) {
    return this.$contractModifiersStoreManager.getStore(contractId)
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the raw contracts data
   */
  @computed
  get contracts(): ContractDomain.Contract[] {
    return this.$contracts
  }

  /**
   * Gets all filter types in the correct order
   * Generated from the keys of ENABLED_FILTERS
   */
  @computed
  get filterTypes(): ContractFilterType[] {
    return FILTER_TYPES
  }

  /**
   * Converts contracts to row data for the table
   */
  @computed
  get rowData(): ContractsRowData[] {
    return this.$contracts.map(contract => ({
      id: contract.id,
      contractName: contract.contractName,
      payer: contract.payer,
      organizationIds: contract.organizationIds,
      effectiveDate: new Date(contract.effectiveDate),
      endDate: new Date(contract.endDate),
      status: contract.status,
      contract,
      actions: ''
    }))
  }

  /**
   * Gets the filtered row data with all filters applied
   */
  @computed
  get filteredRowData(): ContractsRowData[] {
    let filtered = this.rowData

    // Apply search filter
    const searchText = this.search
    if (searchText?.trim()) {
      const search = searchText.toLowerCase()
      filtered = filtered.filter(
        row =>
          row.contractName.toLowerCase().includes(search) ||
          row.payer.toLowerCase().includes(search) ||
          row.organizationIds.some(orgId =>
            orgId.toLowerCase().includes(search)
          )
      )
    }

    // Apply payer filter
    if (this.enabledFilters.payer && this.selectedPayers.length > 0) {
      filtered = filtered.filter(row => this.selectedPayers.includes(row.payer))
    }

    // Apply organizationIds filter
    if (
      this.enabledFilters.organizationIds &&
      this.selectedOrganizationIds.length > 0
    ) {
      filtered = filtered.filter(row =>
        this.selectedOrganizationIds.some(orgId =>
          row.organizationIds.includes(orgId)
        )
      )
    }

    // Apply status filter
    if (this.enabledFilters.status && this.selectedStatuses.length > 0) {
      filtered = filtered.filter(row =>
        this.selectedStatuses.includes(row.status)
      )
    }

    // Apply contract name filter
    if (
      this.enabledFilters.contractName &&
      this.selectedContractNames.length > 0
    ) {
      filtered = filtered.filter(row =>
        this.selectedContractNames.includes(row.contractName)
      )
    }

    // Apply effective date range filter
    if (this.enabledFilters.effectiveDate && this.selectedEffectiveDateRange) {
      const { start, end } = this.selectedEffectiveDateRange
      if (start && end) {
        filtered = filtered.filter(row => {
          const effectiveDate = row.effectiveDate
          const startDate = new Date(start.year, start.month - 1, start.day)
          const endDate = new Date(end.year, end.month - 1, end.day)
          return effectiveDate >= startDate && effectiveDate <= endDate
        })
      }
    }

    // Apply end date range filter
    if (this.enabledFilters.endDate && this.selectedEndDateRange) {
      const { start, end } = this.selectedEndDateRange
      if (start && end) {
        filtered = filtered.filter(row => {
          const endDate = row.endDate
          const startDate = new Date(start.year, start.month - 1, start.day)
          const endDateFilter = new Date(end.year, end.month - 1, end.day)
          return endDate >= startDate && endDate <= endDateFilter
        })
      }
    }

    return filtered
  }

  /**
   * Gets loading state
   */
  @computed
  get isLoading(): boolean {
    return this.$isLoading
  }

  /**
   * Gets error state
   */
  @computed
  get error(): Error | null {
    return this.$error
  }

  /**
   * Gets the search term
   */
  @computed
  get search(): string | undefined {
    return this.$search
  }

  /**
   * Gets the selected payer filters
   */
  @computed
  get selectedPayers(): string[] {
    return this.$selectedPayers
  }

  /**
   * Gets the selected organizationIds filters
   */
  @computed
  get selectedOrganizationIds(): string[] {
    return this.$selectedOrganizationIds
  }

  /**
   * Gets the selected status filters
   */
  @computed
  get selectedStatuses(): ContractDomain.ContractStatusEnum[] {
    return this.$selectedStatuses
  }

  /**
   * Gets the selected contract name filters
   */
  @computed
  get selectedContractNames(): string[] {
    return this.$selectedContractNames
  }

  /**
   * Gets the selected effective date range filter
   */
  @computed
  get selectedEffectiveDateRange(): RangeValue<CalendarDate> | null {
    return this.$selectedEffectiveDateRange
  }

  /**
   * Gets the selected end date range filter
   */
  @computed
  get selectedEndDateRange(): RangeValue<CalendarDate> | null {
    return this.$selectedEndDateRange
  }

  /**
   * Gets the effective date filter key (for forcing re-renders)
   */
  @computed
  get effectiveDateFilterKey(): number {
    return this.$effectiveDateFilterKey
  }

  /**
   * Gets the end date filter key (for forcing re-renders)
   */
  @computed
  get endDateFilterKey(): number {
    return this.$endDateFilterKey
  }

  /**
   * Gets the visible filters configuration
   */
  @computed
  get visibleFilters(): VisibleFilters {
    return this.$visibleFilters
  }

  /**
   * Gets the enabled filters configuration (feature flags)
   */
  @computed
  get enabledFilters(): EnabledFilters {
    return ENABLED_FILTERS
  }

  /**
   * Actions
   */

  /**
   * Sets the search term
   */
  @action
  setSearch(search?: string): void {
    this.$search = search
  }

  /**
   * Sets the selected payer filters
   */
  @action
  setSelectedPayers(payers: string[]): void {
    this.$selectedPayers = payers
  }

  /**
   * Sets the selected organizationIds filters
   */
  @action
  setSelectedOrganizationIds(organizationIds: string[]): void {
    this.$selectedOrganizationIds = organizationIds
  }

  /**
   * Sets the selected status filters
   */
  @action
  setSelectedStatuses(statuses: ContractDomain.ContractStatusEnum[]): void {
    this.$selectedStatuses = statuses
  }

  /**
   * Sets the selected contract name filters
   */
  @action
  setSelectedContractNames(contractNames: string[]): void {
    this.$selectedContractNames = contractNames
  }

  /**
   * Sets the selected effective date range filter
   */
  @action
  setSelectedEffectiveDateRange(range: RangeValue<CalendarDate> | null): void {
    this.$selectedEffectiveDateRange = range
  }

  /**
   * Sets the selected end date range filter
   */
  @action
  setSelectedEndDateRange(range: RangeValue<CalendarDate> | null): void {
    this.$selectedEndDateRange = range
  }

  /**
   * Increments the effective date filter key to force re-render
   */
  @action
  incrementEffectiveDateFilterKey(): void {
    this.$effectiveDateFilterKey += 1
  }

  /**
   * Increments the end date filter key to force re-render
   */
  @action
  incrementEndDateFilterKey(): void {
    this.$endDateFilterKey += 1
  }

  /**
   * Sets the visible filters configuration
   * Clears filter values for any filters that are being hidden
   */
  @action
  setVisibleFilters(filters: VisibleFilters): void {
    // Before updating, check which filters are being hidden and clear their values
    VISIBLE_FILTER_KEYS.forEach(filterKey => {
      const wasVisible = this.$visibleFilters[filterKey]
      const willBeVisible = filters[filterKey]

      // If filter was visible but will no longer be visible, clear its value
      if (wasVisible && !willBeVisible) {
        switch (filterKey) {
          case 'payer':
            this.clearPayerFilter()
            break
          case 'organizationIds':
            this.clearOrganizationFilter()
            break
          case 'status':
            this.clearStatusFilter()
            break
          case 'contractName':
            this.clearContractNameFilter()
            break
          case 'effectiveDate':
            this.clearEffectiveDateFilter()
            break
          case 'endDate':
            this.clearEndDateFilter()
            break
        }
      }
    })

    this.$visibleFilters = filters
    this._saveFilterVisibility()
  }

  /**
   * Updates a specific visible filter
   * When hiding a filter, also clears its value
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

    // Clear filter values when hiding a filter
    if (!isVisible) {
      switch (filterKey) {
        case 'payer':
          this.clearPayerFilter()
          break
        case 'organizationIds':
          this.clearOrganizationFilter()
          break
        case 'status':
          this.clearStatusFilter()
          break
        case 'contractName':
          this.clearContractNameFilter()
          break
        case 'effectiveDate':
          this.clearEffectiveDateFilter()
          break
        case 'endDate':
          this.clearEndDateFilter()
          break
      }
    }

    this._saveFilterVisibility()
  }

  /**
   * Clears the payer filter
   */
  @action
  clearPayerFilter(): void {
    this.$selectedPayers = []
  }

  /**
   * Clears the organizationIds filter
   */
  @action
  clearOrganizationFilter(): void {
    this.$selectedOrganizationIds = []
  }

  /**
   * Clears the status filter
   */
  @action
  clearStatusFilter(): void {
    this.$selectedStatuses = []
  }

  /**
   * Clears the contract name filter
   */
  @action
  clearContractNameFilter(): void {
    this.$selectedContractNames = []
  }

  /**
   * Clears the effective date filter
   */
  @action
  clearEffectiveDateFilter(): void {
    if (this.$selectedEffectiveDateRange) {
      this.$selectedEffectiveDateRange = null
      this.incrementEffectiveDateFilterKey()
    }
  }

  /**
   * Clears the end date filter
   */
  @action
  clearEndDateFilter(): void {
    if (this.$selectedEndDateRange) {
      this.$selectedEndDateRange = null
      this.incrementEndDateFilterKey()
    }
  }

  /**
   * Clears all filters and resets to defaults
   */
  @action
  clearAllFilters(): void {
    this.clearPayerFilter()
    this.clearOrganizationFilter()
    this.clearStatusFilter()
    this.clearContractNameFilter()
    this.clearEffectiveDateFilter()
    this.clearEndDateFilter()
    this.setVisibleFilters({ ...DEFAULT_VISIBLE_FILTERS })
  }

  /**
   * Applies state from URL parameters, overriding localStorage
   * This method should ONLY update store state, NOT localStorage
   * to ensure URL is source of truth without persisting transient state
   */
  @action
  applyUrlState(urlState: {
    page?: number
    pageSize?: number
    search?: string
    sort?: keyof ContractsRowData
    sortOrder?: 'asc' | 'desc'
    payers?: string[]
    organizationIds?: string[]
    statuses?: ContractDomain.ContractStatusEnum[]
    contractNames?: string[]
    effectiveDateRange?: RangeValue<CalendarDate> | null
    endDateRange?: RangeValue<CalendarDate> | null
    visibleFiltersOverride?: Partial<VisibleFilters>
  }): void {
    // Apply pagination (in-memory only, not persisted)
    if (urlState.page !== undefined) {
      this.updateCurrentPage(urlState.page)
    }
    if (urlState.pageSize !== undefined) {
      // Use transient update to avoid persisting to localStorage
      this._updatePageSizeTransient(urlState.pageSize)
    }

    // Apply search
    if (urlState.search !== undefined) {
      this.setSearch(urlState.search)
    }

    // Apply sorting (use transient update to avoid persisting to localStorage)
    if (urlState.sort !== undefined && urlState.sortOrder !== undefined) {
      this._updateSortModelTransient(urlState.sort, urlState.sortOrder)
    } else if (
      urlState.sort === undefined &&
      urlState.sortOrder === undefined
    ) {
      this._clearSortModelTransient()
    }

    // Apply filters
    if (ENABLED_FILTERS.payer && urlState.payers !== undefined) {
      this.setSelectedPayers(urlState.payers)
    }
    if (
      ENABLED_FILTERS.organizationIds &&
      urlState.organizationIds !== undefined
    ) {
      this.setSelectedOrganizationIds(urlState.organizationIds)
    }
    if (ENABLED_FILTERS.status && urlState.statuses !== undefined) {
      this.setSelectedStatuses(urlState.statuses)
    }
    if (ENABLED_FILTERS.contractName && urlState.contractNames !== undefined) {
      this.setSelectedContractNames(urlState.contractNames)
    }
    if (
      ENABLED_FILTERS.effectiveDate &&
      urlState.effectiveDateRange !== undefined
    ) {
      this.setSelectedEffectiveDateRange(urlState.effectiveDateRange)
    }
    if (ENABLED_FILTERS.endDate && urlState.endDateRange !== undefined) {
      this.setSelectedEndDateRange(urlState.endDateRange)
    }

    // Apply visible filters override WITHOUT saving to localStorage
    // Filters with URL values should be visible, but this shouldn't persist
    if (urlState.visibleFiltersOverride) {
      this._applyVisibleFiltersOverride(urlState.visibleFiltersOverride)
    }
  }

  /**
   * Gets current state as URL parameters
   * Always includes page and pageSize for shareable links
   */
  @computed
  get urlState(): {
    page: number
    pageSize: number
    search?: string
    sort?: SortableContractField
    sortOrder?: 'asc' | 'desc'
    payers?: string[]
    organizations?: string[]
    statuses?: ContractDomain.ContractStatusEnum[]
  } {
    const state: {
      page: number
      pageSize: number
      search?: string
      sort?: SortableContractField
      sortOrder?: 'asc' | 'desc'
      payers?: string[]
      organizations?: string[]
      statuses?: ContractDomain.ContractStatusEnum[]
    } = {
      // Always include page and pageSize for complete URL state
      page: this.currentPage,
      pageSize: this.pageSize
    }

    // Include search if present
    if (this.search) {
      state.search = this.search
    }

    // Include sort if present
    if (this.sortModel) {
      state.sort = this.sortModel.field
      state.sortOrder = this.sortModel.direction
    }

    // Include filters if they have values and are enabled
    if (ENABLED_FILTERS.payer && this.selectedPayers.length > 0) {
      state.payers = this.selectedPayers
    }
    if (
      ENABLED_FILTERS.organizationIds &&
      this.selectedOrganizationIds.length > 0
    ) {
      state.organizations = this.selectedOrganizationIds
    }
    if (ENABLED_FILTERS.status && this.selectedStatuses.length > 0) {
      state.statuses = this.selectedStatuses
    }

    return state
  }

  /**
   * Helper Methods
   */

  /**
   * Gets the filter options for a given filter type
   * Returns a discriminated union with filterType for proper type narrowing
   */
  getFilterOptions(
    filterType: ContractPickerFilterType,
    rowData: ContractsRowData[]
  ): FilterOptionsResult {
    switch (filterType) {
      case 'payer':
        return {
          filterType: 'payer',
          options: Array.from(new Set(rowData.map(row => row.payer))).map(
            payer => ({
              label: payer,
              value: payer
            })
          )
        }
      case 'organizationIds':
        return {
          filterType: 'organizationIds',
          options: Array.from(
            new Set(rowData.flatMap(row => row.organizationIds))
          ).map(org => ({
            label: org,
            value: org
          }))
        }
      case 'contractName':
        return {
          filterType: 'contractName',
          options: Array.from(
            new Set(rowData.map(row => row.contractName))
          ).map(name => ({
            label: name,
            value: name
          }))
        }
      case 'status': {
        const statuses: ContractDomain.ContractStatusEnum[] = [
          'active',
          'draft',
          'expired',
          'inactive'
        ]
        return {
          filterType: 'status',
          options: statuses.map(status => ({
            label: this.t(`routes.truePay.contracts.status.${status}`),
            value: status
          }))
        }
      }
      default: {
        const _exhaustiveCheck: never = filterType
        return _exhaustiveCheck
      }
    }
  }

  /**
   * Checks if a filter is allowed (enabled and has data)
   */
  isFilterAllowed(
    filterType: keyof VisibleFilters,
    rowData: ContractsRowData[]
  ): boolean {
    if (!this.enabledFilters[filterType]) return false

    switch (filterType) {
      case 'payer':
      case 'organizationIds':
      case 'contractName':
        return this.getFilterOptions(filterType, rowData).options.length > 0
      case 'status':
        return true // Status always has options (enum)
      case 'effectiveDate':
        return rowData.some(row => row.effectiveDate)
      case 'endDate':
        return rowData.some(row => row.endDate)
      default:
        return false
    }
  }

  /**
   * Checks if a filter should be shown (allowed, visible, and column visible)
   */
  shouldShowFilter(
    filterType: keyof VisibleFilters,
    rowData: ContractsRowData[]
  ): boolean {
    return (
      this.isFilterAllowed(filterType, rowData) &&
      this.visibleFilters[filterType] &&
      (this.columnVisibility[filterType] ?? true)
    )
  }

  /**
   * Checks if any filters are currently shown
   */
  hasAnyFiltersShown(rowData: ContractsRowData[]): boolean {
    return VISIBLE_FILTER_KEYS.some(filterType =>
      this.shouldShowFilter(filterType, rowData)
    )
  }

  /**
   * Checks if the add filter button should be shown
   */
  shouldShowAddFilterButton(rowData: ContractsRowData[]): boolean {
    return VISIBLE_FILTER_KEYS.some(filterType =>
      this.isFilterAllowed(filterType, rowData)
    )
  }

  /**
   * Gets the selected values for a filter
   */
  getSelectedFilterValues(filterType: keyof VisibleFilters): string[] {
    switch (filterType) {
      case 'payer':
        return this.selectedPayers
      case 'organizationIds':
        return this.selectedOrganizationIds
      case 'contractName':
        return this.selectedContractNames
      case 'status':
        return this.selectedStatuses
      default:
        return []
    }
  }

  /**
   * Gets the date range for a date filter
   */
  getSelectedDateRange(
    filterType: ContractFilterDateRangeType
  ): RangeValue<CalendarDate> | null {
    switch (filterType) {
      case 'effectiveDate':
        return this.selectedEffectiveDateRange
      case 'endDate':
        return this.selectedEndDateRange
      default: {
        const _exhaustiveCheck: never = filterType
        console.warn('getSelectedDateRange: Unhandled filter type', filterType)
        return null
      }
    }
  }

  /**
   * Gets the filter key for forcing re-renders of date pickers
   */
  getDateFilterKey(filterType: ContractFilterDateRangeType): number {
    switch (filterType) {
      case 'effectiveDate':
        return this.effectiveDateFilterKey
      case 'endDate':
        return this.endDateFilterKey
      default: {
        const _exhaustiveCheck: never = filterType
        console.warn('getDateFilterKey: Unhandled filter type', filterType)
        return 0
      }
    }
  }

  /**
   * Sets the selected values for a filter using a discriminated union
   */
  setFilterValues(
    filter:
      | { type: Exclude<ContractPickerFilterType, 'status'>; values: string[] }
      | { type: 'status'; values: ContractDomain.ContractStatusEnum[] }
  ): void {
    switch (filter.type) {
      case 'payer':
        this.setSelectedPayers(filter.values)
        break
      case 'organizationIds':
        this.setSelectedOrganizationIds(filter.values)
        break
      case 'contractName':
        this.setSelectedContractNames(filter.values)
        break
      case 'status':
        this.setSelectedStatuses(filter.values)
        break
      default: {
        const _exhaustiveCheck: never = filter
        console.warn('setFilterValues: Unhandled filter type', filter)
      }
    }
  }

  /**
   * Sets the date range for a date filter
   */
  setDateRange(
    filterType: ContractFilterDateRangeType,
    range: RangeValue<CalendarDate> | null
  ): void {
    switch (filterType) {
      case 'effectiveDate':
        this.setSelectedEffectiveDateRange(range)
        break
      case 'endDate':
        this.setSelectedEndDateRange(range)
        break
      default: {
        const _exhaustiveCheck: never = filterType
        console.warn('setDateRange: Unhandled filter type', filterType)
      }
    }
  }

  /**
   * Private Methods
   */

  /**
   * Type-safe helper to apply visible filters override
   */
  @action
  private _applyVisibleFiltersOverride(
    override: Partial<VisibleFilters>
  ): void {
    const currentVisibleFilters = { ...this.visibleFilters }

    // Map filter name to column name
    const columnMapping: Record<keyof VisibleFilters, keyof ContractsRowData> =
      {
        payer: 'payer',
        organizationIds: 'organizationIds',
        status: 'status',
        contractName: 'contractName',
        effectiveDate: 'effectiveDate',
        endDate: 'endDate'
      }

    // Type-safe iteration using all keys from VisibleFilters interface
    const filterKeys = Object.keys(columnMapping) as Array<keyof VisibleFilters>

    filterKeys.forEach(key => {
      const value = override[key]
      if (value !== undefined) {
        currentVisibleFilters[key] = value

        // Update column visibility for filters that should be visible
        if (value === true) {
          const columnName = columnMapping[key]
          this._updateColumnVisibilityTransient(columnName, true)
        }
      }
    })

    // Update visibility without persisting to localStorage
    this.$visibleFilters = currentVisibleFilters

    // Apply the column visibility changes to colDefs so AG Grid can react
    this._applyColumnVisibilityToColDefs()

    // Mark that URL state was applied to prevent localStorage from overriding
    this._urlStateApplied = true
  }

  /**
   * Private action to set contracts
   */
  @action
  private _setContracts(contracts: ContractDomain.Contract[]): void {
    this.$contracts = contracts
  }

  /**
   * Private action to set loading state
   */
  @action
  private _setIsLoading(isLoading: boolean): void {
    this.$isLoading = isLoading
  }

  /**
   * Private action to set error state
   */
  @action
  private _setError(error: Error | null): void {
    this.$error = error
  }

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
    // Runtime check to ensure we have a valid VisibleFilters object
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      return stored
    }
    return null
  }

  /**
   * Save filter visibility to localStorage
   */
  @action
  private _saveFilterVisibility(): void {
    safeSetLocalStorageItem(
      this.environment.localStorage,
      FILTER_VISIBILITY_STORAGE_KEY,
      this.$visibleFilters
    )
  }
}
