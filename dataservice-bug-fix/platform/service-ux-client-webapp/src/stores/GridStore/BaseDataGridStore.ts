import type { ColDef, IServerSideDatasource } from 'ag-grid-community'
import { action, computed, makeObservable, observable } from 'mobx'
import { BaseStore } from '@/src/stores/BaseStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  safeGetLocalStorageItem,
  safeSetLocalStorageItem
} from '../../libs/helpers/localStorage'

/**
 * Context information passed to filter language callbacks
 */
export interface FilterLanguageContext {
  /** Number of items (selected count, total count, etc.) */
  count: number
  /** Label of the first selected item (for active filter display) */
  firstLabel?: string
}

/**
 * Callback function type for filter language labels
 * Receives context with count and optionally firstLabel
 */
export type FilterLanguageCallback = (context: FilterLanguageContext) => string

/**
 * Language for a single filter
 *
 * All properties accept either:
 * - Pre-translated strings for simple labels
 * - Callback functions for labels that need interpolation/pluralization
 */
export interface FilterLanguage {
  /** Placeholder text for the filter input */
  placeholder: string | FilterLanguageCallback
  /** Label showing how many items are selected (e.g., "3 selected") */
  selectedCountLabel: string | FilterLanguageCallback
  /** Label showing total count of available items (e.g., "15 items") - uses pluralization */
  totalCountLabel: string | FilterLanguageCallback
  /** Label for active filter display (e.g., "2 payers", "Item A") - uses pluralization */
  activeFilterLabel: string | FilterLanguageCallback
}

/**
 * Configuration for a single filter in the DataGrid
 */
export interface DataGridFilterConfig {
  /**
   * Unique key for the filter
   */
  filterKey: string
  /**
   * Language configuration for the filter
   * Contains labels as either pre-translated strings or callback functions
   */
  lang: FilterLanguage
  /**
   * Static options for client-side filters (e.g., code types)
   */
  staticOptions?: Array<{ label: string; value: string }>
  /**
   * Function to fetch options from server for autocomplete
   */
  fetchOptions?: (
    searchTerm: string
  ) => Promise<Array<{ label: string; value: string }>>
}

/**
 * Configuration for filter preferences persistence
 */
export interface FilterPreferencesConfig {
  /**
   * Storage key for persisting filter state
   */
  storageKey: string
}

/**
 * Base configuration for a DataGrid store
 */
export interface BaseDataGridStoreConfig<TEntity extends object = object> {
  /**
   * Name of the grid to help traceability
   */
  gridName: string
  /**
   * Unique key for localStorage storage of column state
   */
  columnStorageKey?: string
  /**
   * Unique key for localStorage storage of filter state
   */
  filterStorageKey: string
  /**
   * Default filter visibility configuration
   */
  defaultFilterVisibility: Record<string, boolean>
  /**
   * Column definitions factory function
   */
  createColumnDefinitions: () => ColDef<TEntity>[]
  /**
   * Filter configurations for the grid
   */
  filterConfigs: DataGridFilterConfig[]
  /**
   * Search placeholder text (pre-translated)
   */
  searchPlaceholder: string
  /**
   * Search aria label text (pre-translated)
   */
  searchAriaLabel: string
  /**
   * Row model type for AG Grid
   */
  rowModelType?: 'clientSide' | 'serverSide'
  /**
   * Function to get row ID for AG Grid
   */
  getRowId?: (params: { data: TEntity }) => string
  /**
   * Title for fetch error toast (optional, defaults to translation key)
   */
  fetchErrorTitle?: string
  /**
   * Description for fetch error toast (optional, defaults to translation key)
   */
  fetchErrorDescription?: string
  /**
   * Label for columns tool panel (optional, defaults to 'Columns')
   */
  columnsToolPanelLabel?: string
  /**
   * CSS class name for the grid container
   */
  className?: string
  /**
   * Initial row count for server-side row model
   */
  serverSideInitialRowCount?: number
  /**
   * Cache block size for server-side row model
   */
  cacheBlockSize?: number
  /**
   * Whether to cache fetched pages (defaults to true)
   */
  enablePageCache?: boolean
  /**
   * Header height in pixels
   */
  headerHeight?: number
  /**
   * Row height in pixels
   */
  rowHeight?: number
  /**
   * Default column definition overrides
   */
  defaultColDef?: Partial<ColDef<TEntity>>
  /**
   * Whether to show filters
   */
  showFilters?: boolean
  /**
   * No rows overlay component
   */
  noRowsOverlayComponent?: React.ComponentType
  /**
   * Loading overlay component
   */
  loadingOverlayComponent?: React.ComponentType
  /**
   * Callback for column state changes
   */
  onColumnStateChanged?: () => void
  /**
   * Callback for row clicked
   */
  onRowClicked?: (event: unknown) => void
  /**
   * Function to get row class
   */
  getRowClass?: (params: unknown) => string | string[] | undefined
  /**
   * Test ID key for testing
   */
  testIdKey?: string
}

/**
 * Serializable filter state for localStorage persistence
 */
export interface FilterState {
  visibleFilters: Record<string, boolean>
  selectedFilters: Record<string, string[]>
  searchInput?: string
}

/**
 * Base class for DataGrid stores with filter management and localStorage persistence
 * Provides a standard pattern for managing:
 * - Filter visibility and values
 * - Column definitions
 * - Loading and error states
 * - Server-side datasource creation
 * - localStorage persistence of filter preferences
 */
