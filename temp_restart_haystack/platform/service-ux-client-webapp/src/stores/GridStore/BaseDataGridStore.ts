import type {
  ColDef,
  ColumnState,
  DefaultMenuItem,
  GetMainMenuItemsParams,
  GridApi,
  ICellRendererParams,
  IServerSideDatasource,
  MenuItemDef
} from 'ag-grid-community'
import { action, computed, makeObservable, observable } from 'mobx'
import type {
  ColumnStatePreference,
  DataGridState
} from '@/library-common-resources/types/dataGridState'
import { isDefined } from '@/library-common-resources/utils/predicates'
import type {
  BuildListParamsQueryConfig,
  FieldMapping
} from '@/library-common-resources/validators/domains/Common/entities/listParams'
import { buildListParamsQuery } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import { displayCellValue } from '@/service-design-system'
import { ensureValue } from '@/service-design-system/lib/ensureValue'
import { BaseStore } from '@/src/stores/BaseStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import { BaseDataGridUserPreferenceStore } from './BaseDataGridUserPreferenceStore'
import type { BaseDataGridStoreConfig } from './baseDataGridStoreConfig'
import type { DataGridFilterConfig } from './dataGridFilterConfig'
import type { EmptyStateMessage } from './types'

/**
 * Base interface that all URL state types must extend
 * Ensures type safety for sort-related URL parameters
 * @template TSortColumn - The type for the sort column (default: string)
 */
export interface BaseUrlState<TSortColumn extends string = string>
  extends Record<string, unknown> {
  sort?: TSortColumn
  sortOrder?: 'asc' | 'desc'
}

/**
 * Re-export types from library-common-resources for convenience
 * These are used when building ListParams query strings
 */
export type { FieldMapping, BuildListParamsQueryConfig }

