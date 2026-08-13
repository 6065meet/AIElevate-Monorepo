import type { ColDef, IServerSideDatasource } from 'ag-grid-community'
import { action, computed, makeObservable, observable } from 'mobx'
import { BaseStore } from '@/src/stores/BaseStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  safeGetLocalStorageItem,
  safeSetLocalStorageItem
} from '../../libs/helpers/localStorage'
import type { BaseDataGridStoreConfig } from './baseDataGridStoreConfig'
import type { DataGridFilterConfig } from './dataGridFilterConfig'
import type { FilterState } from './filterState'

/**
 * Base interface that all URL state types must extend
 * Ensures type safety for sort-related URL parameters
 * @template TSortColumn - The type for the sort column (default: string)
 */
export interface BaseUrlState<TSortColumn extends string = string> {
  sort?: TSortColumn
  sortOrder?: 'asc' | 'desc'
}

/**
 * Base class for DataGrid stores with filter management and localStorage persistence
 * Provides a standard pattern for managing:
 * - Filter visibility and values
 * - Column definitions
 * - Loading and error states
 * - Server-side datasource creation
 * - localStorage persistence of filter preferences
 *
 * @template TEntity - The entity type for grid rows
 * @template TColumnId - Union type of all possible column IDs (default: string)
 * @template TSortableColumnId - Union type of sortable column IDs (default: TColumnId)
 * @template TFilterKey - Union type of filter keys (default: string)
 * @template TUrlState - URL state schema type for type-safe URL persistence (must extend BaseUrlState)
 */
export abstract class BaseDataGridStore<
  TEntity extends object,
  TColumnId extends string = string,
  TSortableColumnId extends TColumnId = TColumnId,
  TFilterKey extends string = string,
  TUrlState extends
    BaseUrlState<TSortableColumnId> = BaseUrlState<TSortableColumnId>
