import { afterEach, describe, expect, it, vi } from 'vitest'
import { BaseDataGridStore } from './BaseDataGridStore'

class TestBaseDataGridStore extends BaseDataGridStore<Record<string, unknown>> {
  private _resetGridRowIdStateCallCount?: number

  protected async fetchRows(
    _startRow: number,
    _pageSize: number
  ): Promise<{ rows: Record<string, unknown>[]; totalRows: number }> {
    return { rows: [], totalRows: 0 }
  }

  protected override resetGridRowIdState(): void {
    super.resetGridRowIdState()
    this._resetGridRowIdStateCallCount =
      (this._resetGridRowIdStateCallCount ?? 0) + 1
  }

  get resetGridRowIdStateCallCount(): number {
    return this._resetGridRowIdStateCallCount ?? 0
  }

  static exposeResolveRowCountForServerSideBlock(args: {
    startRow: number
    rowsLength: number
    estimatedTotalRows: number
    contiguousLoadedRows: number
  }): number {
    return TestBaseDataGridStore.resolveRowCountForServerSideBlock(args)
  }

  static exposeCalculateTotalRows(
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
    return TestBaseDataGridStore.calculateTotalRows(
      paginationMetadata,
      actualRowCount
    )
  }

  static exposeIsSparseFirstPageCompactionCandidate(args: {
    isFirstPage: boolean
    pageSize: number
    rowsLength: number
    totalRows: number
  }): boolean {
    return TestBaseDataGridStore.isSparseFirstPageCompactionCandidate(args)
  }

  static exposeShouldCompactSparseFirstPage(args: {
    isFirstPage: boolean
    pageSize: number
    rowsLength: number
    totalRows: number
    probeRowsLength: number
  }): boolean {
    return TestBaseDataGridStore.shouldCompactSparseFirstPage(args)
  }

