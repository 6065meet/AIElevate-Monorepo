import type {
  ColDef,
  ColumnState,
  DefaultMenuItem,
  GetMainMenuItemsParams,
  GridApi,
  ICellRendererParams,
  IServerSideDatasource,
  MenuItemDef,
  RowClassParams
} from 'ag-grid-community'
import i18next from 'i18next'
import { action, computed, makeObservable, observable } from 'mobx'
import type {
  ColumnStatePreference,
  DataGridState,
  PersistedDataGridState
} from '@/library-common-resources/types/dataGridState'
import { isDefined } from '@/library-common-resources/utils/predicates'
import type {
  BuildListParamsFilterAlternative,
  BuildListParamsQueryConfig,
  FieldMapping
} from '@/library-common-resources/validators/domains/Common/entities/listParams'
import { displayCellValue, type StandardRangeId } from '@/service-design-system'
import {
  areDateValueRangesEqual,
  getMatchingStandardDateRangeId,
  parseListParamsDateRangeValues
} from '@/src/libs/helpers/dates'
import { buildListParamsQuery } from '@/src/libs/listParams/buildListParamsQuery'
import { BaseStore } from '@/src/stores/BaseStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import { BaseDataGridUserPreferenceStore } from './BaseDataGridUserPreferenceStore'
import type { BaseDataGridStoreConfig } from './baseDataGridStoreConfig'
import type { DataGridFilterConfig } from './dataGridFilterConfig'
import { createSearchAdapters, resolveSearchAlternatives } from './typedSearch'
import type { EmptyStateMessage } from './types'

/**
 * Base interface that all URL state types must extend
 * Ensures type safety for sort-related URL parameters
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
export type { BuildListParamsQueryConfig, FieldMapping }

/**
 * How many distinct views keep a remembered scroll position. Enough to cover
 * a user moving between a handful of filter sets and back; small enough that
 * the map can't grow with a long session.
 */
const MAX_REMEMBERED_SCROLL_VIEWS = 5

/**
 * Row class marking the row the user last clicked, so returning to the list
 * shows where they left off. Secondary to scroll restoration — the grid comes
 * back to the right place with or without it.
 *
 * The matching rule lives in the design system's `ag-grid-overrides.css`,
 * added by design-system PR #410 — the submodule pointer here is on that
 * branch, so this must not merge before it does.
 *
 * Deliberately its own class rather than reusing `selected-row-highlight`:
 * that one is applied through `getRowClass` by the standard-charges routes for
 * the open drawer, and `rowClassRules` removes any class it owns when the rule
 * stops matching (`processClassRules` builds its removal set from the rules
 * object's keys), so sharing a name would let this rule strip their highlight.
 *
 * Applied through `rowClassRules` rather than `getRowClass` — see
 * `isLastClickedRow` for why that distinction matters.
 */
export const LAST_CLICKED_ROW_CLASS = 'data-grid-row--last-clicked'

