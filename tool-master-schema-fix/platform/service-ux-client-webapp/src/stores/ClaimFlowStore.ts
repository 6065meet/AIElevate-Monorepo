import type { CalendarDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import type { GridApi } from 'ag-grid-community'
import { action, computed, makeObservable, observable } from 'mobx'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { RootStore } from '@/src/stores/RootStore'
import type {
  ClaimSummaryEntitiesResponse,
  ClaimSummaryEntity
} from '../entities/ClaimSummaryEntity'
import {
  safeGetLocalStorageItem,
  safeSetLocalStorageItem
} from '../libs/helpers/localStorage'
import type { ColumnConfig } from './GridStore'
import { BaseTableStore } from './GridStore'

type ClaimsSummaryGridFieldNames = keyof ClaimSummaryEntity

/**
 * Storage key for persisting ClaimFlowStore table state in localStorage
 */
export const STORAGE_KEY = 'claimFlow_tableState'

/**
 * Storage key for persisting filter visibility state in localStorage
 */
export const FILTER_VISIBILITY_STORAGE_KEY = 'claimFlow_filterVisibility'

/**
 * Interface for visible filters configuration
 */
export interface VisibleClaimFilters {
  patientName: boolean
  id: boolean
  patientId: boolean
  payer: boolean
  claimStatus: boolean
  encounterId: boolean
  denialCodes: boolean
  lastUpdated: boolean
  potentialRevenue: boolean
}

/**
 * Default visible filters configuration
 */
export const DEFAULT_VISIBLE_CLAIM_FILTERS: VisibleClaimFilters = {
  potentialRevenue: false, // Hidden by default - can be toggled via menu
  encounterId: false, // Hidden by default - can be toggled via menu
  id: true, // Visible by default - one of the main filters (claim ID)
  patientName: true, // Visible by default - one of the main filters
  patientId: true, // Visible by default - one of the main filters
  payer: false, // Hidden by default - can be toggled via menu
  claimStatus: false, // Hidden by default - can be toggled via menu
  denialCodes: false, // Hidden by default - can be toggled via menu
  lastUpdated: false // Hidden by default - can be toggled via menu
}

/**
 * Master column configuration - centralized definition of all columns and their default state
 */
export const COLUMNS_CONFIG: ColumnConfig<ClaimsSummaryGridFieldNames>[] = [
  {
    id: 'potentialAmount',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 0
  },
  {
    id: 'encounterId',
    defaultVisible: true,
    canHide: false, // Encounter ID column is always visible and cannot be hidden
    defaultOrder: 1
  },
  {
    id: 'id',
    defaultVisible: true,
    canHide: false, // ID column is always visible and cannot be hidden
    defaultOrder: 2
  },
  {
    id: 'patientName',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 3
  },
  {
    id: 'patientId',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 4
  },
  {
    id: 'payer',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 5
  },
  {
    id: 'denialCodes',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 6
  },
  {
    id: 'lastUpdated',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 7
  },
  {
    id: 'claimStatus',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 8
  },
  {
    id: 'actions',
    defaultVisible: true, // Actions column is always visible
    canHide: false, // Actions column is always visible and cannot be hidden
    defaultOrder: 9
  }
]

// Derive the default column visibility from the column configuration
export const DEFAULT_COLUMN_VISIBILITY = COLUMNS_CONFIG.reduce<
  Record<string, boolean>
>((acc, column) => {
  acc[column.id] = column.defaultVisible
  return acc
}, {})

// Derive the default column order from the column configuration
export const DEFAULT_COLUMN_ORDER = [...COLUMNS_CONFIG]
  .sort((a, b) => a.defaultOrder - b.defaultOrder)
  .map(column => column.id)

/**
 * Default page size for the claims flow table
 */
export const DEFAULT_PAGE_SIZE = 50

export type ClaimFlowPaginationHistory = Array<{
  searchAfter?: (string | number)[]
  pageNumber: number
}>
const DEFAULT_PAGINATION_HISTORY: ClaimFlowPaginationHistory = [
  { pageNumber: 1 }
]

/**
 * Store for managing claim flow table state with search, filters, and pagination
 */
export class ClaimFlowStore extends BaseTableStore<ClaimSummaryEntity> {
  @observable private $paginationHistory: ClaimFlowPaginationHistory =
    DEFAULT_PAGINATION_HISTORY
  @observable private $search?: string
  @observable private $searchInput?: string

  // Filter state - not persisted to localStorage per requirements
  @observable private $selectedPatientNames: string[] = []
  @observable private $selectedClaimIds: string[] = []
  @observable private $selectedPatientIds: string[] = []
  @observable private $selectedPayers: string[] = []
  @observable private $selectedClaimStatuses: string[] = []
  @observable private $selectedEncounterIds: string[] = []
  @observable private $selectedDenialCodes: string[] = []
  @observable
  private $selectedLastUpdatedRange: RangeValue<CalendarDate> | null = null
  @observable private $selectedPotentialRevenueRange: string | null = null
  @observable private $visibleFilters: VisibleClaimFilters = {
    ...DEFAULT_VISIBLE_CLAIM_FILTERS
  }
  @observable private $lastUpdatedFilterKey: number = 0
  @observable private $totalCount: number = 0
  /** True when this Claim Flow session was launched from an email digest report link. */
  @observable private $isFromReport = false
  private _urlStateApplied = false // Track if URL state was applied to prevent localStorage override

  constructor(rootStore: RootStore) {
    const config = {
      tableName: 'claimFlow',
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
   * hook for organization filter changes
   */
  onOrganizationFilterChange(): void {
    this._onFilterChange()
  }

  /**
   * Load persisted filter visibility or use defaults.
   */
  @action
  init(): void {
    // Only load persisted filter visibility if URL state wasn't already applied
    // This prevents localStorage from overriding URL-driven state
    if (!this._urlStateApplied) {
      const persistedFilterVisibility = this._loadFilterVisibility()
      if (persistedFilterVisibility) {
        this.$visibleFilters = persistedFilterVisibility
      }
    }
    // Set default sort to lastUpdated descending if no persisted state exists
    if (!this.sortModel) {
      this.updateSortModel('lastUpdated', 'desc')
    }
  }

  /**
   * Public Methods
   */

  /**
   * Removes all active filters
   */
  removeAllFilters(): void {
    this.setSearch(undefined)
    this.clearAllFilters()
    this.stores.organizationsStore.setIds(null)
  }

  /**
   * Handles pagination navigation for next/back clicks
   */
  handleNextOrBackClick(
    newPage: number,
    claimsResponse?: ClaimSummaryEntitiesResponse
  ): void {
    const currentPage = this.currentPage

    if (newPage > currentPage) {
      // Going to next page - use searchAfter from current response
      if (claimsResponse?.searchAfter) {
        const newHistory = [...this.$paginationHistory]
        newHistory.push({
          searchAfter: claimsResponse.searchAfter,
          pageNumber: newPage
        })
        this.setPaginationHistory(newHistory)
        this.updateCurrentPage(newPage)
      }
    } else if (newPage < currentPage) {
      // Going to previous page - find in history
      const targetIndex = newPage - 1
      if (targetIndex >= 0 && targetIndex < this.$paginationHistory.length) {
        this.updateCurrentPage(targetIndex + 1)
      }
    }
  }

  /**
   * Resets pagination history to default
   */
  resetPaginationHistory(): void {
    this.setPaginationHistory(DEFAULT_PAGINATION_HISTORY)
  }

  /**
   * Updates sort model and resets pagination
   */
  updateSortModel(
    field: keyof ClaimSummaryEntity,
    direction: 'asc' | 'desc'
  ): void {
    super.updateSortModel(field, direction)
    this.resetCurrentPage()
    this.resetPaginationHistory()
  }

  /**
   * Clears sort model and resets pagination
   */
  clearSortModel(): void {
    super.clearSortModel()
    this.resetCurrentPage()
    this.resetPaginationHistory()
  }

  /**
   * Updates page size and resets pagination
   */
  updatePageSize(newPageSize: number): void {
    super.updatePageSize(newPageSize)
    this.resetCurrentPage()
    this.resetPaginationHistory()
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the pagination history
   */
  @computed
  get paginationHistory(): ClaimFlowPaginationHistory {
    return this.$paginationHistory
  }

  /**
   * Gets the organization IDs from organization filter store
   */
  @computed
  get organizationIds(): string[] | undefined {
    return this.stores.organizationsStore.ids || undefined
  }

  /**
   * Gets the organization IDs, defaulting to an empty array when none are selected.
   * Use this when a non-nullable array is required (e.g., passing to filter components).
   */
  @computed
  get organizationIdsOrEmpty(): string[] {
    return this.stores.organizationsStore.ids ?? []
  }

  /**
   * Gets the search term
   */
  @computed
  get search(): string | undefined {
    return this.$search
  }

  /**
   * Gets the search input value
   */
  @computed
  get searchInput(): string | undefined {
    return this.$searchInput
  }

  /**
   * Gets the selected patient name filters
   */
  @computed
  get selectedPatientNames(): string[] {
    return this.$selectedPatientNames
  }

  /**
   * Gets the selected claim ID filters
   */
  @computed
  get selectedClaimIds(): string[] {
    return this.$selectedClaimIds
  }

  /**
   * Gets the selected patient ID filters
   */
  @computed
  get selectedPatientIds(): string[] {
    return this.$selectedPatientIds
  }

  /**
   * Gets the selected payer filters
   */
  @computed
  get selectedPayers(): string[] {
    return this.$selectedPayers
  }

  /**
   * Gets the selected claim status filters
   */
  @computed
  get selectedClaimStatuses(): string[] {
    return this.$selectedClaimStatuses
  }

  /**
   * Gets the selected encounter ID filters
   */
  @computed
  get selectedEncounterIds(): string[] {
    return this.$selectedEncounterIds
  }

  /**
   * Gets the selected denial code filters
   */
  @computed
  get selectedDenialCodes(): string[] {
    return this.$selectedDenialCodes
  }

  /**
   * Gets the selected last updated date range filter
   */
  @computed
  get selectedLastUpdatedRange(): RangeValue<CalendarDate> | null {
    return this.$selectedLastUpdatedRange
  }

  /**
   * Gets the selected potential revenue range filter
   */
  @computed
  get selectedPotentialRevenueRange(): string | null {
    return this.$selectedPotentialRevenueRange
  }

  /**
   * Gets the visible filters configuration
   */
  @computed
  get visibleFilters(): VisibleClaimFilters {
    return this.$visibleFilters
  }

  /**
   * Gets the last updated filter key for forcing re-renders
   */
  @computed
  get lastUpdatedFilterKey(): number {
    return this.$lastUpdatedFilterKey
  }

  /**
   * Gets the last known total count from the most recent claims query result.
   * Used for file naming during CSV export.
   */
  @computed
  get totalCount(): number {
    return this.$totalCount
  }

  /** True when this session was launched by navigating from an email digest report link. */
  @computed
  get isFromReport(): boolean {
    return this.$isFromReport
  }

  @action
  setIsFromReport(value: boolean): void {
    this.$isFromReport = value
  }

  /**
   * Returns true if any filter (patient name, claim ID, patient ID, payer, claim status,
   * encounter ID, denial codes, last updated range, potential revenue range, or search) is active.
   */
  @computed
  get hasActiveFilters(): boolean {
    return (
      this.$selectedPatientNames.length > 0 ||
      this.$selectedClaimIds.length > 0 ||
      this.$selectedPatientIds.length > 0 ||
      this.$selectedPayers.length > 0 ||
      this.$selectedClaimStatuses.length > 0 ||
      this.$selectedEncounterIds.length > 0 ||
      this.$selectedDenialCodes.length > 0 ||
      this.$selectedLastUpdatedRange !== null ||
      this.$selectedPotentialRevenueRange !== null ||
      (this.$searchInput !== undefined && this.$searchInput !== '')
    )
  }

  /**
   * Actions
   */

  /**
   * Sets the pagination history
   */
  @action
  setPaginationHistory(history: ClaimFlowPaginationHistory): void {
    this.$paginationHistory = history
  }

  /**
   * Sets the search term and triggers filter change
   */
  @action
  setSearch(search?: string): void {
    this.$search = search
    this._onFilterChange()
  }

  /**
   * Sets the search input value
   */
  @action
  setSearchInput(searchInput?: string): void {
    this.$searchInput = searchInput
  }

  /**
   * Records the most recent total claim count returned by the server.
   * Called by the data hook whenever a query result arrives so the store
   * has an up-to-date count without needing to hold the full query state.
   */
  @action
  setTotalCount(count: number): void {
    this.$totalCount = count
  }

  /**
   * Sets the selected patient name filters
   */
  @action
  setSelectedPatientNames(patientNames: string[]): void {
    this.$selectedPatientNames = patientNames
    this._onFilterChange()
  }

  /**
   * Sets the selected claim ID filters
   */
  @action
  setSelectedClaimIds(claimIds: string[]): void {
    this.$selectedClaimIds = claimIds
    this._onFilterChange()
  }

  /**
   * Sets the selected patient ID filters
   */
  @action
  setSelectedPatientIds(patientIds: string[]): void {
    this.$selectedPatientIds = patientIds
    this._onFilterChange()
  }

  /**
   * Sets the selected payer filters
   */
  @action
  setSelectedPayers(payers: string[]): void {
    this.$selectedPayers = payers
    this._onFilterChange()
  }

  /**
   * Sets the selected claim status filters
   */
  @action
  setSelectedClaimStatuses(claimStatuses: string[]): void {
    this.$selectedClaimStatuses = claimStatuses
    this._onFilterChange()
  }

  /**
   * Sets the selected encounter ID filters
   */
  @action
  setSelectedEncounterIds(encounterIds: string[]): void {
    this.$selectedEncounterIds = encounterIds
    this._onFilterChange()
  }

  /**
   * Sets the selected denial code filters
   */
  @action
  setSelectedDenialCodes(denialCodes: string[]): void {
    this.$selectedDenialCodes = denialCodes
    this._onFilterChange()
  }

  /**
   * Sets the selected last updated date range filter
   */
  @action
  setSelectedLastUpdatedRange(range: RangeValue<CalendarDate> | null): void {
    this.$selectedLastUpdatedRange = range
    this._onFilterChange()
  }

  /**
   * Sets the selected potential revenue range filter
   */
  @action
  setSelectedPotentialRevenueRange(range: string | null): void {
    this.$selectedPotentialRevenueRange = range
    this._onFilterChange()
  }

  /**
   * Sets the visible filters configuration
   */
  @action
  setVisibleFilters(filters: VisibleClaimFilters): void {
    this.$visibleFilters = filters
    this._saveFilterVisibility()
  }

  /**
   * Updates a specific visible filter
   */
  @action
  updateVisibleFilter(
    filterKey: keyof VisibleClaimFilters,
    isVisible: boolean
  ): void {
    this.$visibleFilters = {
      ...this.$visibleFilters,
      [filterKey]: isVisible
    }
    this._saveFilterVisibility()
  }

  /**
   * Clears the patient name filter
   */
  clearPatientNameFilter(): void {
    if (this.$selectedPatientNames.length > 0) this.setSelectedPatientNames([])
  }

  /**
   * Clears the claim ID filter
   */
  clearClaimIdFilter(): void {
    if (this.$selectedClaimIds.length > 0) this.setSelectedClaimIds([])
  }

  /**
   * Clears the patient ID filter
   */
  clearPatientIdFilter(): void {
    if (this.$selectedPatientIds.length > 0) this.setSelectedPatientIds([])
  }

  /**
   * Clears the payer filter
   */
  clearPayerFilter(): void {
    if (this.$selectedPayers.length > 0) this.setSelectedPayers([])
  }

  /**
   * Clears the claim status filter
   */
  clearClaimStatusFilter(): void {
    if (this.$selectedClaimStatuses.length > 0)
      this.setSelectedClaimStatuses([])
  }

  /**
   * Clears the encounter ID filter
   */
  clearEncounterIdFilter(): void {
    if (this.$selectedEncounterIds.length > 0) this.setSelectedEncounterIds([])
  }

  /**
   * Clears the denial code filter
   */
  clearDenialCodeFilter(): void {
    if (this.$selectedDenialCodes.length > 0) this.setSelectedDenialCodes([])
  }

  /**
   * Clears the last updated filter
   */
  @action
  clearLastUpdatedFilter(): void {
    if (this.$selectedLastUpdatedRange) this.setSelectedLastUpdatedRange(null)
  }

  /**
   * Clears the potential revenue filter
   */
  @action
  clearPotentialRevenueFilter(): void {
    if (this.$selectedPotentialRevenueRange)
      this.setSelectedPotentialRevenueRange(null)
  }

  /**
   * Clears all filters and resets to defaults
   */
  @action
  clearAllFilters(): void {
    this.clearPatientNameFilter()
    this.clearClaimIdFilter()
    this.clearPatientIdFilter()
    this.clearPayerFilter()
    this.clearClaimStatusFilter()
    this.clearEncounterIdFilter()
    this.clearDenialCodeFilter()
    this.clearLastUpdatedFilter()
    this.clearPotentialRevenueFilter()
    this.setVisibleFilters({ ...DEFAULT_VISIBLE_CLAIM_FILTERS })
  }

  /**
   * Sets the visibility of a specific filter
   */
  @action
  setFilterVisibility(
    filterKey: keyof VisibleClaimFilters,
    visible: boolean
  ): void {
    this.$visibleFilters = {
      ...this.$visibleFilters,
      [filterKey]: visible
    }
    this._saveFilterVisibility()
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
    sort?: string
    sortOrder?: 'asc' | 'desc'
    patientNames?: string[]
    claimIds?: string[]
    patientIds?: string[]
    payers?: string[]
    claimStatuses?: string[]
    encounterIds?: string[]
    denialCodes?: string[]
    lastUpdatedRange?: RangeValue<CalendarDate> | null
    potentialRevenueRange?: string | null
    visibleFiltersOverride?: Partial<VisibleClaimFilters>
  }): void {
    // Apply pagination (in-memory only, not persisted)
    if (urlState.page !== undefined) {
      this.updateCurrentPage(urlState.page)
    }
    if (urlState.pageSize !== undefined) {
      // Use transient update to avoid persisting to localStorage
      this._updatePageSizeTransient(urlState.pageSize)
    }

    // Apply sorting (use transient update to avoid persisting to localStorage)
    if (urlState.sort !== undefined && urlState.sortOrder !== undefined) {
      // Pass the original field - _updateSortModelTransient will call getSortableField internally.
      // Safe: `sort` arrives as a raw URL string; getSortableField validates it and
      // falls back for unknown fields, so narrowing via a type guard here would
      // duplicate that validation for no behavioral gain.
      this._updateSortModelTransient(
        urlState.sort as keyof ClaimSummaryEntity,
        urlState.sortOrder
      )
      this.resetCurrentPage()
      this.resetPaginationHistory()
    } else if (
      urlState.sort === undefined &&
      urlState.sortOrder === undefined
    ) {
      this._clearSortModelTransient()
    }

    // Apply filters
    if (urlState.patientNames !== undefined) {
      this.setSelectedPatientNames(urlState.patientNames)
    }
    if (urlState.claimIds !== undefined) {
      this.setSelectedClaimIds(urlState.claimIds)
    }
    if (urlState.patientIds !== undefined) {
      this.setSelectedPatientIds(urlState.patientIds)
    }
    if (urlState.payers !== undefined) {
      this.setSelectedPayers(urlState.payers)
    }
    if (urlState.claimStatuses !== undefined) {
      this.setSelectedClaimStatuses(urlState.claimStatuses)
    }
    if (urlState.encounterIds !== undefined) {
      this.setSelectedEncounterIds(urlState.encounterIds)
    }
    if (urlState.denialCodes !== undefined) {
      this.setSelectedDenialCodes(urlState.denialCodes)
    }
    if (urlState.lastUpdatedRange !== undefined) {
      this.setSelectedLastUpdatedRange(urlState.lastUpdatedRange)
    }
    if (urlState.potentialRevenueRange !== undefined) {
      this.setSelectedPotentialRevenueRange(urlState.potentialRevenueRange)
    }

    // Apply visible filters override WITHOUT saving to localStorage
    // Filters with URL values should be visible, but this shouldn't persist
    if (urlState.visibleFiltersOverride !== undefined) {
      const currentVisibleFilters = { ...this.visibleFilters }

      // Merge with override - any filter with values should be visible.
      // Safe: Object.entries widens keys to string (TS limitation), but the
      // source object is typed Partial<VisibleClaimFilters> so its keys are
      // guaranteed to be keyof VisibleClaimFilters.
      Object.entries(urlState.visibleFiltersOverride).forEach(
        ([key, value]) => {
          if (value !== undefined) {
            currentVisibleFilters[key as keyof VisibleClaimFilters] = value
          }
        }
      )

      // Update visibility without persisting to localStorage
      this.$visibleFilters = currentVisibleFilters

      // Also update column visibility for filters that should be visible
      // This ensures that when a filter is in the URL, the corresponding column is shown
      Object.entries(urlState.visibleFiltersOverride).forEach(
        ([key, isVisible]) => {
          if (isVisible === true) {
            // Map filter name to column name
            const columnMapping: Record<
              keyof VisibleClaimFilters,
              keyof ClaimSummaryEntity
            > = {
              patientName: 'patientName',
              id: 'id',
              patientId: 'patientId',
              payer: 'payer',
              claimStatus: 'claimStatus',
              encounterId: 'encounterId',
              denialCodes: 'denialCodes',
              lastUpdated: 'lastUpdated',
              potentialRevenue: 'potentialAmount'
            }

            // Safe: same Object.entries string-key widening as above; keys come
            // from a Partial<VisibleClaimFilters> object.
            const columnName = columnMapping[key as keyof VisibleClaimFilters]
            if (columnName) {
              // Use internal method to update column visibility without persisting
              this._updateColumnVisibilityTransient(columnName, true)
            }
          }
        }
      )

      // Apply the column visibility changes to colDefs so AG Grid can react
      this._applyColumnVisibilityToColDefs()

      // Mark that URL state was applied to prevent localStorage from overriding
      this._urlStateApplied = true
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
    sort?: string
    sortOrder?: 'asc' | 'desc'
    patientNames?: string[]
    claimIds?: string[]
    patientIds?: string[]
    payers?: string[]
    claimStatuses?: string[]
    encounterIds?: string[]
    denialCodes?: string[]
    lastUpdatedRange?: RangeValue<CalendarDate> | null
    potentialRevenueRange?: string | null
  } {
    const state: {
      page: number
      pageSize: number
      sort?: string
      sortOrder?: 'asc' | 'desc'
      patientNames?: string[]
      claimIds?: string[]
      patientIds?: string[]
      payers?: string[]
      claimStatuses?: string[]
      encounterIds?: string[]
      denialCodes?: string[]
      lastUpdatedRange?: RangeValue<CalendarDate> | null
      potentialRevenueRange?: string | null
    } = {
      // Always include page and pageSize for complete URL state
      page: this.currentPage,
      pageSize: this.pageSize
    }

    // Include sort if present
    if (this.sortModel) {
      state.sort = String(this.sortModel.field)
      state.sortOrder = this.sortModel.direction
    }

    // Include filters if they have values
    if (this.selectedPatientNames.length > 0) {
      state.patientNames = this.selectedPatientNames
    }
    if (this.selectedClaimIds.length > 0) {
      state.claimIds = this.selectedClaimIds
    }
    if (this.selectedPatientIds.length > 0) {
      state.patientIds = this.selectedPatientIds
    }
    if (this.selectedPayers.length > 0) {
      state.payers = this.selectedPayers
    }
    if (this.selectedClaimStatuses.length > 0) {
      state.claimStatuses = this.selectedClaimStatuses
    }
    if (this.selectedEncounterIds.length > 0) {
      state.encounterIds = this.selectedEncounterIds
    }
    if (this.selectedDenialCodes.length > 0) {
      state.denialCodes = this.selectedDenialCodes
    }
    if (this.selectedLastUpdatedRange) {
      state.lastUpdatedRange = this.selectedLastUpdatedRange
    }
    if (this.selectedPotentialRevenueRange) {
      state.potentialRevenueRange = this.selectedPotentialRevenueRange
    }

    return state
  }

  /**
   * Exports the current page of claims as a CSV file using the provided AG Grid API.
   * Shows a success toast on completion and a destructive toast on failure,
   * with the error toast auto-dismissing after {@link TOAST_DURATION_DESTRUCTIVE_DEFAULT}.
   */
  exportCsv(gridApi: GridApi<ClaimSummaryEntity>): void {
    try {
      const columnsToExport = gridApi
        .getAllDisplayedColumns()
        .filter(col => col.getColId() !== 'actions')
        .map(col => col.getColId())

      const totalPages =
        this.$totalCount > 0 ? Math.ceil(this.$totalCount / this.pageSize) : 1
      const currentDate = new Date().toISOString().split('T')[0]

      const fileName = this.t('routes.claimFlow.1.exportCsv.fileName', {
        title: this.t('routes.claimFlow.1.title'),
        page: this.currentPage,
        totalPages,
        totalRows: this.$totalCount,
        date: currentDate
      })

      gridApi.exportDataAsCsv({
        fileName,
        allColumns: false,
        onlySelected: false,
        columnKeys: columnsToExport,
        processCellCallback: params => {
          const columnId = params.column.getColId()
          const value = params.value

          if (columnId === 'potentialAmount') {
            return params.node?.data?.potentialAmountDisplay ?? ''
          }

          if (columnId === 'claimStatus') {
            return params.node?.data?.claimStatusDisplay ?? ''
          }

          return value
        }
      })

      this.ui.toast({
        title: this.t('routes.claimFlow.1.exportCsv.successToast.title'),
        description: this.t(
          'routes.claimFlow.1.exportCsv.successToast.description'
        ),
        variant: 'success'
      })
    } catch (err) {
      this.logger.error('[ClaimFlowStore] exportCsv failed:', err)

      this.ui.toast({
        title: this.t('routes.claimFlow.1.exportCsv.errorToast.title'),
        description: getExceptionMessage(
          err,
          this.t('routes.claimFlow.1.exportCsv.errorToast.description')
        ),
        variant: 'destructive'
      })
    }
  }

  /**
   * Private Methods
   */

  /**
   * Handles filter changes by resetting current page and pagination history.
   * Also resets totalCount so a stale count is never used (e.g., for CSV filename)
   * between when a filter changes and when the new response arrives.
   */
  private _onFilterChange(): void {
    this.resetCurrentPage()
    this.resetPaginationHistory()
    this.$totalCount = 0
  }

  /**
   * Load filter visibility from localStorage
   */
  private _loadFilterVisibility(): VisibleClaimFilters | null {
    const stored = safeGetLocalStorageItem<VisibleClaimFilters>(
      this.environment.localStorage,
      FILTER_VISIBILITY_STORAGE_KEY,
      {
        parseJson: true
      }
    )

    // Narrow away the raw string/boolean variants of the helper's return type;
    // only a parsed object is a usable filter-visibility state.
    return typeof stored === 'object' ? stored : null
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