  static exposeFetchListParamsRows<TRow>(args: {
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
    const instance: TestBaseDataGridStore = Object.create(
      TestBaseDataGridStore.prototype
    )

    return instance.fetchListParamsRows(args)
  }

  static createRowIdTestInstance(args?: {
    gridName?: string
    getRowId?: (params: { data: Record<string, unknown> }) => string
  }): {
    store: TestBaseDataGridStore
    warnLogger: ReturnType<typeof vi.fn>
  } {
    const rawInstance = Object.create(TestBaseDataGridStore.prototype)
    const instance: TestBaseDataGridStore = rawInstance
    const warnLogger = vi.fn()
    const mutableInstance: {
      rootStore: {
        environment: {
          logger: {
            warn: ReturnType<typeof vi.fn>
          }
        }
      }
      _options: {
        gridName: string
        getRowId: (params: { data: Record<string, unknown> }) => string
      }
      _pageCache: Map<
        string,
        { rows: Record<string, unknown>[]; totalRows: number }
      >
      _resolvedGridRowIds: WeakMap<Record<string, unknown>, string>
      _gridRowIdCounts: Map<string, number>
      _pendingDuplicateRowIdWarnings: Map<string, number>
      _duplicateRowIdWarningTimer: NodeJS.Timeout | null
      _duplicateRowIdWarningDebounceMs: number
      _saveState: ReturnType<typeof vi.fn>
      _gridGetRowId: (params: { data: Record<string, unknown> }) => string
      _contiguousLoadedRowCount: number
    } = rawInstance

    mutableInstance.rootStore = {
      environment: {
        logger: {
          warn: warnLogger
        }
      }
    }

    mutableInstance._options = {
      gridName: args?.gridName ?? 'testGrid',
      getRowId:
        args?.getRowId ??
        ((params: { data: Record<string, unknown> }) =>
          String(params.data.id ?? ''))
    }
    mutableInstance._pageCache = new Map()
    mutableInstance._resolvedGridRowIds = new WeakMap()
    mutableInstance._gridRowIdCounts = new Map()
    mutableInstance._pendingDuplicateRowIdWarnings = new Map()
    mutableInstance._duplicateRowIdWarningTimer = null
    mutableInstance._duplicateRowIdWarningDebounceMs = 50
    mutableInstance._saveState = vi.fn()
    mutableInstance._gridGetRowId = (params: {
      data: Record<string, unknown>
    }) => {
      const resolvedRowId = mutableInstance._resolvedGridRowIds.get(params.data)

      if (resolvedRowId) {
        return resolvedRowId
      }

      const configuredRowId = mutableInstance._options.getRowId({
        data: params.data
      })
      const trimmedRowId = configuredRowId.trim()

      return trimmedRowId.length > 0
        ? trimmedRowId
        : `${mutableInstance._options.gridName}__missing-row-id`
    }
    mutableInstance._contiguousLoadedRowCount = 0

    return {
      store: instance,
      warnLogger
    }
  }

  static createSearchPlaceholderTestInstance(args?: {
    searchPlaceholder?: string
    translate?: ReturnType<typeof vi.fn>
  }): {
    store: TestBaseDataGridStore
    translate: ReturnType<typeof vi.fn>
  } {
    const rawInstance = Object.create(TestBaseDataGridStore.prototype)
    const instance: TestBaseDataGridStore = rawInstance
    const translate =
      args?.translate ?? vi.fn((translationKey: string) => translationKey)
    const mutableInstance: {
      rootStore: {
        i18nHelpers: {
          t: ReturnType<typeof vi.fn>
        }
      }
      _options: {
        searchPlaceholder?: string
      }
    } = rawInstance

    mutableInstance.rootStore = {
      i18nHelpers: {
        t: translate
      }
    }
    mutableInstance._options = {
      searchPlaceholder: args?.searchPlaceholder
    }

    return {
      store: instance,
      translate
    }
  }

  static createSelectionTestInstance(): TestBaseDataGridStore {
    const rawInstance = Object.create(TestBaseDataGridStore.prototype)
    const mutableInstance: {
      $selectedRows: Record<string, unknown>[]
      _clearSelectionCallbacks: Set<() => void>
    } = rawInstance
    mutableInstance.$selectedRows = []
    mutableInstance._clearSelectionCallbacks = new Set()
    return rawInstance
  }

  static createResetRecoveryTestInstance(): {
    store: TestBaseDataGridStore
    refreshGrid: ReturnType<typeof vi.fn>
    saveDataGridState: ReturnType<typeof vi.fn>
    updateUrl: ReturnType<typeof vi.fn<(state: unknown) => void>>
    setGridLoaderIsLoading: ReturnType<typeof vi.fn>
  } {
    const rawInstance = Object.create(TestBaseDataGridStore.prototype)
    const instance: TestBaseDataGridStore = rawInstance
    const refreshGrid = vi.fn()
    const saveDataGridState = vi.fn().mockResolvedValue(undefined)
    // Typed so the mock is directly assignable to applyUrlState's callback
    const updateUrl = vi.fn<(state: unknown) => void>()
    const setGridLoaderIsLoading = vi.fn()
    const mutableInstance: {
      rootStore: {
        environment: {
          logger: {
            debug: ReturnType<typeof vi.fn>
            error: ReturnType<typeof vi.fn>
            log: ReturnType<typeof vi.fn>
            warn: ReturnType<typeof vi.fn>
          }
        }
      }
      _options: {
        gridName: string
        rowModelType: 'serverSide'
        urlFilterPersistence: {
          filterKeyToUrlKey: Record<string, string>
          sortKey: string
        }
      }
      userPreferenceStore: {
        saveDataGridState: ReturnType<typeof vi.fn>
      }
      gridLoader: {
        setIsLoading: ReturnType<typeof vi.fn>
      }
      _refreshCallbacks: Set<() => void>
      _pageCache: Map<
        string,
        { rows: Record<string, unknown>[]; totalRows: number }
      >
      _resolvedGridRowIds: WeakMap<Record<string, unknown>, string>
      _gridRowIdCounts: Map<string, number>
      _pendingDuplicateRowIdWarnings: Map<string, number>
      _duplicateRowIdWarningTimer: NodeJS.Timeout | null
      _searchDebounceTimer: NodeJS.Timeout | null
      _filterDebounceTimer: NodeJS.Timeout | null
      _saveStateDebounceTimer: NodeJS.Timeout | null
      _saveStateDebounceMs: number
      _urlUpdateDebounceTimer: NodeJS.Timeout | null
      _urlUpdateDebounceMs: number
      _updateUrlCallback: ReturnType<typeof vi.fn<(state: unknown) => void>>
      _contiguousLoadedRowCount: number
      _resetGridRowIdStateCallCount: number
      _urlStateHasMeaningfulData: boolean
      $selectedFilters: Record<string, string[]>
      $selectedDateRangeIds: Record<string, string>
      $searchInput: string
      $sortModel:
        | {
            colId: string
            sort: 'asc' | 'desc'
          }
        | undefined
      $error: Error | null
      $isUsingNonDefaultState: boolean
      $fetchCount: number
      $columnState: undefined
      $columnOrder: undefined
      $isColumnsPanelOpen: boolean
      $isApplyingInitialColumnState: boolean
      $isInitializing: boolean
    } = rawInstance

    mutableInstance.rootStore = {
      environment: {
        logger: {
          debug: vi.fn(),
          error: vi.fn(),
          log: vi.fn(),
          warn: vi.fn()
        }
      }
    }
    mutableInstance._options = {
      gridName: 'testGrid',
      rowModelType: 'serverSide',
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          status: 'statuses'
        },
        sortKey: 'sort'
      }
    }
    mutableInstance.userPreferenceStore = {
      saveDataGridState
    }
    mutableInstance.gridLoader = {
      setIsLoading: setGridLoaderIsLoading
    }
    mutableInstance._refreshCallbacks = new Set([refreshGrid])
    mutableInstance._pageCache = new Map([
      ['bad-state', { rows: [{ id: 'row-1' }], totalRows: 1 }]
    ])
    mutableInstance._resolvedGridRowIds = new WeakMap()
    mutableInstance._gridRowIdCounts = new Map()
    mutableInstance._pendingDuplicateRowIdWarnings = new Map()
    mutableInstance._duplicateRowIdWarningTimer = null
    mutableInstance._searchDebounceTimer = null
    mutableInstance._filterDebounceTimer = null
    mutableInstance._saveStateDebounceTimer = null
    mutableInstance._saveStateDebounceMs = 500
    mutableInstance._urlUpdateDebounceTimer = null
    mutableInstance._urlUpdateDebounceMs = 50
    mutableInstance._updateUrlCallback = updateUrl
    mutableInstance._contiguousLoadedRowCount = 0
    mutableInstance._resetGridRowIdStateCallCount = 0
    mutableInstance._urlStateHasMeaningfulData = true
    mutableInstance.$selectedFilters = {
      status: ['denied']
    }
    mutableInstance.$selectedDateRangeIds = {
      status: 'custom'
    }
    mutableInstance.$searchInput = 'broken sort'
    mutableInstance.$sortModel = {
      colId: 'patientName',
      sort: 'asc'
    }
    mutableInstance.$error = new Error('Unsupported sort field')
    mutableInstance.$isUsingNonDefaultState = true
    mutableInstance.$fetchCount = 0
    mutableInstance.$columnState = undefined
    mutableInstance.$columnOrder = undefined
    mutableInstance.$isColumnsPanelOpen = false
    mutableInstance.$isApplyingInitialColumnState = false
    mutableInstance.$isInitializing = false