export abstract class BaseDataGridStore<
  TEntity extends object
> extends BaseStore<BaseDataGridStoreConfig<TEntity>> {
  /**
   * LoaderStore for managing grid data loading and error states
   */
  public readonly gridLoader = new LoaderStore()

  @observable private $error: Error | null = null
  @observable private $fetchError: Error | null = null
  @observable private $fetchCount: number = 0
  @observable private $datasource: IServerSideDatasource | null = null
  @observable protected $visibleFilters: Record<string, boolean>
  @observable protected $selectedFilters: Record<string, string[]> = {}
  @observable protected $searchInput: string = ''
  @observable protected $minLoadingTimeMs: number = 300
  private _pageCache: Map<string, { rows: TEntity[]; totalRows: number }> =
    new Map()

  /**
   * Constructs a new BaseDataGridStore instance
   */
  constructor(rootStore: RootStore, config: BaseDataGridStoreConfig<TEntity>) {
    super(rootStore, config)

    // Load persisted filter visibility or use defaults
    const persistedFilters = this._loadFilterState()

    this.$visibleFilters = persistedFilters?.visibleFilters ?? {
      ...config.defaultFilterVisibility
    }

    this.$selectedFilters = persistedFilters?.selectedFilters ?? {}
    this.$searchInput = persistedFilters?.searchInput ?? ''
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
  @action
  async init(): Promise<void> {
    if (this.rowModelType !== 'serverSide') return
    // Create the datasource
    this._createDatasource()
    // Perform the first fetch
    const pageSize = this.cacheBlockSize
    const cacheKey = JSON.stringify({ startRow: 0, endRow: pageSize })

    this._setFetchError(null)

    try {
      const result = await this.fetchRows(0, pageSize)
      this._setFetchCount(this.$fetchCount + 1)

      // Cache the result if enabled
      const enableCache = this._options.enablePageCache ?? true
      if (enableCache) {
        this._pageCache.set(cacheKey, result)
      }
    } catch (error) {
      this.logger.error('Error fetching initial rows:', error)
      this._setError(error as Error)
      this.gridLoader.setError(error as Error)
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
        const { startRow, endRow } = params.request
        const pageSize = (endRow ?? 50) - (startRow ?? 0)
        // Serialize the entire request object to create a unique cache key
        // This ensures cache invalidation when any request parameter changes
        const cacheKey = JSON.stringify(params.request)
        const enableCache = this._options.enablePageCache ?? true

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
        console.log('BaseDataGridStore: Fetching rows...', {
          startRow,
          pageSize
        })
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
  get visibleFilters(): Record<string, boolean> {
    return this.$visibleFilters
  }

  /**
   * Gets the selected filter values
   */
  @computed
  get selectedFilters(): Record<string, string[]> {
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
  get filterConfigs(): DataGridFilterConfig[] {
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
  get getRowId(): ((params: { data: TEntity }) => string) | undefined {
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
   * Gets the onRowClicked callback
   */
  @computed
  get onRowClicked(): ((event: unknown) => void) | undefined {
    return this._options.onRowClicked
  }

  /**
   * Gets the getRowClass function
   */
  @computed
  get getRowClass():
    | ((params: unknown) => string | string[] | undefined)
    | undefined {
    return this._options.getRowClass
  }

  /**
   * Gets the test ID key
   */
  @computed
  get testIdKey(): string | undefined {
    return this._options.testIdKey
  }

  /**
   * Actions
   */

  /**
   * Sets the visibility of a specific filter
   */
  @action
  setFilterVisibility(filterKey: string, isVisible: boolean): void {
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
  setSelectedFilterValues(filterKey: string, values: string[]): void {
    this.$selectedFilters = {
      ...this.$selectedFilters,
      [filterKey]: values
    }

    this._saveFilterState()
    this.clearPageCache() // Clear cache when filters change
  }

  /**
   * Clears all filter values
   */
  @action
  clearAllFilters(): void {
    this.$selectedFilters = {}
    this._saveFilterState()
    this.clearPageCache() // Clear cache when filters are cleared
  }

  /**
   * Sets the search input value
   */
  @action
  setSearchInput(value: string): void {
    this.$searchInput = value
    this._saveFilterState()
    this.clearPageCache() // Clear cache when search changes
  }

  /**
   * Clears the fetch error
   */
  @action
  clearFetchError(): void {
    this.$fetchError = null
  }

  /**
   * Clears the page cache
   * Useful when data needs to be refreshed (e.g., after filters change)
   */
  @action
  clearPageCache(): void {
    this._pageCache.clear()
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
  private _loadFilterState(): FilterState | null {
    const stored = safeGetLocalStorageItem<FilterState>(
      this.environment.localStorage,
      this._options.filterStorageKey,
      {
        parseJson: true
      }
    )

    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
      return null
    }

    return stored as FilterState
  }

  /**
   * Saves filter state to localStorage
   */
  private _saveFilterState(): void {
    const state: FilterState = {
      visibleFilters: this.$visibleFilters,
      selectedFilters: this.$selectedFilters,
      searchInput: this.$searchInput
    }

    safeSetLocalStorageItem(
      this.environment.localStorage,
      this._options.filterStorageKey,
      state
    )
  }

  /**
   * Static Methods
   */
}