> extends BaseStore<BaseDataGridStoreConfig<TEntity, TFilterKey>> {
  /**
   * LoaderStore for managing grid data loading and error states
   */
  public readonly gridLoader = new LoaderStore(this.rootStore)

  @observable private $error: Error | null = null
  @observable private $fetchError: Error | null = null
  @observable private $fetchCount: number = 0
  @observable private $datasource: IServerSideDatasource | null = null
  @observable private $isInitialized: boolean = false
  @observable private $initialFetchResult: {
    rows: TEntity[]
    totalRows: number
  } | null = null
  @observable protected $visibleFilters: Record<TFilterKey, boolean>
  @observable protected $selectedFilters: Record<TFilterKey, string[]> =
    {} as Record<TFilterKey, string[]>
  @observable protected $searchInput: string = ''
  @observable protected $sortModel?: {
    colId: TSortableColumnId
    sort: 'asc' | 'desc'
  }
  @observable protected $minLoadingTimeMs: number = 300
  @observable protected $rowData?: TEntity[]
  private _pageCache: Map<string, { rows: TEntity[]; totalRows: number }> =
    new Map()
  private _refreshCallbacks: Set<() => void> = new Set()
  private _searchDebounceTimer: NodeJS.Timeout | null = null
  private _filterDebounceTimer: NodeJS.Timeout | null = null
  private _filterDebounceMs: number = 500 // Server-side fetch delay
  private _updateUrlCallback?: (
    state: FilterState<TSortableColumnId, TFilterKey>
  ) => void
  private _hasAppliedUrlState: boolean = false

  /**
   * Constructs a new BaseDataGridStore instance
   */
  constructor(
    rootStore: RootStore,
    config: BaseDataGridStoreConfig<TEntity, TFilterKey>
  ) {
    super(rootStore, config)

    // For URL-based persistence, wait for applyUrlState() to be called
    // For localStorage persistence, load immediately
    if (!config.urlFilterPersistence) {
      const persistedFilters = this._loadFilterState()

      this.$visibleFilters =
        persistedFilters?.visibleFilters ??
        ({ ...config.defaultFilterVisibility } as Record<TFilterKey, boolean>)

      this.$selectedFilters =
        persistedFilters?.selectedFilters ??
        ({} as Record<TFilterKey, string[]>)
      this.$searchInput = ''
      this.$sortModel = persistedFilters?.sortModel
    } else {
      // Start with defaults for URL mode
      this.$visibleFilters = { ...config.defaultFilterVisibility } as Record<
        TFilterKey,
        boolean
      >
      this.$selectedFilters = {} as Record<TFilterKey, string[]>
      this.$searchInput = ''
      this.$sortModel = undefined
    }

    if (config.onRefreshGrid) {
      this._refreshCallbacks.add(config.onRefreshGrid)
    }
    if (this.rowModelType === 'serverSide') {
      this.gridLoader.setIsLoading(true)
    }
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Abstract method to fetch rows from the server
   * Must be implemented by subclasses
   */
  protected abstract fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: TEntity[]; totalRows: number }>

  /**
   * Initializes the grid and performs the first fetch for server-side row model
   * Should be called once when the component mounts
   */
  async init(): Promise<void> {
    if (this.rowModelType !== 'serverSide') return

    // Guard: Don't re-initialize if already initialized
    // This prevents duplicate fetches when the same store instance is reused (e.g., tab switching)
    if (this.$isInitialized) {
      return
    }

    this.$isInitialized = true

    // Create the datasource
    this._createDatasource()
    // Perform the first fetch
    const pageSize = this.cacheBlockSize

    // Use the same cache key format as getRows() for consistency
    const cacheKey = JSON.stringify({
      startRow: 0,
      endRow: pageSize,
      filterModel: {},
      sortModel: []
    })

    this._setFetchError(null)

    // Check cache first - this handles rapid unmount/remount scenarios (tab switching)
    const enableCache = this._options.enablePageCache ?? true
    const cached =
      enableCache && this._pageCache.has(cacheKey)
        ? this._pageCache.get(cacheKey)
        : null

    if (cached) {
      this.$initialFetchResult = cached
      this._setFetchCount(this.$fetchCount + 1)
      this.gridLoader.setIsLoading(false)
      return
    }

    try {
      const result = await this.fetchRows(0, pageSize)
      this._setFetchCount(this.$fetchCount + 1)

      // Store initial result for AG Grid's first getRows call
      this.$initialFetchResult = result

      // Cache the result if enabled
      if (enableCache) {
        this._pageCache.set(cacheKey, result)
      }
    } catch (error) {
      this.logger.error('Error fetching initial rows:', error)
      this._setError(error as Error)
      this.gridLoader.setError(error)
    } finally {
      // Ensure loading state is cleared
      setTimeout(() => {
        this.gridLoader.setIsLoading(false)
      }, this.$minLoadingTimeMs)
    }
  }

  /**
   * Creates an AG Grid server-side datasource for infinite scroll
   * Private method - datasource is exposed via computed property
   */
  private _createDatasource(): void {
    if (this.$datasource) {
      return
    }

    this.$datasource = {
      getRows: async params => {
        const { startRow, endRow, sortModel } = params.request
        const pageSize = (endRow ?? 50) - (startRow ?? 0)
        const isFirstPage = startRow === 0

        // Update sort state from AG Grid's request
        if (sortModel && sortModel.length > 0) {
          const firstSort = sortModel[0]
          if (firstSort?.colId && firstSort.sort) {
            this._updateSortModel(
              firstSort.colId as TSortableColumnId,
              firstSort.sort
            )
          }
        } else if (sortModel && sortModel.length === 0) {
          // Clear sort when no sort model
          this._clearSortModel()
        }

        // Serialize the entire request object to create a unique cache key
        // This ensures cache invalidation when any request parameter changes
        const cacheKey = JSON.stringify(params.request)
        const enableCache = this._options.enablePageCache ?? true

        // If this is the first page and we already fetched it in init(), use that data
        // But also cache it properly so subsequent calls can use the cache
        if (isFirstPage && this.$initialFetchResult) {
          const result = this.$initialFetchResult
          this.$initialFetchResult = null // Clear it so subsequent refreshes will fetch

          // Cache the initial result if caching is enabled
          if (enableCache) {
            this._pageCache.set(cacheKey, result)
          }

          params.success({
            rowData: result.rows,
            rowCount: result.totalRows
          })
          return
        }

        // Check cache first if enabled
        const cached =
          enableCache && this._pageCache.has(cacheKey)
            ? this._pageCache.get(cacheKey)
            : null
        if (cached) {
          params.success({
            rowData: cached.rows,
            rowCount: cached.totalRows
          })
          return
        }

        //this.gridLoader.setLoading(true)
        this._setFetchError(null)
        const isFirstLoad = this.$fetchCount === 0

        try {
          const result = await this.fetchRows(startRow ?? 0, pageSize)
          this._setFetchCount(this.$fetchCount + 1)

          // Cache the result if enabled
          if (enableCache) {
            this._pageCache.set(cacheKey, result)
          }

          params.success({
            rowData: result.rows,
            rowCount: result.totalRows
          })
        } catch (error) {
          this.logger.error('Error fetching rows:', error)

          // First load errors are critical and should crash the page
          if (isFirstLoad) {
            this._setError(error as Error)
            this.gridLoader.setError(error as Error)
          } else {
            // Subsequent fetch errors are non-critical, show toast instead
            this._setFetchError(error as Error)
          }
          params.fail()
        } finally {
          // Ensure loading state is cleared
          this.gridLoader.setIsLoading(false)
        }
      }
    }
  }

  /**
   * Computed Properties
   */

  @computed
  get minLoadingTimeMs(): number {
    return this.$minLoadingTimeMs
  }

  /**
   * Gets the current sort model
   */
  @computed
  get sortModel():
    | { colId: TSortableColumnId; sort: 'asc' | 'desc' }
    | undefined {
    return this.$sortModel
  }

  /**
   * Gets the server-side datasource
   * Returns null if datasource hasn't been created yet
   */
  @computed
  get serverSideDatasource(): IServerSideDatasource | null {
    return this.$datasource
  }

  /**
   * Gets the column definitions for the grid
   */
  @computed
  get columnDefs(): ColDef<TEntity>[] {
    return this._options.createColumnDefinitions()
  }

  /**
   * Gets the loading state
   */
  @computed
  get isLoading(): boolean {
    return this.gridLoader.isLoading
  }

  /**
   * Gets whether the initial load has completed
   */
  @computed
  get fetchCount(): number {
    return this.$fetchCount
  }

  /**
   * Gets whether the initial load has completed
   */
  @computed
  get isInitialLoadComplete(): boolean {
    return this.$fetchCount > 0
  }

  /**
   * Gets the critical error state
   */
  @computed
  get error(): Error | null {
    return this.$error
  }

  /**
   * Gets the non-critical fetch error state
   */
  @computed
  get fetchError(): Error | null {
    return this.$fetchError
  }

  /**
   * Gets the visible filters configuration
   */
  @computed
  get visibleFilters(): Record<TFilterKey, boolean> {
    return this.$visibleFilters
  }

  /**
   * Gets the selected filter values
   */
  @computed
  get selectedFilters(): Record<TFilterKey, string[]> {
    return this.$selectedFilters
  }

  /**
   * Gets the search input value
   */
  @computed
  get searchInput(): string {
    return this.$searchInput
  }

  /**
   * Gets the filter configurations for rendering
   */
  @computed
  get filterConfigs(): DataGridFilterConfig<TFilterKey>[] {
    return this._options.filterConfigs
  }

  /**
   * Gets the search placeholder text
   */
  @computed
  get searchPlaceholder(): string {
    return this._options.searchPlaceholder
  }

  /**
   * Gets the search aria label text
   */
  @computed
  get searchAriaLabel(): string {
    return this._options.searchAriaLabel
  }

  /**
   * Gets the row model type
   */
  @computed
  get rowModelType(): 'clientSide' | 'serverSide' {
    return this._options.rowModelType ?? 'serverSide'
  }

  /**
   * Gets the getRowId function
   */
  @computed
  get getRowId(): (params: { data: TEntity }) => string {
    return this._options.getRowId
  }

  /**
   * Gets the fetch error title
   */
  @computed
  get fetchErrorTitle(): string | undefined {
    return this._options.fetchErrorTitle
  }

  /**
   * Gets the fetch error description
   */
  @computed
  get fetchErrorDescription(): string | undefined {
    return this._options.fetchErrorDescription
  }

  /**
   * Gets the columns tool panel label
   */
  @computed
  get columnsToolPanelLabel(): string {
    return this._options.columnsToolPanelLabel ?? 'Columns'
  }

  /**
   * Gets the server side initial row count
   */
  @computed
  get serverSideInitialRowCount(): number {
    return this._options.serverSideInitialRowCount ?? 50
  }

  /**
   * Gets the cache block size
   */
  @computed
  get cacheBlockSize(): number {
    return this._options.cacheBlockSize ?? 50
  }

  /**
   * Gets whether page caching is enabled
   */
  @computed
  get enablePageCache(): boolean {
    return this._options.enablePageCache ?? true
  }

  /**
   * Gets the header height
   */
  @computed
  get headerHeight(): number {
    return this._options.headerHeight ?? 48
  }

  /**
   * Gets the row height
   */
  @computed
  get rowHeight(): number | undefined {
    return this._options.rowHeight
  }

  /**
   * Gets the default column definition
   */
  @computed
  get defaultColDef(): Partial<ColDef<TEntity>> | undefined {
    return this._options.defaultColDef
  }

  /**
   * Gets whether to show filters
   */
  @computed
  get showFilters(): boolean {
    return this._options.showFilters ?? true
  }

  /**
   * Gets the no rows overlay component
   */
  @computed
  get noRowsOverlayComponent(): React.ComponentType | undefined {
    return this._options.noRowsOverlayComponent
  }

  /**
   * Gets the onColumnStateChanged callback
   */
  @computed
  get onColumnStateChanged(): (() => void) | undefined {
    return this._options.onColumnStateChanged
  }

  /**
   * Gets the getRowId function
   */
  @computed
  get gridName(): string {
    return this._options.gridName
  }

  /**
   * Gets the row data for clientSide row model
   */
  @computed
  get rowData(): TEntity[] | undefined {
    return this.$rowData
  }

  /**
   * Actions
   */

  /**
   * Sets the visibility of a specific filter
   */
  @action
  setFilterVisibility(filterKey: TFilterKey, isVisible: boolean): void {
    this.$visibleFilters = {
      ...this.$visibleFilters,
      [filterKey]: isVisible
    }

    // Clear filter value when hiding
    if (!isVisible && this.$selectedFilters[filterKey]) {
      this.$selectedFilters = {
        ...this.$selectedFilters,
        [filterKey]: []
      }
    }

    this._saveFilterState()
  }

  /**
   * Sets the selected values for a specific filter
   */
  @action
  setSelectedFilterValues(filterKey: TFilterKey, values: string[]): void {
    // Update the UI immediately for responsive feedback
    this.$selectedFilters = {
      ...this.$selectedFilters,
      [filterKey]: values
    }

    // Clear any existing debounce timer
    if (this._filterDebounceTimer) {
      clearTimeout(this._filterDebounceTimer)
    }

    // Debounce the server-side operations
    this._filterDebounceTimer = setTimeout(() => {
      this._saveFilterState()
      this.clearPageCache() // Clear cache when filters change
      this._triggerRefresh() // Trigger grid refresh
    }, this._filterDebounceMs)
  }

  /**
   * Clears all filter values
   */
  @action
  clearAllFilters(): void {
    this.$selectedFilters = {} as Record<TFilterKey, string[]>
    this._saveFilterState()
    this.clearPageCache() // Clear cache when filters are cleared
    this._triggerRefresh() // Trigger grid refresh
  }

  /**
   * Sets the search input value with debouncing
   * Updates UI immediately but debounces the server-side refresh
   */
  @action
  setSearchInput(value: string): void {
    // Update the UI immediately for responsive typing feedback
    this.$searchInput = value

    // Clear any existing debounce timer
    if (this._searchDebounceTimer) {
      clearTimeout(this._searchDebounceTimer)
    }

    // Debounce the server-side operations
    this._searchDebounceTimer = setTimeout(() => {
      this.clearPageCache() // Clear cache when search changes
      this._triggerRefresh() // Trigger grid refresh
    }, this._filterDebounceMs)
  }

  /**
   * Clears the fetch error
   */
  @action
  clearFetchError(): void {
    this.$fetchError = null
  }

  /**
   * Cleanup method to prevent memory leaks
   * Should be called when the store is destroyed or component unmounts
   */
  destroy(): void {
    // Clear debounce timers to prevent callbacks from executing after destruction
    if (this._searchDebounceTimer) {
      clearTimeout(this._searchDebounceTimer)
      this._searchDebounceTimer = null
    }
    if (this._filterDebounceTimer) {
      clearTimeout(this._filterDebounceTimer)
      this._filterDebounceTimer = null
    }
  }

  /**
   * Clears the page cache
   * Useful when data needs to be refreshed (e.g., after filters change)
   */
  clearPageCache(): void {
    this._pageCache.clear()
    this.$initialFetchResult = null // Also clear initial fetch result
  }

  /**
   * Adds a refresh callback handler
   * Supports multiple DataGrid instances sharing the same store.
   * Each instance can register its own callback, and all will be invoked when filters change.
   *
   * @param callback - Function to call when grid needs to refresh
   * @returns Cleanup function to remove the callback
   *
   * Example:
   *   const cleanup = store.addRefreshCallback(() => api.refreshServerSide())
   *   // Later, on unmount:
   *   cleanup()
   */
  addRefreshCallback(callback: () => void): () => void {
    this._refreshCallbacks.add(callback)
    // Return cleanup function
    return () => this.removeRefreshCallback(callback)
  }

  /**
   * Removes a refresh callback handler
   *
   * @param callback - The callback to remove
   */
  removeRefreshCallback(callback: () => void): void {
    this._refreshCallbacks.delete(callback)
  }

  /**
   * Triggers all registered refresh callbacks
   * @private
   */
  private _triggerRefresh(): void {
    this._refreshCallbacks.forEach(callback => callback())
  }

  /**
   * Converts store FilterState to URL search params using the configured mapping
   * This is a generic method that works with any TUrlState type
   *
   * @param state - The current filter state from the store
   * @returns Partial URL state object with type-safe properties
   */
  protected convertStateToUrlParams(
    state: FilterState<TSortableColumnId, TFilterKey>
  ): Partial<TUrlState> {
    if (!this._options.urlFilterPersistence) {
      throw new Error(
        'convertStateToUrlParams() called but urlFilterPersistence is not configured'
      )
    }

    const config = this._options.urlFilterPersistence
    const urlState: Record<string, unknown> = {}

    // Apply sort - only include sortOrder if sort field is present
    if (state.sortModel?.colId) {
      urlState[config.sortUrlKey] = state.sortModel.colId
      urlState[config.sortOrderUrlKey] = state.sortModel.sort
    }

    // Apply filters - map from filter keys to URL keys
    Object.entries(state.selectedFilters).forEach(([filterKey, values]) => {
      const urlKey = config.filterKeyToUrlKey[filterKey]
      if (urlKey && values && Array.isArray(values) && values.length > 0) {
        urlState[urlKey] = values
      }
    })

    return urlState as Partial<TUrlState>
  }

  /**
   * Converts URL search params to store FilterState using the configured mapping
   * This is a generic method that works with any TUrlState type
   *
   * @param urlState - The URL state object (partial, from URL search params)
   * @returns FilterState object ready to apply to the store
   */
  protected convertUrlParamsToState(
    urlState: Partial<TUrlState>
  ): Partial<FilterState<TSortableColumnId, TFilterKey>> {
    if (!this._options.urlFilterPersistence) {
      throw new Error(
        'convertUrlParamsToState() called but urlFilterPersistence is not configured'
      )
    }

    const config = this._options.urlFilterPersistence
    const state: Partial<FilterState<TSortableColumnId, TFilterKey>> = {
      selectedFilters: {} as Record<TFilterKey, string[]>,
      visibleFilters: { ...this._options.defaultFilterVisibility } as Record<
        TFilterKey,
        boolean
      >
    }

    // Extract sort - now type-safe with BaseUrlState
    if (urlState.sort && urlState.sortOrder) {
      state.sortModel = {
        colId: urlState.sort as TSortableColumnId,
        sort: urlState.sortOrder
      }
    }

    // Extract filters - map from URL keys to filter keys
    Object.entries(config.filterKeyToUrlKey).forEach(([filterKey, urlKey]) => {
      const values = urlState[urlKey as keyof TUrlState]
      // Normalize to array - handle both single values and arrays from URL parsing
      const normalizedValues = values
        ? Array.isArray(values)
          ? values
          : [values]
        : []

      if (
        normalizedValues.length > 0 &&
        state.selectedFilters &&
        state.visibleFilters
      ) {
        state.selectedFilters[filterKey as TFilterKey] =
          normalizedValues as string[]
        state.visibleFilters[filterKey as TFilterKey] = true
      }
    })

    return state
  }

  /**
   * Applies state from URL search params (for URL-based persistence)
   * Must be called by the component when using URL-based persistence
   *
   * @param urlState - State object from URL search params
   * @param updateUrlCallback - Callback to update URL when state changes
   */
  @action
  applyUrlState(
    urlState: Partial<TUrlState>,
    updateUrlCallback: (
      state: FilterState<TSortableColumnId, TFilterKey>
    ) => void
  ): void {
    if (!this._options.urlFilterPersistence) {
      throw new Error(
        'applyUrlState() called but urlFilterPersistence is not configured'
      )
    }

    // Store the callback for future updates
    this._updateUrlCallback = updateUrlCallback

    // Convert URL state to FilterState
    const convertedState = this.convertUrlParamsToState(urlState)

    // Check if URL has any meaningful state
    const hasAnyUrlState = !!(
      convertedState.sortModel ||
      (convertedState.selectedFilters &&
        Object.values(convertedState.selectedFilters).some(
          (vals): vals is string[] => Array.isArray(vals) && vals.length > 0
        ))
    )

    // Only apply URL state if:
    // 1. This is the first time applyUrlState is called on this store instance, OR
    // 2. The URL actually contains state to apply
    // This prevents clearing the store when navigating back with an empty URL
    if (!this._hasAppliedUrlState || hasAnyUrlState) {
      this._hasAppliedUrlState = true

      // Apply the converted state
      if (convertedState.sortModel) {
        this.$sortModel = convertedState.sortModel
      }

      if (convertedState.selectedFilters) {
        this.$selectedFilters = convertedState.selectedFilters
      }

      if (convertedState.visibleFilters) {
        this.$visibleFilters = convertedState.visibleFilters
      }
    }
  }

  /**
   * Helper method to create a clean URL state object from FilterState
   * Removes undefined/null values to keep URLs clean
   *
   * @param state - The filter state to convert
   * @returns Clean URL state object with no undefined values
   */
  createCleanUrlState(
    state: FilterState<TSortableColumnId, TFilterKey>
  ): Partial<TUrlState> {
    const urlState = this.convertStateToUrlParams(state)

    // Remove undefined and null values to keep URL clean
    const cleanState: Record<string, unknown> = {}
    Object.entries(urlState).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        cleanState[key] = value
      }
    })

    return cleanState as Partial<TUrlState>
  }

  /**
   * Gets whether URL-based persistence is enabled
   */
  @computed
  get usesUrlPersistence(): boolean {
    return !!this._options.urlFilterPersistence
  }

  /**
   * Protected Actions
   */

  /**
   * Sets the fetch count
   */
  @action
  protected _setFetchCount(count: number): void {
    this.$fetchCount = count
  }

  /**
   * Sets the critical error state
   */
  @action
  protected _setError(error: Error | null): void {
    this.$error = error
  }

  /**
   * Sets the non-critical fetch error state
   */
  @action
  protected _setFetchError(error: Error | null): void {
    this.$fetchError = error
  }

  /**
   * Private Methods
   */

  /**
   * Loads filter state from localStorage
   */
  private _loadFilterState(): FilterState<
    TSortableColumnId,
    TFilterKey
  > | null {
    if (!this._options.filterStorageKey) {
      return null
    }

    const stored = safeGetLocalStorageItem<
      FilterState<TSortableColumnId, TFilterKey>
    >(this.environment.localStorage, this._options.filterStorageKey, {
      parseJson: true
    })

    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
      return null
    }

    return stored as FilterState<TSortableColumnId, TFilterKey>
  }

  /**
   * Saves filter state to localStorage or URL
   */
  private _saveFilterState(): void {
    const state: FilterState<TSortableColumnId, TFilterKey> = {
      visibleFilters: this.$visibleFilters,
      selectedFilters: this.$selectedFilters,
      sortModel: this.$sortModel
    }

    // URL-based persistence
    if (this._options.urlFilterPersistence && this._updateUrlCallback) {
      this._updateUrlCallback(state)
    }
    // localStorage-based persistence
    else if (this._options.filterStorageKey) {
      safeSetLocalStorageItem(
        this.environment.localStorage,
        this._options.filterStorageKey,
        state
      )
    }
  }

  /**
   * Updates sort model and persists to localStorage
   */
  @action
  private _updateSortModel(
    colId: TSortableColumnId,
    sort: 'asc' | 'desc'
  ): void {
    this.$sortModel = { colId, sort }
    this._saveFilterState()
  }

  /**
   * Clears sort model and persists to localStorage
   */
  @action
  private _clearSortModel(): void {
    this.$sortModel = undefined
    this._saveFilterState()
  }

  /**
   * Static Methods
   */
}