    return {
      store: instance,
      refreshGrid,
      saveDataGridState,
      updateUrl,
      setGridLoaderIsLoading
    }
  }

  static createApplyUrlStateTestInstance(): {
    store: TestBaseDataGridStore
    saveState: ReturnType<typeof vi.fn<(reset: boolean) => void>>
    updateUrl: ReturnType<typeof vi.fn<(state: unknown) => void>>
  } {
    const rawInstance = Object.create(TestBaseDataGridStore.prototype)
    const instance: TestBaseDataGridStore = rawInstance
    const saveState = vi.fn<(reset: boolean) => void>()
    const updateUrl = vi.fn<(state: unknown) => void>()
    const mutableInstance: {
      _options: {
        urlFilterPersistence: {
          filterKeyToUrlKey: Record<string, string>
          sortKey: string
        }
      }
      _saveState: ReturnType<typeof vi.fn<(reset: boolean) => void>>
      _updateUrlCallback: ReturnType<typeof vi.fn<(state: unknown) => void>>
      _hasAppliedUrlState: boolean
      _urlStateHasMeaningfulData: boolean
      $selectedFilters: Record<string, string[]>
      $selectedDateRangeIds: Record<string, string>
      $sortModel:
        | {
            colId: string
            sort: 'asc' | 'desc'
          }
        | undefined
      $isInitialized: boolean
      $isInitialMountComplete: boolean
    } = rawInstance

    mutableInstance._options = {
      urlFilterPersistence: {
        filterKeyToUrlKey: {},
        sortKey: 'sort'
      }
    }
    mutableInstance._saveState = saveState
    mutableInstance._updateUrlCallback = updateUrl
    mutableInstance._hasAppliedUrlState = false
    mutableInstance._urlStateHasMeaningfulData = false
    mutableInstance.$selectedFilters = {}
    mutableInstance.$selectedDateRangeIds = {}
    mutableInstance.$sortModel = {
      colId: 'patientName',
      sort: 'asc'
    }
    mutableInstance.$isInitialized = true
    mutableInstance.$isInitialMountComplete = true

    return {
      store: instance,
      saveState,
      updateUrl
    }
  }

  static createPreferenceLoadTestInstance(): {
    store: TestBaseDataGridStore
    getDataGridState: ReturnType<typeof vi.fn>
    saveDataGridState: ReturnType<typeof vi.fn>
    loggerWarn: ReturnType<typeof vi.fn>
  } {
    const rawInstance = Object.create(TestBaseDataGridStore.prototype)
    const instance: TestBaseDataGridStore = rawInstance
    const getDataGridState = vi.fn()
    const saveDataGridState = vi.fn().mockResolvedValue(undefined)
    const loggerWarn = vi.fn()
    const mutableInstance: {
      rootStore: {
        environment: {
          logger: {
            error: ReturnType<typeof vi.fn>
            warn: ReturnType<typeof vi.fn>
          }
        }
      }
      userPreferenceStore: {
        getDataGridState: ReturnType<typeof vi.fn>
        saveDataGridState: ReturnType<typeof vi.fn>
      }
      _preferenceLoadFailed: boolean
      $sortModel: undefined
      $columnState: undefined
      $columnOrder: undefined
      $isColumnsPanelOpen: boolean
    } = rawInstance

    mutableInstance.rootStore = {
      environment: {
        logger: {
          error: vi.fn(),
          warn: loggerWarn
        }
      }
    }
    mutableInstance.userPreferenceStore = {
      getDataGridState,
      saveDataGridState
    }
    mutableInstance._preferenceLoadFailed = false
    mutableInstance.$sortModel = undefined
    mutableInstance.$columnState = undefined
    mutableInstance.$columnOrder = undefined
    mutableInstance.$isColumnsPanelOpen = false

    return { store: instance, getDataGridState, saveDataGridState, loggerWarn }
  }

  async exposeLoadStateAsync(): Promise<void> {
    const loadStateAsync: () => Promise<void> = Reflect.get(
      this,
      '_loadStateAsync'
    )

    await loadStateAsync.call(this)
  }

  async exposePerformSaveState(saveToStorage: boolean): Promise<void> {
    const performSaveState: (saveToStorage: boolean) => Promise<void> =
      Reflect.get(this, '_performSaveState')

    await performSaveState.call(this, saveToStorage)
  }

  exposeEnsureGridRowIds(rows: Record<string, unknown>[]): void {
    this.ensureGridRowIds(rows)
  }

  exposeApplyServerSideSortModel(colId: string, sort: 'asc' | 'desc'): void {
    const updateSortModel: (colId: string, sort: 'asc' | 'desc') => void =
      Reflect.get(this, '_updateSortModel')

    updateSortModel.call(this, colId, sort)
  }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('BaseDataGridStore.searchPlaceholder', () => {
  it('is undefined when omitted, so the search field renders no tooltip/info button', () => {
    const translate = vi.fn((translationKey: string) => translationKey)
    const { store } = TestBaseDataGridStore.createSearchPlaceholderTestInstance(
      {
        translate
      }
    )

    expect(store.searchPlaceholder).toBeUndefined()
    expect(translate).not.toHaveBeenCalled()
  })

  it('preserves an explicit custom placeholder when provided', () => {
    const translate = vi.fn((translationKey: string) => translationKey)
    const { store } = TestBaseDataGridStore.createSearchPlaceholderTestInstance(
      {
        searchPlaceholder: 'Search claims',
        translate
      }
    )

    expect(store.searchPlaceholder).toBe('Search claims')
    expect(translate).not.toHaveBeenCalled()
  })
})