/**
 * Base class for DataGrid stores with filter management and persistent storage persistence
 * Provides a standard pattern for managing:
 * - Filter visibility and values
 * - Column definitions
 * - Loading and error states
 * - Server-side datasource creation
 * - persistent storage persistence of filter preferences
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
> extends BaseStore<BaseDataGridStoreConfig<TEntity, TFilterKey, TUrlState>> {
  /**
   * LoaderStore for managing grid data loading and error states
   */
  public readonly gridLoader = new LoaderStore(this.rootStore)

  /**
   * LoaderStore for managing filter preference loading state
   */
  public readonly filterLoader = new LoaderStore(this.rootStore)

  /**
   * User preference store for managing filter state persistence
   */
  public readonly userPreferenceStore: BaseDataGridUserPreferenceStore<
    TSortableColumnId,
    TFilterKey,
    TColumnId
  >

  @observable private $error: Error | null = null
  @observable private $fetchError: Error | null = null
  @observable private $fetchCount: number = 0
  @observable private $datasource: IServerSideDatasource | null = null
  @observable private $isInitialized: boolean = false
  @observable private $isInitializing: boolean = false
  @observable private $isInitialMountComplete: boolean = false
  @observable private $isApplyingInitialColumnState: boolean = false
  @observable protected $hasAppliedColumnState: boolean = false
  @observable private $hasPersistedColumnState: boolean = false
  @observable protected $visibleFilters: Record<TFilterKey, boolean>
  @observable protected $selectedFilters: Partial<
    Record<TFilterKey, string[]>
  > = {}
  @observable protected $searchInput: string = ''
  @observable protected $sortModel?: {
    colId: TSortableColumnId
    sort: 'asc' | 'desc'
  }
  @observable private $columnState?: Partial<
    Record<TColumnId, ColumnStatePreference>
  >
  @observable private $columnOrder?: TColumnId[]
  @observable private $isColumnsPanelOpen: boolean = false
  @observable protected $minLoadingTimeMs: number = 500
  @observable protected $rowData?: TEntity[]
  @observable private $isUsingNonDefaultState: boolean = false
  @observable private $totalRowCount: number = 0
  @observable private $isReloadingFromFilterChange: boolean = false
  @observable private $filterCacheKey: number = 0
  private _pageCache: Map<string, { rows: TEntity[]; totalRows: number }> =
    new Map()
  private _refreshCallbacks: Set<() => void> = new Set()
  private _searchDebounceTimer: NodeJS.Timeout | null = null
  private _filterDebounceTimer: NodeJS.Timeout | null = null
  private _filterDebounceMs: number = 500 // Server-side fetch delay
  private _contiguousLoadedRowCount: number = 0
  private _saveStateDebounceTimer: NodeJS.Timeout | null = null
  private _saveStateDebounceMs: number = 500 // State persistence delay
  private _urlUpdateDebounceTimer: NodeJS.Timeout | null = null
  private _urlUpdateDebounceMs: number = 50 // Batch rapid URL changes
  private _updateUrlCallback?: (
    state: DataGridState<TSortableColumnId, TFilterKey, TColumnId>
  ) => void
  private _hasAppliedUrlState: boolean = false
  /** Tracks whether external row data has been explicitly set at least once (client-side grids only). */
  @observable protected $clientDataHasBeenSet: boolean = false
  private _urlStateHasMeaningfulData: boolean = false
  private _initPromise: Promise<void> | null = null

  /**
   * Constructs a new BaseDataGridStore instance
   */
  constructor(
    rootStore: RootStore,
    config: BaseDataGridStoreConfig<TEntity, TFilterKey, TUrlState>
  ) {
    super(rootStore, config)

    // Initialize user preference store
    this.userPreferenceStore = new BaseDataGridUserPreferenceStore(rootStore, {
      preferenceName: config.filterPreferenceName
    })

    // Initialize with defaults - will be loaded asynchronously
    this.$visibleFilters = ensureValue<Record<TFilterKey, boolean>>({
      ...config.defaultFilterVisibility
    })

    // Initialize with defaults - will be loaded asynchronously when init() is called
    this.$selectedFilters = {}
    this.$searchInput = ''
    this.$sortModel = undefined

    // Set filter loader to loading state initially - will be cleared after preferences load
    this.filterLoader.setIsLoading(true)

    if (config.onRefreshGrid) {
      this._refreshCallbacks.add(config.onRefreshGrid)
    }
    // Set grid loader to loading state initially - will be cleared after first data fetch (or if client side, after preferences have loaded)
    this.gridLoader.setIsLoading(true)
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
   * Helper to calculate totalRows from pagination metadata, accounting for filtering.
   *
   * When using 'filter' strategy, items may be filtered out post-query due to
   * schema validation failures. This helper estimates the actual total by applying
   * the filtering rate observed on the current page to the ES total.
   *
   * @param paginationMetadata - Pagination metadata from API response
   * @param actualRowCount - Number of rows actually returned (after filtering)
   * @returns Adjusted total row count for AG Grid
   */
  protected static calculateTotalRows(
    paginationMetadata:
      | {
          type: string
          total?: number
          filtering?: {
            totalItemsOnPage: number
            validItems: number
            filteredOut: number
          }
        }
      | undefined,
    actualRowCount: number
  ): number {
    if (paginationMetadata?.type === 'offset') {
      const baseTotal = paginationMetadata.total ?? actualRowCount

      // If filtering occurred, adjust the total estimate
      if (paginationMetadata.filtering) {
        const { totalItemsOnPage, validItems } = paginationMetadata.filtering
        if (totalItemsOnPage > 0 && validItems < totalItemsOnPage) {
          // Calculate filter rate and apply to total
          const filterRate = validItems / totalItemsOnPage
          return Math.ceil(baseTotal * filterRate)
        }
      }

      return baseTotal
    }

    // For cursor pagination or no pagination, use actual row count
    return actualRowCount
  }

  /**
   * Resolves how many raw items were consumed on a page before post-fetch filtering.
   * Used to advance offset pagination correctly when sparse pages are encountered.
   */
  protected resolveRawItemsFetchedOnPage(
    paginationMetadata:
      | {
          type?: string
          filtering?: {
            totalItemsOnPage?: number
          }
        }
      | undefined,
    pageSize: number
  ): number {
    if (paginationMetadata?.type === 'offset') {
      const rawItems =
        paginationMetadata.filtering?.totalItemsOnPage ?? pageSize
      return rawItems > 0 ? rawItems : pageSize
    }

    return pageSize
  }

  /**
   * Default limit for how many additional raw pages a single request can probe.
   * Kept as an instance-level setting so subclasses can override in the future.
   */
  protected get listParamsAutoAdvanceMaxPages(): number {
    return 12
  }

  /**
   * Generic helper for ListParams-backed grid fetches.
   *
   * Internally this handles sparse page behavior caused by post-fetch filtering:
   * it auto-advances while `hasMore=true` to fill the requested block when
   * possible, and compacts trailing phantom rows when raw pages are exhausted.
   */
  protected async fetchListParamsRows<TRow>({
    startRow,
    pageSize,
    fetchPage,
    maxAutoAdvancePages
  }: {
    startRow: number
    pageSize: number
    fetchPage: (pageStartRow: number) => Promise<{
      rows: TRow[]
      paginationMetadata:
        | {
            type: string
            hasMore?: boolean
            total?: number
            filtering?: {
              totalItemsOnPage: number
              validItems: number
              filteredOut: number
            }
          }
        | undefined
    }>
    maxAutoAdvancePages?: number
  }): Promise<{ rows: TRow[]; totalRows: number }> {
    const effectiveMaxAutoAdvancePages =
      maxAutoAdvancePages ?? this.listParamsAutoAdvanceMaxPages

    const initialPage = await fetchPage(startRow)

    let collectedRows = [...initialPage.rows]
    let metadataSource = initialPage.paginationMetadata
    let hasMore = metadataSource?.hasMore ?? false
    let nextStartRow =
      startRow +
      this.resolveRawItemsFetchedOnPage(
        initialPage.paginationMetadata,
        pageSize
      )

    if (hasMore && collectedRows.length < pageSize) {
      let attempts = 0

      while (
        hasMore &&
        collectedRows.length < pageSize &&
        attempts < effectiveMaxAutoAdvancePages
      ) {
        const nextPage = await fetchPage(nextStartRow)

        if (nextPage.rows.length > 0) {
          metadataSource = nextPage.paginationMetadata
        }

        collectedRows.push(...nextPage.rows)
        hasMore = nextPage.paginationMetadata?.hasMore ?? false
        nextStartRow += this.resolveRawItemsFetchedOnPage(
          nextPage.paginationMetadata,
          pageSize
        )
        attempts += 1
      }

      if (collectedRows.length > pageSize) {
        collectedRows = collectedRows.slice(0, pageSize)
      }
    }

    // If all remaining raw pages have been exhausted and this block is still
    // partial, clamp the total to the actual resolved row boundary.
    if (!hasMore && collectedRows.length < pageSize) {
      return {
        rows: collectedRows,
        totalRows: startRow + collectedRows.length
      }
    }

    return {
      rows: collectedRows,
      totalRows: BaseDataGridStore.calculateTotalRows(
        metadataSource,
        collectedRows.length
      )
    }
  }

  /**
   * Resolves a stable row count for AG Grid's server-side row model.
   *
   * Row count must never shrink below rows that have already been requested,
   * otherwise AG Grid can discard previously loaded blocks.
   *
   * - First page empty => true empty state (rowCount = 0)
   * - Later empty page => preserve already traversed row space
   */
  protected static resolveRowCountForServerSideBlock({
    startRow,
    rowsLength,
    estimatedTotalRows,
    contiguousLoadedRows
  }: {
    startRow: number
    rowsLength: number
    estimatedTotalRows: number
    contiguousLoadedRows: number
  }): number {
    if (startRow === 0 && rowsLength === 0) {
      return 0
    }

    // If AG Grid requests a block beyond our contiguous valid rows and receives
    // an empty response, clamp to known contiguous data to avoid perpetual
    // "Loading..." placeholders for rows that were filtered out server-side.
    if (
      rowsLength === 0 &&
      startRow > contiguousLoadedRows &&
      contiguousLoadedRows > 0
    ) {
      return contiguousLoadedRows
    }

    const minimumKnownRows = startRow + rowsLength
    return Math.max(estimatedTotalRows, minimumKnownRows, contiguousLoadedRows)
  }

  /**
   * Determines whether a first-page result is sparse enough to justify probing
   * the next page before committing the final row count.
   */
  protected static isSparseFirstPageCompactionCandidate({
    isFirstPage,
    pageSize,
    rowsLength,
    totalRows
  }: {
    isFirstPage: boolean
    pageSize: number
    rowsLength: number
    totalRows: number
  }): boolean {
    return (
      isFirstPage &&
      pageSize > 0 &&
      rowsLength > 0 &&
      rowsLength < pageSize &&
      totalRows > rowsLength
    )
  }

  /**
   * Determines whether sparse first-page results should be compacted to avoid
   * persistent loading placeholders for filtered-out rows.
   */
  protected static shouldCompactSparseFirstPage({
    isFirstPage,
    pageSize,
    rowsLength,
    totalRows,
    probeRowsLength
  }: {
    isFirstPage: boolean
    pageSize: number
    rowsLength: number
    totalRows: number
    probeRowsLength: number
  }): boolean {
    return (
      BaseDataGridStore.isSparseFirstPageCompactionCandidate({
        isFirstPage,
        pageSize,
        rowsLength,
        totalRows
      }) && probeRowsLength === 0
    )
  }

  /**
   * Tracks the highest contiguous row index that has resolved with data.
   *
   * This lets the datasource distinguish between truly unknown rows and sparse
   * gaps caused by post-fetch filtering.
   */
  private _updateContiguousLoadedRowCount(
    startRow: number,
    rowsLength: number
  ): number {
    if (startRow === 0) {
      this._contiguousLoadedRowCount = rowsLength
      return this._contiguousLoadedRowCount
    }

    if (startRow <= this._contiguousLoadedRowCount) {
      const contiguousThroughCurrentBlock = startRow + rowsLength
      this._contiguousLoadedRowCount = Math.max(
        this._contiguousLoadedRowCount,
        contiguousThroughCurrentBlock
      )
    }

    return this._contiguousLoadedRowCount
  }

  /**
   * Initializes the grid and performs the first fetch for server-side row model
   * Should be called once when the component mounts
   * Returns the ongoing initialization promise if already initializing, so multiple
   * concurrent calls will await the same initialization
   */
  async init(): Promise<void> {
    // Return completed initialization
    if (this.$isInitialized) {
      return
    }

    // Return ongoing initialization promise if already initializing
    if (this._initPromise) {
      return this._initPromise
    }

    // Start new initialization
    this._initPromise = this._performInit()

    try {
      await this._initPromise
    } finally {
      this._initPromise = null
    }
  }

  /**
   * Performs the actual initialization logic
   * Separated from init() to properly handle the promise storage and cleanup
   */
  private async _performInit(): Promise<void> {
    this._setIsInitializing(true)

    try {
      // Load state before any other initialization (filters, datasource, etc.)
      await this._loadStateAsync()
      // Clear filter loader after preferences are loaded
      this.filterLoader.setIsLoading(false)

      // For client-side grids, we're done after loading preferences.
      // NOTE: gridLoader is intentionally NOT cleared here for client-side grids.
      // It will be cleared by setRowData() when the first data is pushed in from
      // the component, matching the same pattern used by server-side grids where
      // gridLoader is cleared by the first datasource fetch.
      // This ensures the skeleton overlay stays visible until actual data arrives.
      if (this.rowModelType !== 'serverSide') {
        return
      }

      // Create the datasource
      this._createDatasource()

      // IMPORTANT: Grid loader remains in loading state (set in constructor)
      // It will be cleared by the datasource's first successful fetch
      // This ensures the skeleton overlay shows until data loads
    } finally {
      this._setIsInitializing(false)
      this._setIsInitialized(true)

      // Handle race condition: if applyUrlState() was called before init() completed
      // (e.g. slow preferences API on staging), the $isInitialMountComplete flag was
      // skipped inside applyUrlState because $isInitialized was still false at that time.
      // Now that init is done we retroactively set it so saves are not permanently blocked.
      if (this._hasAppliedUrlState && !this.$isInitialMountComplete) {
        Promise.resolve().then(() => {
          if (!this.$isInitialMountComplete) {
            this.setIsInitialMountComplete(true)
          }
        })
      }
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

    this._setDatasource({
      getRows: async params => {
        const { startRow, endRow, sortModel } = params.request
        const isFirstPage = startRow === 0
        const pageSize = (endRow ?? 50) - (startRow ?? 0)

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

        // Check cache first if enabled
        const cached =
          enableCache && this._pageCache.has(cacheKey)
            ? this._pageCache.get(cacheKey)
            : null
        if (cached) {
          const cachedStartRow = startRow ?? 0
          const contiguousLoadedRows = this._updateContiguousLoadedRowCount(
            cachedStartRow,
            cached.rows.length
          )
          const cachedRowCount =
            BaseDataGridStore.resolveRowCountForServerSideBlock({
              startRow: cachedStartRow,
              rowsLength: cached.rows.length,
              estimatedTotalRows: cached.totalRows,
              contiguousLoadedRows
            })

          params.success({
            rowData: cached.rows,
            rowCount: cachedRowCount
          })
          return
        }

        //this.gridLoader.setLoading(true)
        this._setFetchError(null)
        const isFirstLoad = this.$fetchCount === 0
        const isReload = isFirstPage && this.$fetchCount > 0

        // Set reloading state when it's a reload (not initial load, not pagination)
        if (isReload) {
          this._setIsReloadingFromFilterChange(true)
        }

        try {
          const result = await this.fetchRows(startRow ?? 0, pageSize)
          this._setFetchCount(this.$fetchCount + 1)

          let effectiveResult = result

          // First-page compaction for filter strategy endpoints where
          // post-fetch validation can create sparse pages with endless loading placeholders.
          if (
            BaseDataGridStore.isSparseFirstPageCompactionCandidate({
              isFirstPage,
              pageSize,
              rowsLength: result.rows.length,
              totalRows: result.totalRows
            })
          ) {
            const probeStartRow = pageSize
            const probeEndRow = probeStartRow + pageSize
            const probeRequest = {
              ...params.request,
              startRow: probeStartRow,
              endRow: probeEndRow
            }
            const probeCacheKey = JSON.stringify(probeRequest)

            let probeResult =
              enableCache && this._pageCache.has(probeCacheKey)
                ? this._pageCache.get(probeCacheKey)
                : null

            if (!probeResult) {
              probeResult = await this.fetchRows(probeStartRow, pageSize)
              if (enableCache) {
                this._pageCache.set(probeCacheKey, probeResult)
              }
            }

            if (
              BaseDataGridStore.shouldCompactSparseFirstPage({
                isFirstPage,
                pageSize,
                rowsLength: result.rows.length,
                totalRows: result.totalRows,
                probeRowsLength: probeResult.rows.length
              })
            ) {
              effectiveResult = {
                ...result,
                totalRows: result.rows.length
              }
            }
          }

          // Cache the result if enabled
          if (enableCache) {
            this._pageCache.set(cacheKey, effectiveResult)
          }

          const requestedStartRow = startRow ?? 0
          const contiguousLoadedRows = this._updateContiguousLoadedRowCount(
            requestedStartRow,
            effectiveResult.rows.length
          )
          const rowCount = BaseDataGridStore.resolveRowCountForServerSideBlock({
            startRow: requestedStartRow,
            rowsLength: effectiveResult.rows.length,
            estimatedTotalRows: effectiveResult.totalRows,
            contiguousLoadedRows
          })

          params.success({
            rowData: effectiveResult.rows,
            rowCount
          })

          // Clear grid loader if loading
          if (this.gridLoader.isLoading) {
            this.gridLoader.setIsLoading(false)
          }

          // Clear reloading state after successful fetch
          if (this.$isReloadingFromFilterChange) {
            this._setIsReloadingFromFilterChange(false)
          }
        } catch (error) {
          this.logger.error('Error fetching rows:', error)
          console.log('[DataGrid Store] Fetch error details:', {
            isFirstLoad,
            fetchCount: this.$fetchCount,
            isUsingNonDefaultState: this.$isUsingNonDefaultState,
            error
          })

          // First load errors are critical and should crash the page
          // Ensure reloading state is cleared even on error
          if (this.$isReloadingFromFilterChange) {
            this._setIsReloadingFromFilterChange(false)
          }
          if (isFirstLoad) {
            this._setError(error as Error)
            this.gridLoader.setError(error as Error)
          } else {
            // Subsequent fetch errors are non-critical, show toast instead
            this._setFetchError(error as Error)
          }
          params.fail()
        } finally {
          // Ensure loading state is cleared (redundant safety net)
          this.gridLoader.setIsLoading(false)
        }
      }
    })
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

  @computed
  get hasAppliedColumnState(): boolean {
    return this.$hasAppliedColumnState
  }

  /**
   * Whether column state was loaded from actual persisted user preferences
   * (as opposed to just being extracted from the initial column definitions on first load).
   * False when the grid has never been customized or after a table reset.
   */
  @computed
  get hasPersistedColumnState(): boolean {
    return this.$hasPersistedColumnState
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
   * Whether this grid should be treated as having received data at least once.
   *
   * For client-side row models, this reflects whether client-side rowData has been
   * explicitly provided at least once.
   *
   * For server-side row models, this always returns true because data is provided
   * via the server-side datasource rather than via client-side rowData.
   *
   * Used by UI components to avoid treating pre-initialization empty rowData as
   * a true empty dataset during first-load transitions.
   */
  @computed
  get hasReceivedClientData(): boolean {
    if (this.rowModelType === 'serverSide') {
      return true
    }

    return this.$clientDataHasBeenSet
  }

  /**
   * Gets whether the initial load has completed
   */
  @computed
  get isInitialLoadComplete(): boolean {
    if (this.rowModelType === 'serverSide') {
      return this.$fetchCount > 0
    }

    // Client-side grids do not use datasource fetches, so fetchCount remains 0.
    // Consider initial load complete once initialization has finished or rowData
    // has been set at least once.
    return this.$isInitialized || this.$rowData !== undefined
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
  get selectedFilters(): Partial<Record<TFilterKey, string[]>> {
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
   * Includes all standard column configuration and automatically merges custom config
   */
  @computed
  get defaultColDef(): Partial<ColDef<TEntity>> {
    return {
      sortable: this.rowModelType === 'clientSide',
      filter: false,
      resizable: true,
      minWidth: 100,
      wrapText: false,
      autoHeight: false,
      ...cellTextMode('ellipsis'),
      toolPanelClass: params =>
        params.column?.isPinned() ? 'pinned-column-toolpanel' : '',
      // Default cell renderer that handles empty values (null, undefined, empty strings)
      // Columns with custom cellRenderer will override this default behavior
      cellRenderer: (params: ICellRendererParams<TEntity>) =>
        displayCellValue(params.value),
      ...this._options.defaultColDef,
      mainMenuItems:
        this._options.defaultColDef?.mainMenuItems ?? this.getMainMenuItems
    }
  }

  /**
   * Gets whether to show filters
   */
  @computed
  get showFilters(): boolean {
    return this._options.showFilters ?? true
  }

  /**
   * Gets whether to show the search input
   */
  @computed
  get showSearch(): boolean {
    return this._options.showSearch ?? true
  }

  /**
   * Gets the no rows overlay component
   */
  @computed
  get noRowsOverlayComponent(): React.ComponentType | undefined {
    return this._options.noRowsOverlayComponent
  }

  /**
   * Gets the custom empty state message
   */
  @computed
  get customEmptyMessage(): EmptyStateMessage | undefined {
    return this._options.customEmptyMessage
  }

  /**
   * Gets the saved column state preferences
   */
  @computed
  get columnState():
    | Partial<Record<TColumnId, ColumnStatePreference>>
    | undefined {
    return this.$columnState
  }

  /**
   * Gets the saved column order
   */
  @computed
  get columnOrder(): TColumnId[] | undefined {
    return this.$columnOrder
  }

  /**
   * Gets whether the columns panel is open
   */
  @computed
  get isColumnsPanelOpen(): boolean {
    return this.$isColumnsPanelOpen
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
    return this.rowModelType === 'clientSide' ? this.$rowData : undefined
  }

  /**
   * Gets the quick filter text for client-side filtering
   * This enables AG Grid's built-in text search across all columns
   * Only used with clientSide row model
   */
  @computed
  get quickFilterText(): string | undefined {
    return this.rowModelType === 'clientSide' ? this.$searchInput : undefined
  }

  /**
   * Checks if the grid is currently using non-default state
   * This includes filters, sorting, or other state loaded from storage/URL
   * Used to determine if graceful error recovery should reset to defaults
   */
  @computed
  get isUsingNonDefaultState(): boolean {
    return this.$isUsingNonDefaultState
  }

  /**
   * Checks if we should show persistent error state
   * This happens when there's a critical error OR a fetch error on initial load,
   * and we're not currently loading
   */
  @computed
  get shouldShowPersistentError(): boolean {
    const hasError = this.$error !== null
    // Only treat fetch errors as "persistent" if they occur on the initial load (fetchCount === 0)
    // This is intentional: if the grid has already loaded successfully once (fetchCount > 0),
    // subsequent fetch errors (e.g., from sorting/filtering) are transient and shouldn't
    // block the entire grid with a persistent error state. Those errors might be temporary
    // network issues or bad sort/filter combinations, not systemic problems requiring
    // graceful recovery (like bad stored preferences causing initial load failures).
    const hasInitialFetchError =
      this.$fetchError !== null && this.$fetchCount === 0
    const isCurrentlyLoading = this.gridLoader.isLoading

    const result = (hasError || hasInitialFetchError) && !isCurrentlyLoading

    return result
  }

  /**
   * Gets the total row count
   */
  @computed
  get totalRowCount(): number {
    return this.$totalRowCount
  }

  /**
   * Gets whether the grid is reloading from a filter/search change
   */
  @computed
  get isReloadingFromFilterChange(): boolean {
    return this.$isReloadingFromFilterChange
  }

  /**
   * Checks if any filters are currently active (selected)
   */
  @computed
  get hasActiveFilters(): boolean {
    return Object.values(this.$selectedFilters).some(
      values => Array.isArray(values) && values.length > 0
    )
  }

  /**
   * Checks if search input is active
   */
  @computed
  get hasActiveSearch(): boolean {
    return this.$searchInput.trim().length > 0
  }

  /**
   * Checks if sorting is active (non-default sort applied)
   */
  @computed
  get hasActiveSorting(): boolean {
    return this.$sortModel !== undefined
  }

  /**
   * Checks if any filtering or searching is active
   * Note: Sorting is explicitly excluded per AI-11121 requirements
   */
  @computed
  get hasAnyActiveModifiers(): boolean {
    return this.hasActiveFilters || this.hasActiveSearch
  }

  /**
   * Gets the filter cache key
   * This key is incremented whenever filter caches need to be invalidated
   * Used by BasicPicker components to know when to clear their cached filter options
   */
  @computed
  get filterCacheKey(): number {
    return this.$filterCacheKey
  }

  /**
   * Overridable method to format the record count label
   * Subclasses can override this to provide entity-specific labels
   *
   * @param count - The number of records/results
   * @param isFiltered - Whether any filters/search are applied (excluding sort)
   * @returns Translated label string
   */
  protected formatRecordCountLabel(count: number, isFiltered: boolean): string {
    if (isFiltered) {
      // When filtered or searched, always use "results"
      return this.tPlural('components.dataGrid.recordCount.results', { count })
    }

    // When not filtered, use "total {entity}"
    return this.tPlural('components.dataGrid.recordCount.totalRecords', {
      count
    })
  }

  /**
   * Formats the total row count label using translations
   * Uses the overridable formatRecordCountLabel method
   */
  @computed
  get formatTotalRecordsLabel(): string {
    const count = this.$totalRowCount
    const isFiltered = this.hasAnyActiveModifiers
    return this.formatRecordCountLabel(count, isFiltered)
  }

  /**
   * Gets the main menu items function for customizing column menus
   * Customizes the columnChooser action to open the sidebar
   */
  @computed
  get getMainMenuItems(): (
    params: GetMainMenuItemsParams
  ) => (MenuItemDef<TEntity> | DefaultMenuItem)[] {
    return (params: GetMainMenuItemsParams) => {
      // Organize menu items into two groups:
      // 1. Column-specific actions (sorting, pinning)
      // 2. Global actions (autosize, choose columns, reset)

      const columnSpecificItems: (MenuItemDef<TEntity> | DefaultMenuItem)[] = []
      const globalActions: (MenuItemDef<TEntity> | DefaultMenuItem)[] = []

      // Process default items and categorize them
      for (const item of params.defaultItems) {
        if (item === 'separator') {
          continue // Skip default separators, we'll add our own
        }

        // Column-specific actions (sorting, pinning, autosize this column)
        if (
          item === 'sortAscending' ||
          item === 'sortDescending' ||
          item === 'pinSubMenu' ||
          item === 'autoSizeThis'
        ) {
          columnSpecificItems.push(item)
        }
        // Global actions
        else if (item === 'autoSizeAll' || item === 'resetColumns') {
          globalActions.push(item)
        }
        // Special handling for columnChooser
        else if (item === 'columnChooser') {
          const menuDef: MenuItemDef<TEntity> = {
            name: this.t('components.dataGrid.mainMenu.columnChooser'),
            action: () => {
              params.api.openToolPanel('columns')
            }
          }
          globalActions.push(menuDef)
        }
        // Any other items go to global actions
        else {
          globalActions.push(item)
        }
      }

      // Build the final menu structure
      const menuItems: (MenuItemDef<TEntity> | DefaultMenuItem)[] = []

      // Add column-specific items
      menuItems.push(...columnSpecificItems)

      // Only add separator if there are column-specific items
      if (columnSpecificItems.length > 0) {
        menuItems.push('separator')
      }

      // Add global actions
      menuItems.push(...globalActions)

      // Add reset table menu item
      menuItems.push({
        name: this.t('components.dataGrid.mainMenu.resetTable'),
        action: async () => {
          const confirmed = await this.ui.showConfirm(
            this.t('components.dataGrid.resetTableConfirmation.description'),
            {
              title: this.t('components.dataGrid.resetTableConfirmation.title'),
              confirmLabel: this.t(
                'components.dataGrid.resetTableConfirmation.confirmLabel'
              )
            }
          )

          if (!confirmed) {
            this.logger.debug('Reset table cancelled by user')
            return
          }

          // User confirmed - proceed with reset
          this.filterLoader.setIsLoading(true)
          this.gridLoader.setIsLoading(true)
          await this.clearPersistedState()
        }
      })

      return menuItems
    }
  }

  /**
   * Clears all persisted state for this grid (user preferences)
   * Resets filters, sort, column state, and search to defaults
   * Used for debugging purposes
   */
  async clearPersistedState(): Promise<void> {
    try {
      await this.userPreferenceStore.deleteDataGridState()

      // Clear URL params and reload the page to start fresh
      // Use history.replaceState to update the URL without params, then hard reload
      window.history.replaceState({}, '', window.location.pathname)
      window.location.reload()
    } catch (error) {
      this.logger.error('Failed to clear grid state:', error)
      throw error
    }
  }

  /**
   * Actions
   */

  /**
   * Sets the visibility of a specific filter
   */
  @action
  setFilterVisibility(filterKey: TFilterKey, isVisible: boolean): void {
    this._setVisibleFilters({
      ...this.$visibleFilters,
      [filterKey]: isVisible
    })

    // Clear filter value when hiding
    if (!isVisible && this.$selectedFilters[filterKey]) {
      this._setSelectedFilters({
        ...this.$selectedFilters,
        [filterKey]: []
      })
    }

    this._saveState()
  }

  /**
   * Sets the selected values for a specific filter
   */
  @action
  setSelectedFilterValues(filterKey: TFilterKey, values: string[]): void {
    // Update the UI immediately for responsive feedback
    this._setSelectedFilters({
      ...this.$selectedFilters,
      [filterKey]: values
    })

    // Clear any existing debounce timer
    if (this._filterDebounceTimer) {
      clearTimeout(this._filterDebounceTimer)
    }

    // Debounce the server-side operations
    this._filterDebounceTimer = setTimeout(() => {
      this._saveState()
      this.clearPageCache() // Clear cache when filters change
      this._triggerRefresh() // Trigger grid refresh
    }, this._filterDebounceMs)
  }

  /**
   * Clears all filter values
   */
  @action
  clearAllFilters(): void {
    this._setSelectedFilters({})
    this._saveState()
    this.clearPageCache() // Clear cache when filters are cleared
    this._triggerRefresh() // Trigger grid refresh
  }

  /**
   * Sets the search input value with debouncing
   * Updates UI immediately but debounces the server-side refresh
   * For client-side row model, AG Grid's quickFilter handles filtering instantly
   */
  @action
  setSearchInput(value: string): void {
    // Update the UI immediately for responsive typing feedback
    this._setSearchInput(value)

    // Only debounce server-side operations
    // Client-side tables use AG Grid's quickFilter which reacts instantly
    if (this.rowModelType === 'serverSide') {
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
  }

  /**
   * Clears the fetch error
   */
  @action
  clearFetchError(): void {
    this.$fetchError = null
  }

  /**
   * Resets all filters, sort, and search to defaults and triggers a refresh
   * Used for graceful error recovery when initial load fails with stored preferences
   */
  @action
  async resetToDefaultsAndRetry(): Promise<void> {
    console.log(
      '[DataGrid Store] resetToDefaultsAndRetry called - resetting to defaults and retrying fetch'
    )

    // Clear all state to defaults
    this._setSelectedFilters({})
    this._setSearchInput('')
    this._clearSortModel()
    this._setFetchError(null)
    this._setError(null)
    this._setIsUsingNonDefaultState(false)

    // Reset fetch count to treat this as a fresh start
    this._setFetchCount(0)

    // Clear cache and refresh the grid
    this.clearPageCache()

    // Set loading state
    this.gridLoader.setIsLoading(true)

    // Trigger refresh which will cause fetchRows to be called again
    this._triggerRefresh()

    console.log('[DataGrid Store] Reset complete, refresh triggered')
  }

  /**
   * Sets the column state
   * This is an action to ensure MobX observability works correctly
   */
  @action
  private _setColumnState(
    columnState: Partial<Record<TColumnId, ColumnStatePreference>> | undefined
  ): void {
    this.$columnState = columnState
  }

  /**
   * Sets the column order
   * This is an action to ensure MobX observability works correctly
   */
  @action
  private _setColumnOrder(columnOrder: TColumnId[] | undefined): void {
    this.$columnOrder = columnOrder
  }

  /**
   * Clears the page cache
   * Useful when data needs to be refreshed (e.g., after filters change)
   */
  clearPageCache(): void {
    this._pageCache.clear()
    this._contiguousLoadedRowCount = 0
  }

  /**
   * Clears the search input
   * Useful when navigating back to a page to ensure a fresh search state
   */
  @action
  clearSearchInput(): void {
    this._setSearchInput('')
  }

  /**
   * Clears filter option caches in BasicPicker components
   * Increments the filterCacheKey which causes all BasicPicker components to invalidate their caches
   * Note: This is typically called automatically by refreshGrid() and usually doesn't need to be called directly
   */
  @action
  clearFilterCache(): void {
    this.$filterCacheKey++
  }

  /**
   * Refreshes the grid by clearing all caches and triggering refresh callbacks
   * Use this after data mutations (create, update, delete) to ensure the grid shows current data
   * Automatically clears both page data cache and filter option caches
   */
  refreshGrid(): void {
    this.clearPageCache()
    this.clearFilterCache()
    this._triggerRefresh()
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
   * Updates column state in the store and triggers debounced save
   * This is called by event handlers after extracting column state from the grid
   *
   * @param columnStatePrefs - Column state preferences extracted from grid
   * @param columnOrder - Column order extracted from grid
   */
  @action
  updateColumnState(
    columnStatePrefs: Partial<Record<TColumnId, ColumnStatePreference>>,
    columnOrder: TColumnId[]
  ): void {
    this._setColumnState(columnStatePrefs)
    this._setColumnOrder(columnOrder)
  }

  /**
   * Triggers a debounced save of the current state
   * This is the public API for external callers to trigger state persistence
   */
  saveState(): void {
    this._saveState()
  }

  /**
   * Updates the columns panel open/closed state and triggers debounced save
   * This is called when the tool panel is opened or closed
   *
   * @param isOpen - Whether the columns panel is open
   */
  @action
  updateColumnsPanelState(isOpen: boolean): void {
    this._setIsColumnsPanelOpen(isOpen)
    this._saveState()
  }

  /**
   * Updates the sort model in the store
   * This is called by event handlers (for client-side grids) or datasource (for server-side grids)
   * to persist sort state changes
   *
   * @param sortModel - The new sort model from AG Grid, or undefined to clear
   */
  @action
  updateSortModel(
    sortModel:
      | { colId: TSortableColumnId; sort: 'asc' | 'desc' }
      | undefined
      | null
  ): void {
    // Don't save during initialization or initial column state application
    if (this.$isInitializing || this.$isApplyingInitialColumnState) {
      return
    }

    if (sortModel?.colId && sortModel.sort) {
      this._updateSortModel(sortModel.colId, sortModel.sort)
    } else {
      this._clearSortModel()
    }
  }

  /**
   * Saves the complete grid state with debouncing
   * This is called by event handlers to persist state changes (filters, sort, columns, etc.)
   * Debouncing prevents excessive API calls during rapid state changes
   */
  private _saveState(saveToStorage: boolean = true): void {
    // Don't save during initial column state application (AG Grid is applying state)
    if (this.$isApplyingInitialColumnState) {
      return
    }

    // During initialization, allow URL updates but skip storage saves and don't debounce
    // This ensures the URL is updated immediately on page load
    if (this.$isInitializing) {
      if (!saveToStorage) {
        // Queue URL update immediately during initialization
        const state = this._getCurrentState()
        this._queueUrlUpdate(state)
      }
      return
    }

    // Clear any pending save to debounce rapid changes
    if (this._saveStateDebounceTimer) {
      clearTimeout(this._saveStateDebounceTimer)
    }

    // Queue URL update immediately (with its own short debounce)
    // This happens independently from storage save
    const state = this._getCurrentState()
    this._queueUrlUpdate(state)

    // Debounce the expensive API call to save to backend
    this._saveStateDebounceTimer = setTimeout(() => {
      // Fire and forget - don't await to avoid blocking UI
      this._performSaveState(saveToStorage).catch(error => {
        this.logger.error('Error saving state:', error)
      })
    }, this._saveStateDebounceMs)
  }

  /**
   * Applies saved column state to AG Grid
   * This should be called after the grid is ready
   *
   * @param gridApi - The AG Grid API instance
   * @param columnDefs - The column definitions to check for lock flags
   */
  applyColumnState(
    gridApi: GridApi<TEntity> | null | undefined,
    columnDefs: ColDef<TEntity>[]
  ): void {
    if (!gridApi) return
    if (gridApi.isDestroyed()) return

    // Set flag to prevent saving during initial column state application
    this._setIsApplyingInitialColumnState(true)

    try {
      const state = this._getCurrentState()

      // If we have saved column state, apply it
      if (state.columnState && Object.keys(state.columnState).length > 0) {
        this.$hasPersistedColumnState = true
        try {
          const agColumnState = this._convertToAgColumnState(
            state.columnState,
            state.columnOrder,
            columnDefs
          )

          if (agColumnState.length > 0) {
            gridApi.applyColumnState({
              state: agColumnState,
              applyOrder: true,
              // CRITICAL: Use defaultState to reset properties NOT in our saved state
              // This prevents columnDef defaults (width, pinned) from interfering
              defaultState: { pinned: null }
            })
          }
        } catch (error) {
          this.logger.error('Error applying column state:', error)
        }
      } else {
        // No saved state - extract initial state from columnDefs and save it
        // This captures the developer's intended defaults as the starting point
        const currentState = gridApi.getColumnState()
        if (!Array.isArray(currentState)) return
        const initialPrefs = this._extractColumnStatePreferences(
          currentState,
          columnDefs
        )
        const initialOrder = this._extractColumnOrder(currentState, columnDefs)

        // Only extract initial sort model on first call (not on re-renders)
        // This prevents overriding user-selected sorts with columnDef defaults
        // NOTE: Only extract from columnDefs if we don't already have a persisted/URL sort
        if (!this.$hasAppliedColumnState && !this.$sortModel) {
          const sortedColumn = currentState.find(
            col => col.sort !== null && col.sort !== undefined
          )
          if (sortedColumn?.colId && sortedColumn.sort) {
            this._setSortModel({
              colId: sortedColumn.colId as TSortableColumnId,
              sort: sortedColumn.sort
            })

            // If URL persistence is configured and callback is set, update URL with the initial sort
            // Don't save to storage yet (initialization not complete)
            if (this._options.urlFilterPersistence && this._updateUrlCallback) {
              this._saveState(false)
            }
          }
        }

        // Save column state and order as the baseline (only on first call)
        // This happens regardless of whether we have a sort model from persistence
        if (!this.$hasAppliedColumnState) {
          this._setColumnState(initialPrefs)
          this._setColumnOrder(initialOrder)
          this._setHasAppliedColumnState(true)

          // If URL persistence is configured and callback is set, update URL with initial state
          // This ensures the URL reflects the default state even when there are no saved preferences
          if (this._options.urlFilterPersistence && this._updateUrlCallback) {
            this._saveState(false)
          }
        }
      }

      if (this.sortModel) {
        // Apply persisted sort state if available
        // IMPORTANT: Explicitly clear all sorts and then set only the desired one
        // Using defaultState alone is not sufficient - we must include all columns
        // to prevent multi-sort situations
        const allColumns = gridApi.getColumnState()
        gridApi.applyColumnState({
          state: allColumns.map(col => ({
            colId: col.colId,
            sort:
              col.colId === this.sortModel?.colId ? this.sortModel.sort : null
          })),
          defaultState: { sort: null }
        })

        // Update URL to reflect the persisted sort (for TanStack Router navigation)
        // Only do this if we don't have URL state already (hasAnyUrlState would be false)
        if (this._updateUrlCallback && this.$isInitialized) {
          this._saveState(false)
        }
      }
    } finally {
      // Clear flag after a short delay to allow any triggered events to complete
      // AG Grid may fire events asynchronously after applyColumnState returns
      setTimeout(() => {
        this._setIsApplyingInitialColumnState(false)

        // After clearing the flag, trigger URL update if configured
        // This ensures the URL reflects the initial state that was blocked earlier
        if (this._options.urlFilterPersistence && this._updateUrlCallback) {
          this._saveState(false)
        }
      }, 100)
    }
  }

  /**
   * Extracts column state preferences from AG Grid column state
   * Only includes preferences for columns that are not locked
   *
   * @param columnState - AG Grid column state array
   * @param columnDefs - Column definitions with lock flags
   * @returns Column state preferences keyed by column ID
   */
  private _extractColumnStatePreferences(
    columnState: ColumnState[],
    columnDefs: ColDef<TEntity>[]
  ): Partial<Record<TColumnId, ColumnStatePreference>> {
    const preferences: Partial<Record<TColumnId, ColumnStatePreference>> = {}

    if (!Array.isArray(columnState)) return preferences

    // Create a map of column definitions by colId for quick lookup
    const colDefMap = new Map<TColumnId, ColDef<TEntity>>()
    for (const colDef of columnDefs) {
      const colId = (colDef.colId || colDef.field) as TColumnId | undefined
      if (colId) {
        colDefMap.set(colId, colDef)
      }
    }

    for (const col of columnState) {
      if (!col.colId) continue

      const colId = col.colId as TColumnId
      const colDef = colDefMap.get(colId)
      const pref: ColumnStatePreference = {}

      // Save visible state only if not locked
      if (colDef?.lockVisible !== true && col.hide !== undefined) {
        pref.visible = !col.hide
      }

      // Save pinned state only if not locked
      if (colDef?.lockPinned !== true && col.pinned !== undefined) {
        // AG Grid can return true for legacy reasons, normalize to 'left'
        if (col.pinned === true) {
          pref.pinned = 'left'
        } else {
          pref.pinned = col.pinned || null
        }
      }

      // Always save width if present (resizing is typically always allowed unless resizable: false)
      if (col.width !== undefined) {
        pref.width = col.width
      }

      // Only add to preferences if we have at least one property to save
      let hasPreferences = false
      for (const _key in pref) {
        hasPreferences = true
        break
      }
      if (hasPreferences) {
        preferences[colId] = pref
      }
    }

    return preferences
  }

  /**
   * Extracts column order from AG Grid column state
   * Only includes columns that are not locked in position
   *
   * @param columnState - AG Grid column state array
   * @param columnDefs - Column definitions with lock flags
   * @returns Array of column IDs in their current order
   */
  private _extractColumnOrder(
    columnState: ColumnState[],
    columnDefs: ColDef<TEntity>[]
  ): TColumnId[] {
    // Create a map of column definitions by colId for quick lookup
    const colDefMap = new Map<TColumnId, ColDef<TEntity>>()
    for (const colDef of columnDefs) {
      const colId = (colDef.colId || colDef.field) as TColumnId | undefined
      if (colId) {
        colDefMap.set(colId, colDef)
      }
    }

    // Extract column IDs in order, excluding locked position columns
    const columnOrder: TColumnId[] = []
    for (const col of columnState) {
      if (!col.colId) continue

      const colId = col.colId as TColumnId
      const colDef = colDefMap.get(colId)

      // Only include columns that are not locked in position
      if (colDef?.lockPosition !== true) {
        columnOrder.push(colId)
      }
    }

    return columnOrder
  }

  /**
   * Converts saved column state preferences to AG Grid ColumnState format
   * Uses columnOrder array to determine column ordering
   *
   * @param columnStatePrefs - Saved column state preferences
   * @param columnOrder - Array of column IDs in their saved order
   * @param columnDefs - Column definitions with lock flags
   * @returns AG Grid ColumnState array
   */
  private _convertToAgColumnState(
    columnStatePrefs: Partial<Record<TColumnId, ColumnStatePreference>>,
    columnOrder: TColumnId[] | undefined,
    columnDefs: ColDef<TEntity>[]
  ): ColumnState[] {
    const agColumnState: ColumnState[] = []

    // Create a map of column definitions by colId
    const colDefMap = new Map<TColumnId, ColDef<TEntity>>()
    for (const colDef of columnDefs) {
      const colId = (colDef.colId || colDef.field) as TColumnId | undefined
      if (colId) {
        colDefMap.set(colId, colDef)
      }
    }

    // Collect all columns from columnDefs to ensure proper ordering
    // We need ALL columns when applyOrder: true, not just those with saved preferences
    const allColIds = new Set<TColumnId>()

    // Add all columns from columnDefs first
    for (const [colId] of colDefMap) {
      allColIds.add(colId)
    }

    // Also add any columns from saved preferences that might not be in current columnDefs
    // (this handles columns that were removed from the grid but still in user preferences)
    for (const colId in columnStatePrefs) {
      allColIds.add(colId as TColumnId)
    }

    // Convert to array for sorting
    const colIds = Array.from(allColIds)

    // Sort columns using columnOrder array
    // Locked position columns will use their definition order
    colIds.sort((a, b) => {
      const colDefA = colDefMap.get(a)
      const colDefB = colDefMap.get(b)

      // If both columns have lockPosition, maintain their relative definition order
      if (colDefA?.lockPosition && colDefB?.lockPosition) {
        const indexA = columnDefs.findIndex(cd => (cd.colId || cd.field) === a)
        const indexB = columnDefs.findIndex(cd => (cd.colId || cd.field) === b)
        return indexA - indexB
      }

      // If only A has lockPosition, it should come first
      if (colDefA?.lockPosition) {
        return -1
      }

      // If only B has lockPosition, it should come first
      if (colDefB?.lockPosition) {
        return 1
      }

      // Otherwise, sort by saved column order
      if (columnOrder && columnOrder.length > 0) {
        const indexA = columnOrder.indexOf(a)
        const indexB = columnOrder.indexOf(b)

        // If both are in columnOrder, use their order
        if (indexA !== -1 && indexB !== -1) {
          return indexA - indexB
        }

        // If only A is in columnOrder, it comes first
        if (indexA !== -1) {
          return -1
        }

        // If only B is in columnOrder, it comes first
        if (indexB !== -1) {
          return 1
        }
      }

      // If no columnOrder or neither column is in it, maintain definition order
      const defIndexA = columnDefs.findIndex(cd => (cd.colId || cd.field) === a)
      const defIndexB = columnDefs.findIndex(cd => (cd.colId || cd.field) === b)
      return defIndexA - defIndexB
    })

    for (const colId of colIds) {
      const pref = columnStatePrefs[colId]
      const colDef = colDefMap.get(colId)

      const colState: ColumnState = {
        colId: colId
      }

      // Apply visible state
      if (colDef?.lockVisible === true) {
        // For locked visibility, use the column definition's hide value
        if (colDef.hide !== undefined && colDef.hide !== null) {
          colState.hide = colDef.hide
        }
      } else if (pref?.visible !== undefined) {
        // For unlocked visibility, use saved preference if available
        colState.hide = !pref.visible
      }

      // Apply pinned state
      if (colDef?.lockPinned === true) {
        // For locked pinned, use the column definition's pinned value
        if (colDef.pinned !== undefined) {
          // Normalize AG Grid's pinned type
          if (colDef.pinned === 'left' || colDef.pinned === 'right') {
            colState.pinned = colDef.pinned
          } else if (colDef.pinned === true) {
            colState.pinned = 'left' // AG Grid uses true to mean left
          } else {
            colState.pinned = null
          }
        }
      } else if (pref?.pinned !== undefined) {
        // For unlocked pinned, use saved preference if available
        // Handle explicit null (unpinned) to override column definition defaults
        colState.pinned = pref.pinned === null ? null : pref.pinned
      }

      // Apply width if saved
      if (pref?.width !== undefined && pref.width !== null) {
        colState.width = pref.width
      }

      agColumnState.push(colState)
    }

    return agColumnState
  }

  /**
   * Gets the current filter state including column state from user preferences
   * Used internally to access the saved column state
   */
  private _getCurrentState(): DataGridState<
    TSortableColumnId,
    TFilterKey,
    TColumnId
  > {
    const cleanedSelectedFilters: Partial<Record<TFilterKey, string[]>> = {}
    for (const key in this.$selectedFilters) {
      const values = this.$selectedFilters[key]
      if (values && Array.isArray(values) && values.length > 0) {
        cleanedSelectedFilters[key] = values
      }
    }

    return {
      visibleFilters: this.$visibleFilters,
      selectedFilters: cleanedSelectedFilters,
      sortModel: this.$sortModel,
      columnState: this.$columnState,
      columnOrder: this.$columnOrder
    }
  }

  /**
   * Converts store FilterState to URL search params using the configured mapping
   * This is a generic method that works with any TUrlState type
   *
   * @param state - The current filter state from the store
   * @returns Partial URL state object with type-safe properties
   */
  protected convertStateToUrlParams(
    state: DataGridState<TSortableColumnId, TFilterKey>
  ): Partial<TUrlState> {
    if (!this._options.urlFilterPersistence) {
      throw new Error(
        'convertStateToUrlParams() called but urlFilterPersistence is not configured'
      )
    }

    const config = this._options.urlFilterPersistence
    // Use a mutable object for building the state, then return as Partial<TUrlState>
    const urlState: Record<string, unknown> = {}

    // Apply sort - only include sortOrder if sort field is present
    if (state.sortModel?.colId) {
      urlState[config.sortUrlKey] = state.sortModel.colId
      urlState[config.sortOrderUrlKey] = state.sortModel.sort
    }

    // Apply filters - map from filter keys to URL keys
    // For numeric and currencyRange filters, use single string value instead of array
    for (const filterKey in state.selectedFilters) {
      const values = state.selectedFilters[filterKey]
      const urlKey = config.filterKeyToUrlKey[filterKey]
      if (urlKey && values && Array.isArray(values) && values.length > 0) {
        // Check if this filter is a numeric, currency range, or percentage range type
        const filterConfig = this._options.filterConfigs.find(
          f => f.filterKey === filterKey
        )
        const isSingleValueFilter =
          filterConfig?.filterType === 'numeric' ||
          filterConfig?.filterType === 'currencyRange' ||
          filterConfig?.filterType === 'percentageRange'

        // Numeric, currency range, and percentage range filters store value as single string, not array
        urlState[urlKey] = isSingleValueFilter ? values[0] : values
      }
    }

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
  ): Partial<DataGridState<TSortableColumnId, TFilterKey>> {
    if (!this._options.urlFilterPersistence) {
      throw new Error(
        'convertUrlParamsToState() called but urlFilterPersistence is not configured'
      )
    }

    const config = this._options.urlFilterPersistence
    const state: Partial<DataGridState<TSortableColumnId, TFilterKey>> = {
      selectedFilters: {},
      visibleFilters: this._options.defaultFilterVisibility
    }

    // Extract sort - now type-safe with BaseUrlState
    if (urlState.sort && urlState.sortOrder) {
      state.sortModel = {
        colId: urlState.sort as TSortableColumnId,
        sort: urlState.sortOrder
      }
    }

    // Extract filters - map from URL keys to filter keys
    for (const filterKey in config.filterKeyToUrlKey) {
      const urlKey = config.filterKeyToUrlKey[filterKey]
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
    }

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
      state: DataGridState<TSortableColumnId, TFilterKey, TColumnId>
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
    let hasSelectedFilters = false
    if (convertedState.selectedFilters) {
      for (const key in convertedState.selectedFilters) {
        const vals = convertedState.selectedFilters[key]
        if (Array.isArray(vals) && vals.length > 0) {
          hasSelectedFilters = true
          break
        }
      }
    }
    const hasAnyUrlState = !!(convertedState.sortModel || hasSelectedFilters)

    // Track whether URL has meaningful data to prevent loading these from storage
    // This ensures URL state takes precedence over stored preferences
    if (hasAnyUrlState) {
      this._urlStateHasMeaningfulData = true

      // Mark that we're using non-default state if any filters or sort are applied from URL
      this._setIsUsingNonDefaultState(true)
    }

    // Only apply URL state if:
    // 1. This is the first time applyUrlState is called on this store instance, OR
    // 2. The URL actually contains state to apply
    // This prevents clearing the store when navigating back with an empty URL
    if (!this._hasAppliedUrlState || hasAnyUrlState) {
      this._hasAppliedUrlState = true

      // Apply the converted state
      if (convertedState.sortModel) {
        this._setSortModel(convertedState.sortModel)
      }

      // Only apply selectedFilters when appropriate:
      // - Grids that DO map filter keys to URL params (non-empty `filterKeyToUrlKey`) treat the
      //   URL as the source of truth for filters. We always apply `selectedFilters` so that
      //   navigating to a URL with no filter params correctly clears any active selections.
      // - Grids that do NOT map any filter keys to URL params (e.g. sort-only URL persistence
      //   with `filterKeyToUrlKey: {}`) must never have their in-session user selections cleared
      //   just because a sort value exists in the URL. Without this guard, every re-render
      //   (which re-runs this effect due to a new `routeParams` object reference) would wipe
      //   out any active filter selections whenever a sort is present in the URL.
      // Use for...in to avoid allocating an array just to test for emptiness
      let hasFilterUrlMapping = false
      for (const _ in this._options.urlFilterPersistence.filterKeyToUrlKey) {
        hasFilterUrlMapping = true
        break
      }
      if (
        (hasSelectedFilters || hasFilterUrlMapping) &&
        convertedState.selectedFilters
      ) {
        this._setSelectedFilters(convertedState.selectedFilters)

        // When user preference persistence is configured and URL has filter selections,
        // make those filters visible so users can see the shared filter state
        if (this._options.filterPreferenceName) {
          const updatedVisibleFilters = { ...this.$visibleFilters }
          for (const filterKey in convertedState.selectedFilters) {
            const values = convertedState.selectedFilters[filterKey]
            if (values && values.length > 0) {
              updatedVisibleFilters[filterKey] = true
            }
          }
          this._setVisibleFilters(updatedVisibleFilters)
        }
      }

      // IMPORTANT: When user preference persistence is configured, visibleFilters come from user preferences
      // and should NOT be overwritten by URL state. URL state is only for selectedFilters and sortModel.
      // However, filters with active selections in the URL are made visible above.
      if (
        convertedState.visibleFilters &&
        !this._options.filterPreferenceName
      ) {
        this._setVisibleFilters(convertedState.visibleFilters)
      }
    }

    // If URL has no meaningful state but store is initialized with persisted state,
    // update the URL to reflect the persisted state (for TanStack Router navigation)
    const hasPersistedState = this._hasPersistedState()

    // Only trigger URL updates if:
    // 1. URL has no state (!hasAnyUrlState)
    // 2. Store is initialized (this.$isInitialized)
    // 3. We have persisted state to apply (hasPersistedState)
    // 4. This is the first call (!this._hasAppliedUrlState) to avoid re-triggering on re-renders
    const shouldUpdateUrl =
      !hasAnyUrlState &&
      this.$isInitialized &&
      hasPersistedState &&
      !this._hasAppliedUrlState

    if (shouldUpdateUrl) {
      // Update URL with the persisted state without saving back to storage
      this._saveState(false)
    }

    // Mark initial mount as complete after applying URL state
    // Use a microtask delay to let AG Grid process the state changes and fire any resulting events
    // before we start allowing saves
    if (!this.$isInitialMountComplete && this.$isInitialized) {
      Promise.resolve().then(() => {
        this.setIsInitialMountComplete(true)
      })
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
    state: DataGridState<TSortableColumnId, TFilterKey>
  ): Partial<TUrlState> {
    const urlState = this.convertStateToUrlParams(state)

    // Remove undefined and null values to keep URL clean
    const cleanState: Record<string, unknown> = {}
    for (const key in urlState) {
      const value = urlState[key as keyof TUrlState]
      if (isDefined(value)) {
        cleanState[key] = value
      }
    }

    return cleanState as Partial<TUrlState>
  }

  /**
   * Returns the set of URL keys managed by this DataGrid store.
   * This includes sort, sortOrder, and all filter URL keys.
   * Use this to identify which URL parameters belong to the grid vs external components.
   *
   * @returns Set of URL keys that the DataGrid manages
   */
  getManagedUrlKeys(): Set<string> {
    const managedKeys = new Set<string>()

    if (!this._options.urlFilterPersistence) {
      return managedKeys
    }

    const config = this._options.urlFilterPersistence

    // Add sort-related keys
    managedKeys.add(config.sortUrlKey)
    managedKeys.add(config.sortOrderUrlKey)

    // Add all filter URL keys
    for (const filterKey in config.filterKeyToUrlKey) {
      const urlKey = config.filterKeyToUrlKey[filterKey]
      if (urlKey) {
        managedKeys.add(urlKey)
      }
    }

    return managedKeys
  }

  /**
   * Gets whether URL-based persistence is enabled
   */
  @computed
  get usesUrlPersistence(): boolean {
    return !!this._options.urlFilterPersistence
  }

  /**
   * Gets whether the initial mount phase is complete
   */
  @computed
  get isInitialMountComplete(): boolean {
    return this.$isInitialMountComplete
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
   * Sets the initialization state
   */
  @action
  private _setIsInitialized(value: boolean): void {
    this.$isInitialized = value
  }

  /**
   * Sets whether the initial mount phase is complete
   * Can be called from handlers to enable saves after initialization
   */
  @action
  setIsInitialMountComplete(value: boolean): void {
    this.$isInitialMountComplete = value
  }

  /**
   * Sets the initializing state
   */
  @action
  private _setIsInitializing(value: boolean): void {
    this.$isInitializing = value
  }

  /**
   * Sets the applying initial column state flag
   */
  @action
  private _setIsApplyingInitialColumnState(value: boolean): void {
    this.$isApplyingInitialColumnState = value
  }

  /**
   * Sets the datasource
   */
  @action
  private _setDatasource(datasource: IServerSideDatasource): void {
    this.$datasource = datasource
  }

  /**
   * Sets the selected filters
   */
  @action
  private _setSelectedFilters(
    filters: Partial<Record<TFilterKey, string[]>>
  ): void {
    this.$selectedFilters = filters
  }

  /**
   * Sets the visible filters
   */
  @action
  private _setVisibleFilters(filters: Record<TFilterKey, boolean>): void {
    this.$visibleFilters = filters
  }

  /**
   * Sets the search input
   */
  @action
  private _setSearchInput(value: string): void {
    this.$searchInput = value
  }

  /**
   * Sets the columns panel open state
   */
  @action
  private _setIsColumnsPanelOpen(isOpen: boolean): void {
    this.$isColumnsPanelOpen = isOpen
  }

  /**
   * Sets the hasAppliedColumnState flag
   */
  @action
  private _setHasAppliedColumnState(value: boolean): void {
    this.$hasAppliedColumnState = value
  }

  /**
   * Sets the isUsingNonDefaultState flag
   */
  @action
  private _setIsUsingNonDefaultState(value: boolean): void {
    this.$isUsingNonDefaultState = value
  }

  /**
   * Sets the total row count
   *
   * For server-side tables: Called by AG Grid's modelUpdated event handler
   * with the displayed row count (from API response metadata).
   *
   * For client-side tables: Automatically set by setRowData() helper method.
   * Use setRowData() instead of calling this directly for client-side tables.
   */
  @action
  setTotalRowCount(count: number): void {
    this.$totalRowCount = count
  }

  /**
   * Sets the row data for clientSide row model
   *
   * This is a convenience method for client-side tables that sets both
   * $rowData and $totalRowCount together, keeping them in sync automatically.
   *
   * For server-side tables, rowData is managed by AG Grid and totalRowCount
   * comes from API responses via setTotalRowCount(), so they are kept separate.
   *
   * Protected so subclasses can use it for client-side table implementations.
   */
  /**
   * Signals that external data has been explicitly provided to this client-side grid.
   * Must be called before setRowData() (directly or via a filter chain) so that
   * setRowData() knows it is safe to clear gridLoader.
   *
   * Subclasses should call this in their `setClientSideRowData` implementations.
   */
  @action
  protected _markClientDataAsSet(): void {
    this.$clientDataHasBeenSet = true
  }

  @action
  protected setRowData(data: TEntity[]): void {
    if (this.rowModelType !== 'clientSide') {
      this.logger.warn(
        'setRowData should only be used with clientSide row model'
      )
      return
    }
    this.$rowData = data
    this.setTotalRowCount(data.length)
    // Clear grid loader on first data push (mirrors server-side behaviour where the
    // datasource's first successful fetch clears gridLoader).
    // $clientDataHasBeenSet guards against premature clearing when internal reactions
    // call setRowData before the component has supplied real external data.
    if (this.gridLoader.isLoading && this.$clientDataHasBeenSet) {
      this.gridLoader.setIsLoading(false)
    }
  }

  /**
   * Sets the reloading from filter change state
   */
  @action
  private _setIsReloadingFromFilterChange(value: boolean): void {
    this.$isReloadingFromFilterChange = value
  }

  /**
   * Private Methods
   */

  /**
   * Checks if the store has any persisted filter or sort state
   * Used to determine if URL should be updated with persisted state
   *
   * @returns true if there are persisted filters with values or a sort model
   */
  private _hasPersistedState(): boolean {
    // Check if there are any selected filters with values
    for (const key in this.$selectedFilters) {
      const values = this.$selectedFilters[key]
      if (values && values.length > 0) {
        return true
      }
    }

    // Check if there's a sort model
    return !!this.$sortModel
  }

  /**
   * Queues a URL update with debouncing to prevent redundant updates
   * Multiple rapid calls will be batched into a single update
   */
  private _queueUrlUpdate(
    state: DataGridState<TSortableColumnId, TFilterKey, TColumnId>
  ): void {
    // Clear any pending update
    if (this._urlUpdateDebounceTimer) {
      clearTimeout(this._urlUpdateDebounceTimer)
    }

    // Queue the new update
    this._urlUpdateDebounceTimer = setTimeout(() => {
      if (this._options.urlFilterPersistence && this._updateUrlCallback) {
        this._updateUrlCallback(state)
      }
      this._urlUpdateDebounceTimer = null
    }, this._urlUpdateDebounceMs)
  }

  /**
   * Loads filter state from the user preference store asynchronously
   * Called during initialization to restore saved preferences
   */
  private async _loadStateAsync(): Promise<void> {
    try {
      const persistedFilters = await this.userPreferenceStore.getDataGridState()

      if (!persistedFilters) {
        return
      }

      this._applyPersistedFilterState(persistedFilters)
    } catch (error) {
      this.logger.error('Error loading filter state:', error)
    }
  }

  /**
   * Applies persisted filter state to observables
   * Separated into its own action method for proper MobX reactivity
   */
  @action
  private _applyPersistedFilterState(
    persistedFilters: DataGridState<TSortableColumnId, TFilterKey, TColumnId>
  ): void {
    // visibleFilters: Always load from storage to remember filter visibility across sessions
    if (persistedFilters.visibleFilters) {
      this._setVisibleFilters(persistedFilters.visibleFilters)
    }

    // columnState: Always load from storage to remember column preferences
    if (persistedFilters.columnState) {
      this._setColumnState(persistedFilters.columnState)
    }

    // columnOrder: Always load from storage to remember column order
    if (persistedFilters.columnOrder) {
      this._setColumnOrder(persistedFilters.columnOrder)
    }

    // isColumnsPanelOpen: Always load from storage to remember panel state
    if (persistedFilters.isColumnsPanelOpen !== undefined) {
      this._setIsColumnsPanelOpen(persistedFilters.isColumnsPanelOpen)
    }

    // Only load selectedFilters and sortModel from storage if URL doesn't have meaningful data
    // This ensures URL state takes precedence over stored preferences
    if (!this._urlStateHasMeaningfulData) {
      if (persistedFilters.selectedFilters) {
        this._setSelectedFilters(persistedFilters.selectedFilters)
      }
      if (persistedFilters.sortModel) {
        this._setSortModel(persistedFilters.sortModel)
      }

      // Update URL with the loaded state (but don't save back to storage)
      // This ensures the URL reflects the current filter/sort state
      if (
        this._options.urlFilterPersistence &&
        (persistedFilters.selectedFilters || persistedFilters.sortModel)
      ) {
        this._saveState(false)
      }

      // Mark that we're using non-default state if any filters or sort are applied
      if (this._hasPersistedState()) {
        this._setIsUsingNonDefaultState(true)
      }
    }
  }

  /**
   * Performs the actual save operation for grid state
   * - URL persistence: selectedFilters and sortModel (for shareability)
   * - Storage persistence: Complete state including filters, sort, columns, and panel state (for defaults when URL is empty)
   * - When both are configured, both are used for their respective purposes
   *
   * @param saveToStorage - Whether to persist to storage. Set to false to only update URL during initialization.
   *
   * Note: This is called as fire-and-forget (not awaited) to avoid blocking UI updates.
   * Errors are caught and logged internally.
   */
  private async _performSaveState(
    saveToStorage: boolean = true
  ): Promise<void> {
    // Clean selectedFilters to only include filters with actual values (non-empty arrays)
    const cleanedSelectedFilters: Partial<Record<TFilterKey, string[]>> = {}
    for (const key in this.$selectedFilters) {
      const values = this.$selectedFilters[key]
      if (values && Array.isArray(values) && values.length > 0) {
        cleanedSelectedFilters[key] = values
      }
    }

    const state: DataGridState<TSortableColumnId, TFilterKey, TColumnId> = {
      visibleFilters: this.$visibleFilters,
      selectedFilters: cleanedSelectedFilters,
      sortModel: this.$sortModel,
      columnState: this.$columnState,
      columnOrder: this.$columnOrder,
      isColumnsPanelOpen: this.$isColumnsPanelOpen
    }

    // Storage-based persistence: Only save if requested (skip during initialization)
    if (saveToStorage) {
      try {
        await this.userPreferenceStore.saveDataGridState(state)
      } catch (error) {
        this.logger.error('Error saving filter state:', error)
      }
    }
  }

  /**
   * Sets the sort model directly without triggering saves
   * Used during initialization when we want to set the model but not persist it yet
   */
  @action
  private _setSortModel(
    sortModel: { colId: TSortableColumnId; sort: 'asc' | 'desc' } | undefined
  ): void {
    this.$sortModel = sortModel
  }

  /**
   * Updates sort model and persists to persistent storage
   */
  @action
  private _updateSortModel(
    colId: TSortableColumnId,
    sort: 'asc' | 'desc'
  ): void {
    const isChanging =
      this.$sortModel?.colId !== colId || this.$sortModel?.sort !== sort

    if (!isChanging) {
      return
    }

    this._setSortModel({ colId, sort })

    // Update URL but don't save to storage if we haven't completed initial mount
    // This prevents unwanted saves during initial setup (init + applyUrlState + AG Grid setup)
    const shouldSaveToStorage = this.$isInitialMountComplete
    this._saveState(shouldSaveToStorage)
  }

  /**
   * Clears sort model and persists to persistent storage
   */
  @action
  private _clearSortModel(): void {
    // Only proceed if there's actually something to clear
    if (!this.$sortModel) {
      return
    }

    this._setSortModel(undefined)

    // Update URL but don't save to storage if we haven't completed initial mount
    // This prevents unwanted saves during initial setup
    const shouldSaveToStorage = this.$isInitialMountComplete
    this._saveState(shouldSaveToStorage)
  }

  /**
   * Static Methods
   */

  /**
   * Re-export the buildListParamsQuery function from library-common-resources
   * This allows stores to call BaseDataGridStore.buildListParamsQuery() for convenience
   */
  static buildListParamsQuery = buildListParamsQuery
}