/**
 * Base class for DataGrid stores with filter management and persistent grid preferences
 * Provides a standard pattern for managing:
 * - Filter visibility and values
 * - Column definitions
 * - Loading and error states
 * - Server-side datasource creation
 * - User preference persistence for filter visibility, sort, and column settings
 * - URL synchronization for shareable filter and sort state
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
   * LoaderStore for managing persisted grid preference loading state
   */
  public readonly filterLoader = new LoaderStore(this.rootStore)

  /**
   * User preference store for managing persisted grid state
   */
  public readonly userPreferenceStore: BaseDataGridUserPreferenceStore<
    TSortableColumnId,
    TFilterKey,
    TColumnId
  >

  @observable private $error: Error | null = null
  @observable private $fetchCount: number = 0
  @observable private $datasource: IServerSideDatasource | null = null
  @observable private $isInitialized: boolean = false
  @observable private $isInitializing: boolean = false
  @observable private $isInitialMountComplete: boolean = false
  @observable private $isApplyingInitialColumnState: boolean = false
  @observable protected $hasAppliedColumnState: boolean = false
  @observable private $hasPersistedColumnState: boolean = false
  @observable protected $selectedFilters: Partial<
    Record<TFilterKey, string[]>
  > = {}
  @observable protected $selectedDateRangeIds: Partial<
    Record<TFilterKey, StandardRangeId>
  > = {}
  @observable protected $searchInput: string = ''
  @observable protected $sortModel?: {
    colId: TSortableColumnId
    sort: 'asc' | 'desc'
  }
  // The grid's OWN sort — the one it persists to user preferences (set via the
  // user sorting, a preference load, or a column-state restore). It is NOT
  // touched by sorts applied transiently from the URL, so when a URL-mapped grid
  // lands on a route with no sort param it can restore its own remembered sort
  // instead of keeping one that bled in from another view (AI-14339).
  private _ownSortModel?: {
    colId: TSortableColumnId
    sort: 'asc' | 'desc'
  }
  @observable private $columnState?: Partial<
    Record<TColumnId, ColumnStatePreference>
  >
  // Columns AG Grid auto-unpinned because the viewport got too narrow
  // (columnPinned events with source 'viewportSizeFeature'), mapped to the
  // side the user intends them pinned to. Session-only, never persisted:
  // saves write the intended side for these columns instead of the visual
  // unpinned state, and handleGridSizeChanged re-pins them when they fit.
  private _viewportUnpinnedColumns: Map<TColumnId, 'left' | 'right'> = new Map()
  // Set while the user is dragging a column (dragStarted -> dragStopped/
  // dragCancelled). Crossing the pinned boundary fires columnPinned mid-drag,
  // which would otherwise persist an intermediate state (a second PUT per
  // gesture); saves requested during the drag are deferred and flushed once
  // when the drag ends.
  private _isColumnDragInProgress: boolean = false
  private _hasDeferredDragSave: boolean = false
  // Column ids handleGridSizeChanged has just re-pinned. AG Grid dispatches
  // the resulting 'api'-sourced columnPinned events ASYNCHRONOUSLY (batched
  // via setTimeout), so a time-based in-progress flag closes before they
  // arrive; instead the handlers match event contents against this set to
  // recognize our own viewport bookkeeping (not user intent) and skip
  // persistence. Entries are consumed by the event that reports them.
  private _pendingViewportRepinColIds: Set<TColumnId> = new Set()
  @observable private $columnOrder?: TColumnId[]
  @observable private $isColumnsPanelOpen: boolean = false
  @observable protected $minLoadingTimeMs: number = 500
  @observable protected $rowData?: TEntity[]
  @observable protected $clientSideSourceData?: TEntity[]
  @observable private $isUsingNonDefaultState: boolean = false
  @observable private $totalRowCount: number = 0
  @observable private $isReloadingFromFilterChange: boolean = false
  @observable private $filterCacheKey: number = 0
  @observable.ref private $selectedRows: TEntity[] = []
  // Where the grid was scrolled to, keyed by the view (filters/search/sort)
  // it was scrolled against — see viewSignature.
  //
  // Keyed rather than a single slot because a view can change out from under
  // a mounting grid: navigating in via a URL with no filter params clears
  // retained filters (applyUrlState, AI-14339), so the grid briefly reports a
  // different view than the one the user left. With one slot, the position
  // captured under that transient view overwrites the real one and it is gone
  // for good. Separate slots also mean moving between filter sets and back
  // returns you to where you were in each.
  //
  // Deliberately NOT observable: written on every scroll frame and read once
  // per view per mount, so reactivity would churn observers for nothing.
  // In-memory only (never persisted to URL/storage), so it lives as long as
  // this store instance — a RootStore singleton — and no longer.
  private _scrollPositions: Map<string, number> = new Map()
  // The row id of the row the user last clicked, for the optional
  // last-clicked highlight. Observable, unlike the scroll position, because
  // the highlight has to re-render when it moves.
  @observable private $lastClickedRowId: string | null = null
  private _clearSelectionCallbacks: Set<() => void> = new Set()
  private _pageCache: Map<string, { rows: TEntity[]; totalRows: number }> =
    new Map()
  private _resolvedGridRowIds: WeakMap<TEntity, string> = new WeakMap()
  private _gridRowIdCounts: Map<string, number> = new Map()
  private _pendingDuplicateRowIdWarnings: Map<string, number> = new Map()
  private _duplicateRowIdWarningTimer: NodeJS.Timeout | null = null
  private _duplicateRowIdWarningDebounceMs: number = 50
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
  /**
   * True when loading persisted grid preferences failed (network/5xx, not a
   * plain "no preference saved yet"). While set, storage saves are suppressed:
   * the grid is showing defaults it could not verify against the user's saved
   * state, so persisting anything would overwrite that saved state.
   */
  private _preferenceLoadFailed: boolean = false
  private _initPromise: Promise<void> | null = null
  private readonly _gridGetRowId = (params: { data: TEntity }): string =>
    this._resolvedGridRowIds.get(params.data) ??
    this._resolveConfiguredRowId(params.data)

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
   * Records the row currently at the top of the viewport against the view it
   * belongs to. Called by DataGrid as the user scrolls, so it stays cheap: a
   * map write, no observable notification.
   */
  rememberScrollPosition(rowIndex: number): void {
    const viewSignature = this.viewSignature

    // Re-insert so this view becomes most-recently-used (Map keeps insertion
    // order, so the first key is always the oldest).
    this._scrollPositions.delete(viewSignature)
    this._scrollPositions.set(viewSignature, rowIndex)

    if (this._scrollPositions.size <= MAX_REMEMBERED_SCROLL_VIEWS) {
      return
    }

    const oldestViewSignature = this._scrollPositions.keys().next().value

    if (oldestViewSignature !== undefined) {
      this._scrollPositions.delete(oldestViewSignature)
    }
  }

  /**
   * Forgets every remembered scroll position. Rarely needed — a filter,
   * search, or sort change just looks up a different key — but available for
   * a hard reset back to defaults.
   */
  clearRememberedScrollPositions(): void {
    this._scrollPositions.clear()
  }

  /**
   * Abstract method to fetch rows from the server
   * Must be implemented by subclasses
   */
  protected abstract fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: TEntity[]; totalRows: number }>

  /**
   * Helper to calculate totalRows from pagination metadata.
   *
   * Offset pagination totals come from the backend and should stay stable across
   * infinite-scroll pages. Post-query schema filtering can make individual pages
   * sparse, but using a page-local filtering ratio here causes the visible record
   * count to jump while scrolling.
   *
   * Returns stable total row count for AG Grid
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
      return paginationMetadata.total ?? actualRowCount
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
      // Load persisted grid preferences before any other initialization.
      await this._loadStateAsync()
      // Clear the preference loader after persisted grid state is loaded.
      this.filterLoader.setIsLoading(false)

      // For client-side grids, we're done after loading persisted preferences.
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
            // AG Grid boundary: the request's sortModel types colId as string,
            // but only sortable TSortableColumnId columns can produce a sort.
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
          this.ensureGridRowIds(cached.rows)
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
        // Clear any critical error from a prior failed fetch so that a
        // successful retry doesn't leave stale error state on the store.
        this._setError(null)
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

          this.ensureGridRowIds(effectiveResult.rows)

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
          this.logger.debug('[DataGrid Store] Fetch error details:', {
            isFirstLoad,
            fetchCount: this.$fetchCount,
            isUsingNonDefaultState: this.$isUsingNonDefaultState,
            error
          })

          // Ensure reloading state is cleared even on error
          if (this.$isReloadingFromFilterChange) {
            this._setIsReloadingFromFilterChange(false)
          }

          // Any fetch failure (network error, 5XX, blocked, timeout) should show
          // the inline critical error in place of the grid, not a toast.
          // Only successful responses (empty or populated) should render the grid.
          const normalizedError =
            error instanceof Error ? error : new Error(String(error))
          this._setError(normalizedError)
          this.gridLoader.setError(normalizedError)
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
   * Determines whether the filter toolbar is ready to render interactive controls.
   *
   * Filters depend on both persisted preference initialization and the first real
   * dataset load. Keeping this as a computed store-level signal lets the UI show
   * a skeleton during initial load without subscribing filter controls to every
   * later grid refresh.
   */
  @computed
  get isFilterUiReady(): boolean {
    if (this.filterLoader.isLoading) {
      return false
    }

    if (this.rowModelType === 'serverSide') {
      return this.$fetchCount > 0
    }

    return this.hasReceivedClientData
  }

  /**
   * Gets the critical error state
   */
  @computed
  get error(): Error | null {
    return this.$error
  }

  /**
   * Gets the selected filter values
   */
  @computed
  get selectedFilters(): Partial<Record<TFilterKey, string[]>> {
    return this.$selectedFilters
  }

  /**
   * Gets the in-memory selected range ids for date range filters.
   * This state is intentionally not persisted to URL or storage.
   */
  @computed
  get selectedDateRangeIds(): Partial<Record<TFilterKey, StandardRangeId>> {
    return this.$selectedDateRangeIds
  }

  /**
   * Gets the search input value
   */
  @computed
  get searchInput(): string {
    return this.$searchInput
  }

  /**
   * Identifies the data the grid is currently showing: filters, date ranges,
   * search, and sort. Two visits with the same signature are looking at the
   * same rows in the same order, so a scroll position captured under one is
   * meaningful under the other.
   *
   * This is what makes scroll restoration safe without any explicit
   * invalidation hooks — a filter or sort change simply produces a different
   * signature, and the remembered position stops matching. Object keys are
   * sorted so an unordered filter record can't produce two signatures for
   * what is really the same view.
   */
  @computed
  get viewSignature(): string {
    // Normalizes away the two ways the same view can be spelled: keys in a
    // different order, and keys left behind holding an empty value. Clearing a
    // filter leaves `{ payer: [] }` rather than removing the key, and that has
    // to read the same as never having filtered at all — otherwise a
    // filter-then-unfilter round trip silently throws the scroll position away.
    const normalize = (
      record: Record<string, unknown>
    ): Array<[string, unknown]> =>
      Object.entries(record)
        .filter(([, value]) =>
          Array.isArray(value) ? value.length > 0 : isDefined(value)
        )
        .sort(([left], [right]) => left.localeCompare(right))

    return JSON.stringify({
      filters: normalize(this.$selectedFilters),
      dateRanges: normalize(this.$selectedDateRangeIds),
      search: this.$searchInput,
      sort: this.$sortModel ?? null
    })
  }

  /**
   * The row remembered for the view the grid is showing right now, or null if
   * this view has never been scrolled. Looking it up by signature is what
   * makes "same data" structural: a different view simply misses.
   *
   * Not @computed: the positions are held in a plain map, so there is no
   * observable here to depend on beyond the signature itself.
   */
  get rememberedScrollRowIndex(): number | null {
    return this._scrollPositions.get(this.viewSignature) ?? null
  }

  /**
   * The row id of the last-clicked row, or null.
   */
  @computed
  get lastClickedRowId(): string | null {
    return this.$lastClickedRowId
  }

  /**
   * AG Grid `rowClassRules` predicate matching the last-clicked row. DataGrid
   * wires this up for every grid.
   *
   * Two details that look incidental but aren't:
   *
   * - `$lastClickedRowId` is read in the getter body, not inside the returned
   *   closure, so the computed genuinely depends on it. Read it inside and the
   *   computed never invalidates, observers never re-render, and the class is
   *   never re-evaluated on a grid that is already on screen.
   * - This is exposed for `rowClassRules` rather than `getRowClass` because
   *   only the former takes a class back off a row when its rule stops
   *   matching. `getRowClass` output is add-only once a row is rendered
   *   (RowCtrl.postProcessClassesFromGridOptions only ever toggles classes
   *   on), so the highlight would stick to the old row every time it moved.
   */
  @computed
  get isLastClickedRow(): (params: RowClassParams<TEntity>) => boolean {
    const lastClickedRowId = this.$lastClickedRowId

    if (lastClickedRowId === null) {
      return () => false
    }

    return params =>
      !!params.data &&
      this._options.getRowId({ data: params.data }).trim() === lastClickedRowId
  }

  /**
   * Resolves the typed/scoped search alternatives for the current search term —
   * field-specific filters (exact number, date range, derived-column adapters)
   * to OR with the text search. Undefined when typed search isn't configured or
   * the term matches no adapter. Forward this to the ListParams query in
   * fetchRows to enable matching by the displayed value.
   */
  @computed
  get searchExtraAlternatives():
    | BuildListParamsFilterAlternative[]
    | undefined {
    const config = this._options.typedSearch
    if (!config) {
      return undefined
    }

    const alternatives = resolveSearchAlternatives(
      createSearchAdapters(config),
      this.$searchInput,
      { locale: i18next.language }
    )

    return alternatives.length > 0 ? alternatives : undefined
  }

  /**
   * Gets the filter configurations for rendering
   */
  @computed
  get filterConfigs(): DataGridFilterConfig<TFilterKey>[] {
    return this._options.filterConfigs
  }

  /**
   * Gets the search field's "what can I search by" tooltip content. Drives
   * TextField's `tooltip` prop directly, so grids that don't opt in with a
   * descriptive `searchPlaceholder` option get no tooltip/info button at all,
   * rather than a non-descriptive generic fallback.
   */
  @computed
  get searchPlaceholder(): string | undefined {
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
    return this._gridGetRowId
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
   * Gets the optional header height override in pixels.
   * When omitted, AG Grid falls back to the shared theme's header height.
   */
  @computed
  get headerHeight(): number | undefined {
    return this._options.headerHeight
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
      // Render a de-emphasized sort icon on sortable-but-unsorted columns
      // (see ag-header-sort-none-icon opacity rules in ag-grid-overrides.css)
      // instead of no icon at all, so hover/focus can reveal it.
      unSortIcon: true,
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
   * Gets the full source dataset for client-side grids before store-managed
   * filter derivation is applied.
   *
   * Client-side grids that call `setClientSideSourceData()` can use this in
   * filter option builders and row lookups instead of tracking a duplicate
   * unfiltered array in each store.
   */
  @computed
  protected get clientSideSourceData(): TEntity[] {
    if (this.rowModelType !== 'clientSide') {
      return []
    }

    return this.$clientSideSourceData ?? this.$rowData ?? []
  }

  /**
   * AG Grid's built-in quick filter is intentionally disabled.
   *
   * Client-side global search is applied in the store (applyClientSideSearch),
   * so the rows handed to AG Grid are already search-filtered and totalRowCount
   * stays in lockstep with what is displayed. Routing search through AG Grid's
   * quick filter instead would filter the visible rows without updating the
   * store's count, producing a stale records-count label (AI-13938). Server-side
   * search is handled by refetching, so quick filter is unused there too.
   */
  @computed
  get quickFilterText(): string | undefined {
    return undefined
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
   * Gets the total row count
   */
  @computed
  get totalRowCount(): number {
    return this.$totalRowCount
  }

  /**
   * The currently selected rows (correct for both row models).
   */
  @computed
  get selectedRows(): TEntity[] {
    return this.$selectedRows
  }

  /**
   * Number of currently selected rows.
   */
  @computed
  get selectedRowCount(): number {
    return this.$selectedRows.length
  }

  /**
   * Whether any rows are currently selected.
   */
  @computed
  get hasSelectedRows(): boolean {
    return this.$selectedRows.length > 0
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
   * Returns translated label string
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
   * Sets the selected values for a specific filter
   */
  @action
  setSelectedFilterValues(filterKey: TFilterKey, values: string[]): void {
    // Update the UI immediately for responsive feedback
    this._setSelectedFilters({
      ...this.$selectedFilters,
      [filterKey]: values
    })

    if (values.length === 0) {
      this.setSelectedDateRangeId(filterKey, null)
    }

    // Clear any existing debounce timer
    if (this._filterDebounceTimer) {
      clearTimeout(this._filterDebounceTimer)
    }

    // Debounce the server-side operations.
    // saveToStorage=false: selected filter values live in the URL only and are
    // not part of the persisted preference, so persisting here would issue a PUT
    // whose body is identical to what the server already holds.
    this._filterDebounceTimer = setTimeout(() => {
      this._saveState(false)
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
    this._setSelectedDateRangeIds({})
    // saveToStorage=false: URL-only state, see setSelectedFilterValues.
    this._saveState(false)
    this.clearPageCache() // Clear cache when filters are cleared
    this._triggerRefresh() // Trigger grid refresh
  }

  /**
   * Gets the currently selected range id for a specific date range filter.
   */
  getSelectedDateRangeId(filterKey: TFilterKey): StandardRangeId | undefined {
    return this.$selectedDateRangeIds[filterKey]
  }

  /**
   * Sets the in-memory selected range id for a specific date range filter.
   * This does not trigger persistence or grid refreshes.
   */
  @action
  setSelectedDateRangeId(
    filterKey: TFilterKey,
    rangeId: StandardRangeId | null
  ): void {
    if (!rangeId) {
      if (!(filterKey in this.$selectedDateRangeIds)) {
        return
      }

      const nextSelectedDateRangeIds = { ...this.$selectedDateRangeIds }
      delete nextSelectedDateRangeIds[filterKey]
      this._setSelectedDateRangeIds(nextSelectedDateRangeIds)
      return
    }

    this._setSelectedDateRangeIds({
      ...this.$selectedDateRangeIds,
      [filterKey]: rangeId
    })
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
   * Resets all filters, sort, and search to defaults and triggers a refresh
   * Used for graceful error recovery when initial load fails with stored preferences
   */
  @action
  resetToDefaultsAndRetry(): void {
    this.logger.debug(
      '[DataGrid Store] resetToDefaultsAndRetry called - resetting to defaults and retrying fetch'
    )

    this._clearPendingStateWork()

    // Clear all state to defaults
    this._setSelectedFilters({})
    this._setSelectedDateRangeIds({})
    this._setSearchInput('')

    this._setSortModel(undefined)
    this._setError(null)
    this._setIsUsingNonDefaultState(false)
    this._urlStateHasMeaningfulData = false

    // Reset fetch count to treat this as a fresh start
    this._setFetchCount(0)

    // Persist the cleared state immediately so stale URL/storage state cannot
    // be re-applied before the recovery fetch runs.
    this._persistCurrentStateImmediately()

    // Clear cache and refresh the grid
    this.clearPageCache()

    // Set loading state
    this.gridLoader.setIsLoading(true)

    // Trigger refresh which will cause fetchRows to be called again
    this._triggerRefresh()

    this.logger.debug('[DataGrid Store] Reset complete, refresh triggered')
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
    this.resetGridRowIdState()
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
   * Returns cleanup function to remove the callback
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
   * Clears pending debounced work so stale grid state cannot be reapplied during recovery.
   */
  private _clearPendingStateWork(): void {
    if (this._searchDebounceTimer) {
      clearTimeout(this._searchDebounceTimer)
      this._searchDebounceTimer = null
    }

    if (this._filterDebounceTimer) {
      clearTimeout(this._filterDebounceTimer)
      this._filterDebounceTimer = null
    }

    if (this._saveStateDebounceTimer) {
      clearTimeout(this._saveStateDebounceTimer)
      this._saveStateDebounceTimer = null
    }

    if (this._urlUpdateDebounceTimer) {
      clearTimeout(this._urlUpdateDebounceTimer)
      this._urlUpdateDebounceTimer = null
    }
  }

  /**
   * Persists the current state immediately for recovery flows that cannot wait
   * for the normal debounced URL/storage synchronization.
   */
  private _persistCurrentStateImmediately(saveToStorage: boolean = true): void {
    const state = this._getCurrentState()

    if (this._options.urlFilterPersistence && this._updateUrlCallback) {
      this._updateUrlCallback(state)
    }

    void this._performSaveState(saveToStorage).catch(error => {
      this.logger.error('Error saving state:', error)
    })
  }

  /**
   * Updates column state in the store and triggers debounced save
   * This is called by event handlers after extracting column state from the grid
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
   * Whether the user is currently dragging a column. While true, state saves
   * are deferred (see field declaration) so one drag gesture produces at
   * most one PUT.
   */
  get isColumnDragInProgress(): boolean {
    return this._isColumnDragInProgress
  }

  /**
   * Tracks column drag lifecycle (dragStarted / dragStopped / dragCancelled).
   * Ending a drag flushes any save that was deferred during it.
   */
  setColumnDragInProgress(inProgress: boolean): void {
    const wasInProgress = this._isColumnDragInProgress
    this._isColumnDragInProgress = inProgress
    if (wasInProgress && !inProgress && this._hasDeferredDragSave) {
      this._hasDeferredDragSave = false
      this.saveState()
    }
  }

  /**
   * Requests a save once the in-flight column drag ends, instead of saving
   * the intermediate mid-drag state now.
   */
  deferSaveForColumnDrag(): void {
    this._hasDeferredDragSave = true
  }

  /**
   * Columns auto-unpinned by AG Grid's ViewportSizeFeature, mapped to their
   * intended pinned side. See the field declaration for the lifecycle.
   */
  get viewportUnpinnedColumns(): ReadonlyMap<TColumnId, 'left' | 'right'> {
    return this._viewportUnpinnedColumns
  }

  /**
   * Records a column the grid auto-unpinned for viewport size, remembering
   * which side the user intends it pinned to.
   */
  recordViewportUnpinned(colId: TColumnId, side: 'left' | 'right'): void {
    this._viewportUnpinnedColumns.set(colId, side)
  }

  /**
   * Forgets the viewport-unpinned intent for the given columns — either
   * because they were re-pinned (viewport grew, or the user pinned them) or
   * because the user expressed new intent by unpinning them explicitly.
   */
  clearViewportUnpinned(colIds: TColumnId[]): void {
    for (const colId of colIds) {
      this._viewportUnpinnedColumns.delete(colId)
    }
  }

  /**
   * Marks columns handleGridSizeChanged is about to re-pin, so the
   * asynchronously dispatched columnPinned event they produce can be
   * recognized as viewport bookkeeping. See the field declaration.
   */
  markViewportRepinPending(colIds: TColumnId[]): void {
    for (const colId of colIds) {
      this._pendingViewportRepinColIds.add(colId)
    }
  }

  /**
   * Whether a columnPinned event covering exactly these columns is our own
   * pending re-pin. Non-consuming (handleColumnPinned peeks before
   * handleTableEvent consumes).
   */
  isViewportRepinPending(colIds: TColumnId[]): boolean {
    return (
      colIds.length > 0 &&
      colIds.every(colId => this._pendingViewportRepinColIds.has(colId))
    )
  }

  /**
   * Consuming variant of isViewportRepinPending: clears the matched entries
   * so a later user pin of the same columns persists normally.
   */
  consumeViewportRepinPending(colIds: TColumnId[]): boolean {
    if (!this.isViewportRepinPending(colIds)) {
      return false
    }
    for (const colId of colIds) {
      this._pendingViewportRepinColIds.delete(colId)
    }
    return true
  }

  /**
   * Updates the columns panel open/closed state and triggers debounced save
   * This is called when the tool panel is opened or closed
   */
  @action
  updateColumnsPanelState(isOpen: boolean): void {
    this._setIsColumnsPanelOpen(isOpen)
    this._saveState()
  }

  /**
   * Updates the sort model in the store
   * This is called by event handlers (for client-side grids) or datasource (for server-side grids)
   * to persist sort state changes. Pass undefined to clear the sort.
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
            // AG Grid boundary: ColumnState types colId as string, but a sorted
            // column is necessarily one of the sortable TSortableColumnId ids.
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
   * Returns column state preferences keyed by column ID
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
      // AG Grid boundary: ColDef types colId/field as plain strings, while this
      // grid declares its column ids via the TColumnId union.
      const colId = (colDef.colId || colDef.field) as TColumnId | undefined
      if (colId) {
        colDefMap.set(colId, colDef)
      }
    }

    for (const col of columnState) {
      if (!col.colId) continue

      // AG Grid boundary: ColumnState.colId is a plain string for TColumnId ids.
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
   * Returns array of column IDs in their current order
   */
  private _extractColumnOrder(
    columnState: ColumnState[],
    columnDefs: ColDef<TEntity>[]
  ): TColumnId[] {
    // Create a map of column definitions by colId for quick lookup
    const colDefMap = new Map<TColumnId, ColDef<TEntity>>()
    for (const colDef of columnDefs) {
      // AG Grid boundary: ColDef types colId/field as plain strings, while this
      // grid declares its column ids via the TColumnId union.
      const colId = (colDef.colId || colDef.field) as TColumnId | undefined
      if (colId) {
        colDefMap.set(colId, colDef)
      }
    }

    // Extract column IDs in order, excluding locked position columns
    const columnOrder: TColumnId[] = []
    for (const col of columnState) {
      if (!col.colId) continue

      // AG Grid boundary: ColumnState.colId is a plain string for TColumnId ids.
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
   * Returns an AG Grid ColumnState array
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
      // AG Grid boundary: ColDef types colId/field as plain strings, while this
      // grid declares its column ids via the TColumnId union.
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
      // TypeScript limitation: for-in widens Partial<Record<TColumnId, ...>>
      // keys to string, even though only TColumnId keys are ever written.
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
      } else if (colDef?.pinned !== undefined) {
        // For unlocked pinned with no saved preference, keep the column definition default.
        // This preserves intended defaults when applyColumnState uses defaultState.pinned = null.
        if (colDef.pinned === 'left' || colDef.pinned === 'right') {
          colState.pinned = colDef.pinned
        } else if (colDef.pinned === true) {
          colState.pinned = 'left'
        } else {
          colState.pinned = null
        }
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
   * Gets the current runtime grid state used for URL synchronization.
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
      selectedFilters: cleanedSelectedFilters,
      sortModel: this.$sortModel,
      columnState: this.$columnState,
      columnOrder: this.$columnOrder
    }
  }

  /**
   * Gets the persisted grid preference state stored in user preferences.
   */
  private _getPersistedPreferenceState(): PersistedDataGridState<
    TSortableColumnId,
    TColumnId
  > {
    return {
      sortModel: this.$sortModel,
      columnState: this.$columnState,
      columnOrder: this.$columnOrder,
      isColumnsPanelOpen: this.$isColumnsPanelOpen
    }
  }

  /**
   * Converts store FilterState to URL search params using the configured mapping
   * This is a generic method that works with any TUrlState type
   *
   * Returns partial URL state object with type-safe properties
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

    // The URL keys come from the runtime urlFilterPersistence config, which
    // TypeScript cannot correlate with the TUrlState schema keys; the config is
    // the single source of truth for that mapping, so this narrowing is safe.
    return urlState as Partial<TUrlState>
  }

  /**
   * Converts URL search params to store FilterState using the configured mapping
   * This is a generic method that works with any TUrlState type
   *
   * Returns a FilterState object ready to apply to the store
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
      selectedFilters: {}
    }

    // Extract sort - now type-safe with BaseUrlState
    // URL boundary: the sort param arrives as a plain string; sanitization of
    // unknown colIds happens downstream when the sort is applied to the grid.
    if (urlState.sort && urlState.sortOrder) {
      state.sortModel = {
        colId: urlState.sort as TSortableColumnId,
        sort: urlState.sortOrder
      }
    }

    // Extract filters - map from URL keys to filter keys.
    // URL boundary casts: the runtime config maps TFilterKey -> URL key, but
    // TypeScript cannot correlate those strings with keyof TUrlState, widens
    // for-in keys to string, and types URL param values as unknown even though
    // search params only ever yield strings or string arrays.
    for (const filterKey in config.filterKeyToUrlKey) {
      const urlKey = config.filterKeyToUrlKey[filterKey]
      const values = urlState[urlKey as keyof TUrlState]
      // Normalize to array - handle both single values and arrays from URL parsing
      const normalizedValues = values
        ? Array.isArray(values)
          ? values
          : [values]
        : []

      if (normalizedValues.length > 0 && state.selectedFilters) {
        state.selectedFilters[filterKey as TFilterKey] =
          normalizedValues as string[]
      }
    }

    return state
  }

  /**
   * Applies state from URL search params (for URL-based persistence)
   * Must be called by the component when using URL-based persistence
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
    const isFirstApplyUrlStateCall = !this._hasAppliedUrlState

    // Whether this grid maps any filter keys to URL params. Grids that do treat
    // the URL as the single source of truth for their filter/sort state.
    // Use for...in to avoid allocating an array just to test for emptiness.
    let hasFilterUrlMapping = false
    for (const _ in this._options.urlFilterPersistence.filterKeyToUrlKey) {
      hasFilterUrlMapping = true
      break
    }

    // Track whether URL has meaningful data to prevent loading these from storage
    // This ensures URL state takes precedence over stored preferences
    if (hasAnyUrlState) {
      this._urlStateHasMeaningfulData = true

      // Mark that we're using non-default state if any filters or sort are applied from URL
      this._setIsUsingNonDefaultState(true)
    }

    // Apply URL state if:
    // 1. This is the first time applyUrlState is called on this store instance, OR
    // 2. The URL actually contains state to apply, OR
    // 3. This grid treats the URL as the source of truth for filters
    //    (non-empty `filterKeyToUrlKey`). For those grids the store must always
    //    mirror the current URL, so navigating to a route whose URL has no
    //    filter/sort params clears any retained in-memory selections instead of
    //    re-showing a previous route's state (AI-14339). Grids that do NOT map
    //    filters to the URL (sort-only persistence) keep the old guard so an
    //    empty URL never wipes their in-session selections.
    if (isFirstApplyUrlStateCall || hasAnyUrlState || hasFilterUrlMapping) {
      this._hasAppliedUrlState = true

      // Apply the sort from the URL when present (transient — it must not
      // overwrite the grid's own remembered sort). For URL-mapped grids, a URL
      // with no sort restores the grid's OWN sort rather than keeping whatever
      // is currently set, so a sort that bled in from another view during a
      // route transition does not stick (AI-14339). Grids without filter URL
      // mapping keep their current sort (sort-only persistence is left to the
      // preferences layer).
      if (convertedState.sortModel) {
        this._setSortModel(convertedState.sortModel, false)
      } else if (hasFilterUrlMapping) {
        this._setSortModel(this._ownSortModel, false)
      }

      // Only apply selectedFilters when appropriate:
      // - Grids that DO map filter keys to URL params (non-empty `filterKeyToUrlKey`) treat the
      //   URL as the source of truth for filters. We always apply `selectedFilters` so that
      //   navigating to a URL with no filter params correctly clears any active selections.
      // - Grids that do NOT map any filter keys to URL params (e.g. sort-only URL persistence
      //   with `filterKeyToUrlKey: {}`) must never have their in-session user selections cleared
      //   just because a sort value exists in the URL.
      if (
        (hasSelectedFilters || hasFilterUrlMapping) &&
        convertedState.selectedFilters
      ) {
        const nextSelectedDateRangeIds =
          this._resolveHydratedSelectedDateRangeIds(
            convertedState.selectedFilters
          )

        this._setSelectedFilters(convertedState.selectedFilters)
        this._setSelectedDateRangeIds(nextSelectedDateRangeIds)
      }
    }

    // If URL has no meaningful state but the store has URL-managed state,
    // update the URL to reflect that state (for TanStack Router navigation).
    const hasUrlManagedState = this._hasUrlManagedState()

    // Only trigger URL updates if:
    // 1. URL has no state (!hasAnyUrlState)
    // 2. Store is initialized (this.$isInitialized)
    // 3. We have URL-managed state to apply (hasUrlManagedState)
    // 4. This is the first call (isFirstApplyUrlStateCall) to avoid re-triggering on re-renders
    const shouldUpdateUrl =
      !hasAnyUrlState &&
      this.$isInitialized &&
      hasUrlManagedState &&
      isFirstApplyUrlStateCall

    if (shouldUpdateUrl) {
      // Update URL with the current sort/filter state without saving back to storage.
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
   * Returns clean URL state object with no undefined values
   */
  createCleanUrlState(
    state: DataGridState<TSortableColumnId, TFilterKey>
  ): Partial<TUrlState> {
    const urlState = this.convertStateToUrlParams(state)

    // Remove undefined and null values to keep URL clean.
    // TypeScript limitation: for-in widens Partial<TUrlState> keys to string,
    // and narrowing the filtered copy back to Partial<TUrlState> is safe since
    // only entries read from urlState are copied over.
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
   * Returns the current URL-managed search params based on the store state.
   * This lets callers snapshot the latest grid state even before URL sync commits.
   */
  getCurrentUrlSearchSnapshot(): Record<string, unknown> | null {
    if (!this._options.urlFilterPersistence) {
      return null
    }

    const snapshot: Record<string, unknown> = this.createCleanUrlState(
      this._getCurrentState()
    )

    if (Object.keys(snapshot).length === 0) {
      return null
    }

    return snapshot
  }

  /**
   * Returns the set of URL keys managed by this DataGrid store.
   * This includes sort, sortOrder, and all filter URL keys.
   * Use this to identify which URL parameters belong to the grid vs external components.
   *
   * Returns set of URL keys that the DataGrid manages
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
    this._pruneSelectedDateRangeIds(filters)
    this.onSelectedFiltersChanged(filters)
  }

  /**
   * Sets the in-memory selected date range ids.
   */
  @action
  private _setSelectedDateRangeIds(
    selectedDateRangeIds: Partial<Record<TFilterKey, StandardRangeId>>
  ): void {
    this.$selectedDateRangeIds = selectedDateRangeIds
  }

  /**
   * Removes date range ids for filters that no longer have any selected values.
   */
  @action
  private _pruneSelectedDateRangeIds(
    filters: Partial<Record<TFilterKey, string[]>>
  ): void {
    const nextSelectedDateRangeIds = { ...this.$selectedDateRangeIds }

    for (const filterKey in nextSelectedDateRangeIds) {
      // TypeScript limitation: for-in widens Partial<Record<TFilterKey, ...>>
      // keys to string, even though only TFilterKey keys are ever written.
      const typedFilterKey = filterKey as TFilterKey
      const values = filters[typedFilterKey]

      if (Array.isArray(values) && values.length > 0) {
        continue
      }

      delete nextSelectedDateRangeIds[typedFilterKey]
    }

    this.$selectedDateRangeIds = nextSelectedDateRangeIds
  }

  /**
   * Derives standard/custom date range ids from persisted ListParams filter values.
   */
  private _resolveSelectedDateRangeIds(
    filters: Partial<Record<TFilterKey, string[]>>
  ): Partial<Record<TFilterKey, StandardRangeId>> {
    const selectedDateRangeIds: Partial<Record<TFilterKey, StandardRangeId>> =
      {}

    for (const filterConfig of this.filterConfigs) {
      if (filterConfig.filterType !== 'dateRange') {
        continue
      }

      const values = filters[filterConfig.filterKey]

      if (!Array.isArray(values) || values.length === 0) {
        continue
      }

      const parsedRange = parseListParamsDateRangeValues(values)
      const rangeId = getMatchingStandardDateRangeId(parsedRange)

      if (!rangeId) {
        continue
      }

      selectedDateRangeIds[filterConfig.filterKey] = rangeId
    }

    return selectedDateRangeIds
  }

  /**
   * Preserves existing in-memory range ids when URL/storage hydration resolves to
   * the same effective date range values.
   */
  private _resolveHydratedSelectedDateRangeIds(
    filters: Partial<Record<TFilterKey, string[]>>,
    previousFilters: Partial<Record<TFilterKey, string[]>> = this
      .$selectedFilters,
    previousSelectedDateRangeIds: Partial<
      Record<TFilterKey, StandardRangeId>
    > = this.$selectedDateRangeIds
  ): Partial<Record<TFilterKey, StandardRangeId>> {
    const selectedDateRangeIds = this._resolveSelectedDateRangeIds(filters)

    for (const filterConfig of this.filterConfigs) {
      if (filterConfig.filterType !== 'dateRange') {
        continue
      }

      const filterKey = filterConfig.filterKey
      const previousRangeId = previousSelectedDateRangeIds[filterKey]

      if (previousRangeId === 'custom') {
        selectedDateRangeIds[filterKey] = previousRangeId
        continue
      }

      if (!previousRangeId) {
        continue
      }

      const previousValues = previousFilters[filterKey]
      const nextValues = filters[filterKey]

      if (
        !Array.isArray(previousValues) ||
        previousValues.length === 0 ||
        !Array.isArray(nextValues) ||
        nextValues.length === 0
      ) {
        continue
      }

      const previousRange = parseListParamsDateRangeValues(previousValues)
      const nextRange = parseListParamsDateRangeValues(nextValues)

      if (!areDateValueRangesEqual(previousRange, nextRange)) {
        continue
      }

      selectedDateRangeIds[filterKey] = previousRangeId
    }

    return selectedDateRangeIds
  }

  /**
   * Hook invoked after selected filters are written.
   *
   * Client-side grids that call `setClientSideSourceData()` get automatic
   * recomputation here, so future client-side stores only need to provide
   * source rows plus `filterClientSideRows()`.
   */
  protected onSelectedFiltersChanged(
    _filters: Partial<Record<TFilterKey, string[]>>
  ): void {
    if (
      this.rowModelType === 'clientSide' &&
      this.$clientSideSourceData !== undefined &&
      this.hasReceivedClientData
    ) {
      this.recomputeClientSideRowData()
    }
  }

  /**
   * Sets the search input
   */
  @action
  private _setSearchInput(value: string): void {
    this.$searchInput = value

    // Client-side grids apply the search in the store (see applyClientSideSearch),
    // so re-derive the displayed rows — and totalRowCount — whenever the search
    // changes. Mirrors the recompute onSelectedFiltersChanged performs for column
    // filters. The guards make this a no-op until real client data has arrived.
    if (
      this.rowModelType === 'clientSide' &&
      this.$clientSideSourceData !== undefined &&
      this.hasReceivedClientData
    ) {
      this.recomputeClientSideRowData()
    }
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
   * Replaces the cached selection with the given rows.
   *
   * The store deliberately holds only plain row data — never AG Grid nodes or
   * the grid API. DataGrid computes the selected rows from AG Grid's
   * selectionChanged event (correctly for both row models, including the
   * server-side "select all" case) and pushes them here.
   */
  @action
  setSelectedRows(rows: TEntity[]): void {
    this.$selectedRows = rows
  }

  /**
   * Clears the selection: resets the cached rows and asks any mounted DataGrid
   * to clear the grid's own selection via registered callbacks. The store never
   * holds a grid reference itself (mirrors the refresh-callback pattern).
   *
   * Intentionally not an `@action` itself (it delegates to the `setSelectedRows`
   * action) so subclasses can override it without MobX re-decoration conflicts.
   */
  clearSelection(): void {
    this.setSelectedRows([])
    this._clearSelectionCallbacks.forEach(callback => callback())
  }

  /**
   * Registers a callback that clears the grid's native selection (e.g.
   * `api.deselectAll()`). DataGrid registers this on mount so the store can
   * drive selection clearing without holding the grid API. Returns a cleanup
   * function that removes the callback.
   */
  addClearSelectionCallback(callback: () => void): () => void {
    this._clearSelectionCallbacks.add(callback)
    return () => this._clearSelectionCallbacks.delete(callback)
  }

  /**
   * Records the row the user last clicked, for the optional highlight that
   * shows where they left off. Called by DataGrid's row-click handler, so it
   * applies to every grid without routes wiring anything up.
   *
   * A row whose configured id resolves blank is ignored rather than recorded:
   * `_resolveConfiguredRowId` collapses those onto one grid-scoped sentinel,
   * which would highlight every id-less row at once.
   */
  @action
  setLastClickedRow(row: TEntity): void {
    const configuredRowId = this._options.getRowId({ data: row }).trim()

    this.$lastClickedRowId = configuredRowId.length > 0 ? configuredRowId : null
  }

  /**
   * Clears the last-clicked highlight.
   */
  @action
  clearLastClickedRow(): void {
    this.$lastClickedRowId = null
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

  /**
   * Supplies the full source dataset for a client-side grid.
   *
   * BaseDataGridStore will derive the displayed rowData from this source and
   * automatically recompute it whenever selected filters change via UI, URL
   * sync, or filter clearing.
   */
  @action
  protected setClientSideSourceData(data: TEntity[]): void {
    if (this.rowModelType !== 'clientSide') {
      this.logger.warn(
        'setClientSideSourceData should only be used with clientSide row model'
      )
      return
    }

    this.resetGridRowIdState()
    this.$clientSideSourceData = data
    this._markClientDataAsSet()
    this.recomputeClientSideRowData()
    this.clearFilterCache()
  }

  /**
   * Override this in client-side grids to derive displayed rows from the
   * source dataset plus the store's current filter state.
   */
  protected filterClientSideRows(data: TEntity[]): TEntity[] {
    return data
  }

  /**
   * Applies the global search (search input) to client-side rows.
   *
   * For client-side grids the search is applied here, in the store, rather than
   * via AG Grid's quick filter. This keeps totalRowCount — which drives the
   * records-count label ("N results") — in lockstep with the rows AG Grid
   * actually displays. AG Grid's quick filter would filter the visible rows
   * without updating the store's count, and the count's only corrections (the
   * async modelUpdated event / a React effect) race against the synchronous,
   * search-blind count written by setRowData and against polling refreshes,
   * leaving a stale count (e.g. "2 results" over "No Organizations Available").
   * See AI-13938.
   *
   * A row matches when every whitespace-separated term in the search is a
   * case-insensitive substring of the row's searchable text.
   */
  protected applyClientSideSearch(rows: TEntity[]): TEntity[] {
    const search = this.$searchInput.trim().toLowerCase()
    if (search.length === 0) {
      return rows
    }

    const terms = search.split(/\s+/)
    return rows.filter(row => {
      const text = this.getClientSideSearchableText(row).toLowerCase()
      return terms.every(term => text.includes(term))
    })
  }

  /**
   * Builds the text a client-side row is matched against during global search.
   * Defaults to every string/number value on the row object; subclasses can
   * override to restrict matching to specific (e.g. displayed) fields.
   */
  protected getClientSideSearchableText(row: TEntity): string {
    // Deliberate widening: TEntity only extends object, so Object.values would
    // otherwise infer any[]; treating values as unknown keeps the filter honest.
    return Object.values(row as Record<string, unknown>)
      .filter(value => typeof value === 'string' || typeof value === 'number')
      .join(' ')
  }

  /**
   * Recomputes displayed rowData from the stored client-side source dataset.
   */
  @action
  protected recomputeClientSideRowData(): void {
    if (this.rowModelType !== 'clientSide') {
      this.logger.warn(
        'recomputeClientSideRowData should only be used with clientSide row model'
      )
      return
    }

    if (this.$clientSideSourceData === undefined) {
      return
    }

    const columnFiltered = this.filterClientSideRows(this.$clientSideSourceData)
    const filtered = this.applyClientSideSearch(columnFiltered)
    this.setRowData(filtered)
  }

  /**
   * Resolves stable AG Grid row ids for a batch of rows.
   * Preserves the configured id for the first occurrence and assigns
   * synthetic suffixes for later duplicates so the grid can still render them.
   */
  protected ensureGridRowIds(rows: TEntity[]): void {
    rows.forEach(row => {
      if (this._resolvedGridRowIds.has(row)) {
        return
      }

      const configuredRowId = this._resolveConfiguredRowId(row)
      const occurrence = this._gridRowIdCounts.get(configuredRowId) ?? 0
      const resolvedRowId =
        occurrence === 0
          ? configuredRowId
          : `${configuredRowId}__duplicate_${occurrence}`

      if (occurrence >= 1) {
        this._recordDuplicateGridRowId(configuredRowId)
      }

      this._resolvedGridRowIds.set(row, resolvedRowId)
      this._gridRowIdCounts.set(configuredRowId, occurrence + 1)
    })
  }

  /**
   * Clears the synthetic row-id bookkeeping so a fresh dataset can be
   * resolved from scratch after cache or source-data resets.
   */
  protected resetGridRowIdState(): void {
    this._flushDuplicateGridRowIdWarnings()
    this._resolvedGridRowIds = new WeakMap()
    this._gridRowIdCounts.clear()
  }

  @action
  protected setRowData(data: TEntity[]): void {
    if (this.rowModelType !== 'clientSide') {
      this.logger.warn(
        'setRowData should only be used with clientSide row model'
      )
      return
    }
    this.ensureGridRowIds(data)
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
   * Records a duplicate configured row id so duplicate warnings can be emitted
   * once per fetch burst instead of once per duplicate row.
   */
  private _recordDuplicateGridRowId(configuredRowId: string): void {
    const duplicateCount =
      (this._pendingDuplicateRowIdWarnings.get(configuredRowId) ?? 0) + 1

    this._pendingDuplicateRowIdWarnings.set(configuredRowId, duplicateCount)
    this._queueDuplicateGridRowIdWarning()
  }

  /**
   * Debounces duplicate row-id warnings so a single log entry can describe the
   * full set of duplicate ids discovered while resolving a page of rows.
   */
  private _queueDuplicateGridRowIdWarning(): void {
    if (this._duplicateRowIdWarningTimer) {
      clearTimeout(this._duplicateRowIdWarningTimer)
    }

    this._duplicateRowIdWarningTimer = setTimeout(() => {
      this._flushDuplicateGridRowIdWarnings()
    }, this._duplicateRowIdWarningDebounceMs)
  }

  /**
   * Emits the batched duplicate row-id warning and clears the pending batch.
   */
  private _flushDuplicateGridRowIdWarnings(): void {
    if (this._duplicateRowIdWarningTimer) {
      clearTimeout(this._duplicateRowIdWarningTimer)
      this._duplicateRowIdWarningTimer = null
    }

    if (this._pendingDuplicateRowIdWarnings.size === 0) {
      return
    }

    const duplicateRowIds = Array.from(
      this._pendingDuplicateRowIdWarnings.entries()
    ).map(([configuredRowId, duplicateCount]) => ({
      configuredRowId,
      duplicateCount,
      totalOccurrences: duplicateCount + 1,
      fallbackPattern: `${configuredRowId}__duplicate_n`
    }))

    const totalDuplicateRows = duplicateRowIds.reduce(
      (sum, entry) => sum + entry.duplicateCount,
      0
    )

    this.logger.warn('Duplicate AG Grid row ids detected; using fallback ids', {
      gridName: this.gridName,
      duplicateRowIds,
      uniqueConfiguredRowIds: duplicateRowIds.length,
      totalDuplicateRows
    })

    this._pendingDuplicateRowIdWarnings.clear()
  }

  /**
   * Resolves the configured row id and falls back to a grid-scoped sentinel
   * when the configured callback returns a blank value.
   */
  private _resolveConfiguredRowId(row: TEntity): string {
    const configuredRowId = this._options.getRowId({ data: row }).trim()

    return configuredRowId.length > 0
      ? configuredRowId
      : `${this.gridName}__missing-row-id`
  }

  /**
   * Private Methods
   */

  /**
   * Checks if the store has any sort or selected filter state relevant to URL sync.
   * Used to determine if URL should be updated from the current store state.
   *
   * Returns true if there are selected filters with values or a sort model
   */
  private _hasUrlManagedState(): boolean {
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
   * Loads persisted grid preferences from the user preference store.
   * Called during initialization to restore saved filter visibility, sort,
   * and column settings.
   */
  private async _loadStateAsync(): Promise<void> {
    try {
      const persistedState = await this.userPreferenceStore.getDataGridState()
      this._preferenceLoadFailed = false

      if (!persistedState) {
        return
      }

      this._applyPersistedPreferenceState(persistedState)
    } catch (error) {
      // The user's saved state may still exist server-side; it just could not
      // be fetched. Suppress storage saves for the rest of this store's
      // lifetime so the defaults now on screen never overwrite it.
      this._preferenceLoadFailed = true
      this.logger.error('Error loading grid preferences:', error)
    }
  }

  /**
   * Applies persisted grid preferences to observables.
   * Separated into its own action method for proper MobX reactivity
   */
  @action
  private _applyPersistedPreferenceState(
    persistedState: PersistedDataGridState<TSortableColumnId, TColumnId>
  ): void {
    // columnState: Always load from storage to remember column preferences.
    if (persistedState.columnState) {
      this._setColumnState(persistedState.columnState)
    }

    // columnOrder: Always load from storage to remember column order.
    if (persistedState.columnOrder) {
      this._setColumnOrder(persistedState.columnOrder)
    }

    // isColumnsPanelOpen: Always load from storage to remember panel state.
    if (persistedState.isColumnsPanelOpen !== undefined) {
      this._setIsColumnsPanelOpen(persistedState.isColumnsPanelOpen)
    }

    // Only load sortModel from storage if URL doesn't have meaningful data.
    // This ensures URL state takes precedence over stored preferences.
    if (!this._urlStateHasMeaningfulData) {
      if (persistedState.sortModel) {
        this._setSortModel(persistedState.sortModel)
      }

      // Update URL with the loaded state (but don't save back to storage).
      // This ensures the URL reflects the current sort state.
      if (this._options.urlFilterPersistence && persistedState.sortModel) {
        this._saveState(false)
      }

      // Mark that we're using non-default state if a stored sort is applied.
      if (persistedState.sortModel) {
        this._setIsUsingNonDefaultState(true)
      }
    }
  }

  /**
   * Performs the actual save operation for grid state.
   * - URL persistence: selectedFilters and sortModel (for shareability)
   * - Storage persistence: sort, columns, and panel state
   *   (selected filter values remain runtime/URL-only)
   * - When both are configured, both are used for their respective purposes
   *
   * Pass saveToStorage: false to only update the URL during initialization.
   *
   * Note: This is called as fire-and-forget (not awaited) to avoid blocking UI updates.
   * Errors are caught and logged internally.
   */
  private async _performSaveState(
    saveToStorage: boolean = true
  ): Promise<void> {
    const state = this._getPersistedPreferenceState()

    // Storage-based persistence: Only save if requested (skip during initialization)
    if (saveToStorage) {
      // Never save over preferences that failed to load: the in-memory state
      // is defaults, not what the user last persisted.
      if (this._preferenceLoadFailed) {
        this.logger.warn(
          'Skipping grid preference save: persisted preferences failed to load this session, so saving would overwrite them with defaults.'
        )
        return
      }

      try {
        await this.userPreferenceStore.saveDataGridState(state)
      } catch (error) {
        this.logger.error('Error saving grid preferences:', error)
      }
    }
  }

  /**
   * Sets the sort model directly without triggering saves
   * Used during initialization when we want to set the model but not persist it yet
   */
  @action
  private _setSortModel(
    sortModel: { colId: TSortableColumnId; sort: 'asc' | 'desc' } | undefined,
    // Whether this is the grid's own sort (a user sort, preference load, or
    // column-state restore) versus one applied transiently from the URL. Own
    // sorts are remembered so they can be restored on a sort-less URL.
    isOwnSort = true
  ): void {
    this.$sortModel = sortModel
    if (isOwnSort) {
      this._ownSortModel = sortModel
    }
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

    if (this.rowModelType === 'serverSide') {
      this.resetGridRowIdState()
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

    if (this.rowModelType === 'serverSide') {
      this.resetGridRowIdState()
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