describe('BaseDataGridStore.resolveRowCountForServerSideBlock', () => {
  it('returns 0 when first page is empty', () => {
    const rowCount =
      TestBaseDataGridStore.exposeResolveRowCountForServerSideBlock({
        startRow: 0,
        rowsLength: 0,
        estimatedTotalRows: 25,
        contiguousLoadedRows: 0
      })

    expect(rowCount).toBe(0)
  })

  it('preserves already traversed rows for empty non-first page', () => {
    const rowCount =
      TestBaseDataGridStore.exposeResolveRowCountForServerSideBlock({
        startRow: 50,
        rowsLength: 0,
        estimatedTotalRows: 0,
        contiguousLoadedRows: 16
      })

    expect(rowCount).toBe(16)
  })

  it('never returns less than requested range for non-empty page', () => {
    const rowCount =
      TestBaseDataGridStore.exposeResolveRowCountForServerSideBlock({
        startRow: 100,
        rowsLength: 20,
        estimatedTotalRows: 17,
        contiguousLoadedRows: 80
      })

    expect(rowCount).toBe(120)
  })

  it('keeps higher estimated total when available', () => {
    const rowCount =
      TestBaseDataGridStore.exposeResolveRowCountForServerSideBlock({
        startRow: 50,
        rowsLength: 10,
        estimatedTotalRows: 300,
        contiguousLoadedRows: 45
      })

    expect(rowCount).toBe(300)
  })

  it('does not clamp when empty block starts exactly at contiguous boundary', () => {
    const rowCount =
      TestBaseDataGridStore.exposeResolveRowCountForServerSideBlock({
        startRow: 50,
        rowsLength: 0,
        estimatedTotalRows: 0,
        contiguousLoadedRows: 50
      })

    expect(rowCount).toBe(50)
  })
})

describe('BaseDataGridStore.calculateTotalRows', () => {
  it('keeps backend offset totals stable when the current page has filtered rows', () => {
    const totalRows = TestBaseDataGridStore.exposeCalculateTotalRows(
      {
        type: 'offset',
        total: 837,
        filtering: {
          totalItemsOnPage: 50,
          validItems: 24,
          filteredOut: 26
        }
      },
      24
    )

    expect(totalRows).toBe(837)
  })
})

describe('BaseDataGridStore sparse first-page compaction', () => {
  it('treats sparse first page as a compaction candidate', () => {
    const isCandidate =
      TestBaseDataGridStore.exposeIsSparseFirstPageCompactionCandidate({
        isFirstPage: true,
        pageSize: 50,
        rowsLength: 16,
        totalRows: 120
      })

    expect(isCandidate).toBe(true)
  })

  it('compacts sparse first page when probe page is empty', () => {
    const shouldCompact =
      TestBaseDataGridStore.exposeShouldCompactSparseFirstPage({
        isFirstPage: true,
        pageSize: 50,
        rowsLength: 16,
        totalRows: 120,
        probeRowsLength: 0
      })

    expect(shouldCompact).toBe(true)
  })

  it('does not compact when probe page has rows', () => {
    const shouldCompact =
      TestBaseDataGridStore.exposeShouldCompactSparseFirstPage({
        isFirstPage: true,
        pageSize: 50,
        rowsLength: 16,
        totalRows: 120,
        probeRowsLength: 8
      })

    expect(shouldCompact).toBe(false)
  })

  it('does not compact non-first pages', () => {
    const shouldCompact =
      TestBaseDataGridStore.exposeShouldCompactSparseFirstPage({
        isFirstPage: false,
        pageSize: 50,
        rowsLength: 16,
        totalRows: 120,
        probeRowsLength: 0
      })

    expect(shouldCompact).toBe(false)
  })
})

describe('BaseDataGridStore.fetchListParamsRows', () => {
  it('auto-advances through leading empty pages and compacts exhausted total', async () => {
    const requests: number[] = []
    const responsesByStartRow = new Map<
      number,
      {
        rowsLength: number
        paginationMetadata: {
          type: string
          hasMore: boolean
          total: number
          filtering?: {
            totalItemsOnPage: number
            validItems: number
            filteredOut: number
          }
        }
      }
    >([
      [
        0,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 180,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 0,
              filteredOut: 50
            }
          }
        }
      ],
      [
        50,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 180,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 0,
              filteredOut: 50
            }
          }
        }
      ],
      [
        100,
        {
          rowsLength: 24,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 180,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 24,
              filteredOut: 26
            }
          }
        }
      ],
      [
        150,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: false,
            total: 180,
            filtering: {
              totalItemsOnPage: 30,
              validItems: 0,
              filteredOut: 30
            }
          }
        }
      ]
    ])

    const result = await TestBaseDataGridStore.exposeFetchListParamsRows({
      startRow: 0,
      pageSize: 50,
      fetchPage: async pageStartRow => {
        requests.push(pageStartRow)
        const response = responsesByStartRow.get(pageStartRow)
        if (!response) {
          throw new Error(`Missing mock response for start row ${pageStartRow}`)
        }

        return {
          rows: Array.from({ length: response.rowsLength }, (_, index) => ({
            id: `${pageStartRow}-${index}`
          })),
          paginationMetadata: response.paginationMetadata
        }
      }
    })

    expect(requests).toEqual([0, 50, 100, 150])
    expect(result.rows).toHaveLength(24)
    expect(result.totalRows).toBe(24)
  })

  it('bridges middle-page gaps and compacts when trailing pages are exhausted', async () => {
    const requests: number[] = []
    const responsesByStartRow = new Map<
      number,
      {
        rowsLength: number
        paginationMetadata: {
          type: string
          hasMore: boolean
          total: number
          filtering?: {
            totalItemsOnPage: number
            validItems: number
            filteredOut: number
          }
        }
      }
    >([
      [
        100,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 340,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 0,
              filteredOut: 50
            }
          }
        }
      ],
      [
        150,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 340,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 0,
              filteredOut: 50
            }
          }
        }
      ],
      [
        200,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 340,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 0,
              filteredOut: 50
            }
          }
        }
      ],
      [
        250,
        {
          rowsLength: 24,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 340,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 24,
              filteredOut: 26
            }
          }
        }
      ],
      [
        300,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: false,
            total: 340,
            filtering: {
              totalItemsOnPage: 40,
              validItems: 0,
              filteredOut: 40
            }
          }
        }
      ]
    ])

    const result = await TestBaseDataGridStore.exposeFetchListParamsRows({
      startRow: 100,
      pageSize: 50,
      fetchPage: async pageStartRow => {
        requests.push(pageStartRow)
        const response = responsesByStartRow.get(pageStartRow)
        if (!response) {
          throw new Error(`Missing mock response for start row ${pageStartRow}`)
        }

        return {
          rows: Array.from({ length: response.rowsLength }, (_, index) => ({
            id: `${pageStartRow}-${index}`
          })),
          paginationMetadata: response.paginationMetadata
        }
      }
    })

    expect(requests).toEqual([100, 150, 200, 250, 300])
    expect(result.rows).toHaveLength(24)
    expect(result.totalRows).toBe(124)
  })
})

describe('BaseDataGridStore grid row id fallback', () => {
  it('batches duplicate row-id warnings across a fetch burst', () => {
    vi.useFakeTimers()

    const { store, warnLogger } =
      TestBaseDataGridStore.createRowIdTestInstance()
    const firstRows: Record<string, unknown>[] = [
      { id: 'duplicate-id' },
      { id: 'duplicate-id' },
      { id: 'other-duplicate-id' },
      { id: 'other-duplicate-id' },
      { id: 'unique-id' }
    ]
    const secondRows: Record<string, unknown>[] = [{ id: 'duplicate-id' }]

    store.exposeEnsureGridRowIds(firstRows)
    store.exposeEnsureGridRowIds(secondRows)

    expect(firstRows.map(row => store.getRowId({ data: row }))).toEqual([
      'duplicate-id',
      'duplicate-id__duplicate_1',
      'other-duplicate-id',
      'other-duplicate-id__duplicate_1',
      'unique-id'
    ])
    expect(secondRows.map(row => store.getRowId({ data: row }))).toEqual([
      'duplicate-id__duplicate_2'
    ])
    expect(warnLogger).not.toHaveBeenCalled()

    vi.runOnlyPendingTimers()

    expect(warnLogger).toHaveBeenCalledWith(
      'Duplicate AG Grid row ids detected; using fallback ids',
      {
        gridName: 'testGrid',
        duplicateRowIds: [
          {
            configuredRowId: 'duplicate-id',
            duplicateCount: 2,
            totalOccurrences: 3,
            fallbackPattern: 'duplicate-id__duplicate_n'
          },
          {
            configuredRowId: 'other-duplicate-id',
            duplicateCount: 1,
            totalOccurrences: 2,
            fallbackPattern: 'other-duplicate-id__duplicate_n'
          }
        ],
        uniqueConfiguredRowIds: 2,
        totalDuplicateRows: 3
      }
    )
  })

  it('flushes the current duplicate batch before resetting page cache state', () => {
    vi.useFakeTimers()

    const { store, warnLogger } =
      TestBaseDataGridStore.createRowIdTestInstance()
    const firstRows: Record<string, unknown>[] = [
      { id: 'duplicate-id' },
      { id: 'duplicate-id' }
    ]

    store.exposeEnsureGridRowIds(firstRows)
    expect(store.getRowId({ data: firstRows[1] })).toBe(
      'duplicate-id__duplicate_1'
    )
    expect(warnLogger).not.toHaveBeenCalled()

    store.clearPageCache()

    expect(warnLogger).toHaveBeenCalledWith(
      'Duplicate AG Grid row ids detected; using fallback ids',
      {
        gridName: 'testGrid',
        duplicateRowIds: [
          {
            configuredRowId: 'duplicate-id',
            duplicateCount: 1,
            totalOccurrences: 2,
            fallbackPattern: 'duplicate-id__duplicate_n'
          }
        ],
        uniqueConfiguredRowIds: 1,
        totalDuplicateRows: 1
      }
    )

    const nextRows: Record<string, unknown>[] = [
      { id: 'duplicate-id' },
      { id: 'duplicate-id' }
    ]

    store.exposeEnsureGridRowIds(nextRows)
    vi.runOnlyPendingTimers()

    expect(nextRows.map(row => store.getRowId({ data: row }))).toEqual([
      'duplicate-id',
      'duplicate-id__duplicate_1'
    ])
    expect(warnLogger).toHaveBeenCalledTimes(2)
  })

  it('falls back to a grid-scoped synthetic id when the configured row id is blank', () => {
    vi.useFakeTimers()

    const { store, warnLogger } = TestBaseDataGridStore.createRowIdTestInstance(
      {
        gridName: 'claimFlowV2Services',
        getRowId: () => ' '
      }
    )
    const rows: Record<string, unknown>[] = [{}, {}]

    store.exposeEnsureGridRowIds(rows)

    expect(rows.map(row => store.getRowId({ data: row }))).toEqual([
      'claimFlowV2Services__missing-row-id',
      'claimFlowV2Services__missing-row-id__duplicate_1'
    ])
    expect(warnLogger).not.toHaveBeenCalled()

    vi.runOnlyPendingTimers()

    expect(warnLogger).toHaveBeenCalledWith(
      'Duplicate AG Grid row ids detected; using fallback ids',
      {
        gridName: 'claimFlowV2Services',
        duplicateRowIds: [
          {
            configuredRowId: 'claimFlowV2Services__missing-row-id',
            duplicateCount: 1,
            totalOccurrences: 2,
            fallbackPattern: 'claimFlowV2Services__missing-row-id__duplicate_n'
          }
        ],
        uniqueConfiguredRowIds: 1,
        totalDuplicateRows: 1
      }
    )
  })

  it('resets server-side row-id state when sort changes replace the dataset', () => {
    const { store } = TestBaseDataGridStore.createRowIdTestInstance()
    const firstRows: Record<string, unknown>[] = [
      { id: 'reused-id' },
      { id: 'reused-id' }
    ]

    store.exposeEnsureGridRowIds(firstRows)
    expect(firstRows.map(row => store.getRowId({ data: row }))).toEqual([
      'reused-id',
      'reused-id__duplicate_1'
    ])

    store.exposeApplyServerSideSortModel('id', 'asc')

    const sortedRows: Record<string, unknown>[] = [{ id: 'reused-id' }]
    store.exposeEnsureGridRowIds(sortedRows)

    expect(sortedRows.map(row => store.getRowId({ data: row }))).toEqual([
      'reused-id'
    ])
  })
})

describe('BaseDataGridStore preference load failure', () => {
  it('suppresses storage saves after a failed preference load so defaults never overwrite saved state', async () => {
    const { store, getDataGridState, saveDataGridState, loggerWarn } =
      TestBaseDataGridStore.createPreferenceLoadTestInstance()
    getDataGridState.mockRejectedValue(new Error('HTTP 500'))

    await store.exposeLoadStateAsync()
    await store.exposePerformSaveState(true)

    expect(saveDataGridState).not.toHaveBeenCalled()
    expect(loggerWarn).toHaveBeenCalledTimes(1)
  })

  it('saves normally when no preference exists (null response)', async () => {
    const { store, getDataGridState, saveDataGridState } =
      TestBaseDataGridStore.createPreferenceLoadTestInstance()
    getDataGridState.mockResolvedValue(null)

    await store.exposeLoadStateAsync()
    await store.exposePerformSaveState(true)

    expect(saveDataGridState).toHaveBeenCalledTimes(1)
  })

  it('clears the failure flag when a later load succeeds', async () => {
    const { store, getDataGridState, saveDataGridState } =
      TestBaseDataGridStore.createPreferenceLoadTestInstance()

    getDataGridState.mockRejectedValueOnce(new Error('HTTP 500'))
    await store.exposeLoadStateAsync()

    getDataGridState.mockResolvedValueOnce(null)
    await store.exposeLoadStateAsync()
    await store.exposePerformSaveState(true)

    expect(saveDataGridState).toHaveBeenCalledTimes(1)
  })
})

describe('BaseDataGridStore.resetToDefaultsAndRetry', () => {
  it('writes existing URL-managed state on the first empty applyUrlState call', () => {
    const { store, saveState, updateUrl } =
      TestBaseDataGridStore.createApplyUrlStateTestInstance()

    store.applyUrlState({}, updateUrl)

    expect(saveState).toHaveBeenCalledTimes(1)
    expect(saveState).toHaveBeenCalledWith(false)
  })

  it('restores persisted column state without mutating selectedFilters', () => {
    const { store } = TestBaseDataGridStore.createResetRecoveryTestInstance()
    const applyPersistedPreferenceState: (state: {
      isColumnsPanelOpen: boolean
    }) => void = Reflect.get(store, '_applyPersistedPreferenceState')

    applyPersistedPreferenceState.call(store, {
      isColumnsPanelOpen: true
    })

    expect(store.isColumnsPanelOpen).toBe(true)
    // Selected filters are URL state, never sourced from persisted preferences.
    expect(store.selectedFilters).toEqual({ status: ['denied'] })
  })

  it('immediately overwrites stale URL and saved state before retrying', async () => {
    vi.useFakeTimers()

    const {
      store,
      refreshGrid,
      saveDataGridState,
      updateUrl,
      setGridLoaderIsLoading
    } = TestBaseDataGridStore.createResetRecoveryTestInstance()
    const saveState: (saveToStorage?: boolean) => void = Reflect.get(
      store,
      '_saveState'
    )

    saveState.call(store, true)

    await store.resetToDefaultsAndRetry()
    await Promise.resolve()

    expect(store.selectedFilters).toEqual({})
    expect(store.selectedDateRangeIds).toEqual({})
    expect(store.searchInput).toBe('')
    expect(store.sortModel).toBeUndefined()
    expect(store.error).toBeNull()
    expect(store.fetchCount).toBe(0)
    expect(store.isUsingNonDefaultState).toBe(false)
    expect(setGridLoaderIsLoading).toHaveBeenCalledWith(true)
    expect(refreshGrid).toHaveBeenCalledTimes(1)
    expect(store.resetGridRowIdStateCallCount).toBe(1)

    expect(updateUrl).toHaveBeenCalledTimes(1)
    expect(updateUrl).toHaveBeenCalledWith({
      columnOrder: undefined,
      columnState: undefined,
      selectedFilters: {},
      sortModel: undefined
    })

    expect(saveDataGridState).toHaveBeenCalledTimes(1)
    expect(saveDataGridState).toHaveBeenCalledWith({
      columnOrder: undefined,
      columnState: undefined,
      isColumnsPanelOpen: false,
      sortModel: undefined
    })

    vi.runAllTimers()
    await Promise.resolve()

    expect(updateUrl).toHaveBeenCalledTimes(1)
    expect(saveDataGridState).toHaveBeenCalledTimes(1)
  })
})

describe('BaseDataGridStore filter changes do not touch user preferences', () => {
  // Regression: applying a filter used to force the filter visible, and that
  // visibility was part of the persisted preference, so every filter change
  // wrote a preference the user never asked to change.
  it('does not write user preferences when a filter selection arrives from the URL', async () => {
    vi.useFakeTimers()

    const { store, updateUrl, saveDataGridState } =
      TestBaseDataGridStore.createResetRecoveryTestInstance()

    const mutableOptions: {
      filterConfigs: unknown[]
      filterPreferenceName?: string
    } = Reflect.get(store, '_options')
    mutableOptions.filterConfigs = []
    mutableOptions.filterPreferenceName =
      'grid-filter-state-claim-flow-v2-claims'

    store.applyUrlState({ statuses: ['denied'] }, updateUrl)

    vi.runAllTimers()
    await Promise.resolve()

    expect(store.selectedFilters).toEqual({ status: ['denied'] })
    expect(saveDataGridState).not.toHaveBeenCalled()
  })

  it('does not write user preferences when the user selects a filter value', async () => {
    vi.useFakeTimers()

    const { store, saveDataGridState } =
      TestBaseDataGridStore.createResetRecoveryTestInstance()

    store.setSelectedFilterValues('status', ['pending'])

    vi.runAllTimers()
    await Promise.resolve()

    expect(store.selectedFilters).toEqual({ status: ['pending'] })
    expect(saveDataGridState).not.toHaveBeenCalled()
  })

  it('does not write user preferences when the user clears all filters', async () => {
    vi.useFakeTimers()

    const { store, saveDataGridState } =
      TestBaseDataGridStore.createResetRecoveryTestInstance()

    store.clearAllFilters()

    vi.runAllTimers()
    await Promise.resolve()

    expect(store.selectedFilters).toEqual({})
    expect(saveDataGridState).not.toHaveBeenCalled()
  })
})

describe('BaseDataGridStore.selection', () => {
  it('starts with no selection', () => {
    const store = TestBaseDataGridStore.createSelectionTestInstance()
    expect(store.hasSelectedRows).toBe(false)
    expect(store.selectedRowCount).toBe(0)
    expect(store.selectedRows).toEqual([])
  })

  it('setSelectedRows replaces the cached selection', () => {
    const store = TestBaseDataGridStore.createSelectionTestInstance()
    store.setSelectedRows([{ id: 'a' }, { id: 'b' }])
    expect(store.selectedRowCount).toBe(2)
    expect(store.hasSelectedRows).toBe(true)

    store.setSelectedRows([{ id: 'c' }])
    expect(store.selectedRows).toEqual([{ id: 'c' }])
  })

  it('clearSelection empties rows and runs registered callbacks', () => {
    const store = TestBaseDataGridStore.createSelectionTestInstance()
    const clearGrid = vi.fn()
    store.addClearSelectionCallback(clearGrid)
    store.setSelectedRows([{ id: 'a' }])

    store.clearSelection()

    expect(store.selectedRows).toEqual([])
    expect(store.hasSelectedRows).toBe(false)
    expect(clearGrid).toHaveBeenCalledTimes(1)
  })

  it('stops invoking a clear-selection callback after its cleanup runs', () => {
    const store = TestBaseDataGridStore.createSelectionTestInstance()
    const clearGrid = vi.fn()
    const cleanup = store.addClearSelectionCallback(clearGrid)

    store.clearSelection()
    expect(clearGrid).toHaveBeenCalledTimes(1)

    cleanup()
    store.clearSelection()
    expect(clearGrid).toHaveBeenCalledTimes(1)
  })
})
