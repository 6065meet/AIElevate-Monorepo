import type {
  ColDef,
  Column,
  ColumnEventType,
  ColumnPinnedEvent,
  ColumnState,
  GridSizeChangedEvent,
  ProcessUnpinnedColumnsParams,
  SortChangedEvent
} from 'ag-grid-community'
import { describe, expect, it, vi } from 'vitest'
import type { ColumnStatePreference } from '@/library-common-resources/types/dataGridState'
import { BaseDataGridStore } from '@/src/stores/GridStore'
import {
  type DataGridHandlerParams,
  extractColumnStatePreferences,
  handleColumnPinned,
  handleGridSizeChanged,
  handleSortChanged,
  handleTableEvent,
  resolveRowSelection,
  selectViewportUnpinColumns
} from './DataGrid.handlers'

describe('resolveRowSelection', () => {
  it('expands "multiple" into a multiRow config with select-all', () => {
    expect(resolveRowSelection('multiple')).toEqual({
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true,
      selectAll: 'all',
      enableClickSelection: true,
      enableSelectionWithoutKeys: true
    })
  })

  it('expands "single" into a singleRow config without select-all', () => {
    expect(resolveRowSelection('single')).toEqual({
      mode: 'singleRow',
      checkboxes: true,
      enableClickSelection: true
    })
  })
})

describe('extractColumnStatePreferences', () => {
  interface Row {
    name: string
    status: string
  }

  it('saves an explicit pinned: null when the user unpins a column pinned by default', () => {
    const columnDefs: ColDef<Row>[] = [{ field: 'name', pinned: 'left' }]

    // AG Grid reports pinned: null after the user drags the column out of the
    // pinned area. Omitting the key would fall back to the colDef default
    // (pinned) on the next load, silently undoing the user's unpin.
    const preferences = extractColumnStatePreferences<Row>(
      [{ colId: 'name', pinned: null, hide: false, width: 150 }],
      columnDefs
    )

    expect(preferences.name).toMatchObject({ pinned: null })
  })

  it('saves pinned side and normalizes legacy true to left', () => {
    const columnDefs: ColDef<Row>[] = [{ field: 'name' }, { field: 'status' }]

    const preferences = extractColumnStatePreferences<Row>(
      [
        { colId: 'name', pinned: 'right', hide: false, width: 150 },
        { colId: 'status', pinned: true, hide: false, width: 100 }
      ],
      columnDefs
    )

    expect(preferences.name).toMatchObject({ pinned: 'right' })
    expect(preferences.status).toMatchObject({ pinned: 'left' })
  })

  it('does not save pinned state for columns with lockPinned', () => {
    const columnDefs: ColDef<Row>[] = [
      { field: 'name', pinned: 'left', lockPinned: true }
    ]

    const preferences = extractColumnStatePreferences<Row>(
      [{ colId: 'name', pinned: 'left', hide: false, width: 150 }],
      columnDefs
    )

    expect(preferences.name).not.toHaveProperty('pinned')
  })
})

interface PinnedEventRow {
  name: string
  status: string
}

interface GridFixtureArgs {
  source?: ColumnEventType
  eventType?: 'columnPinned' | 'columnResized'
  /** Columns reported on the event (event.columns), by colId */
  eventColumnIds?: string[]
  /** What gridApi.getColumnState() returns (the current visual state) */
  gridColumnState?: ColumnState[]
  /** The store's persisted column preferences (store.columnState) */
  savedColumnState?: Partial<Record<string, ColumnStatePreference>>
  /** Pre-recorded viewport-unpinned intents (store.viewportUnpinnedColumns) */
  viewportUnpinned?: Array<[string, 'left' | 'right']>
  columnDefs?: ColDef<PinnedEventRow>[]
  /** Width of the grid's center viewport (getHorizontalPixelRange) */
  centerViewportWidth?: number
}

/**
 * Builds a fake store + event pair for exercising the column event handlers.
 * Follows the cast-free Object.create fixture idiom from
 * BaseDataGridStore.test.ts, but creates the raw object from
 * BaseDataGridStore.prototype so the real viewport-unpin bookkeeping methods
 * (record/clear/mark/peek/consume and their getters) run against the private
 * fields assigned here — only the persistence entry points are spies. The
 * same raw event backs both the ColumnPinnedEvent and GridSizeChangedEvent
 * views since the handlers only read the fields set here.
 */
function createGridFixture(args?: GridFixtureArgs): {
  event: ColumnPinnedEvent
  sizeEvent: GridSizeChangedEvent
  params: DataGridHandlerParams<PinnedEventRow>
  viewportUnpinned: Map<string, 'left' | 'right'>
  updateColumnState: ReturnType<typeof vi.fn>
  saveState: ReturnType<typeof vi.fn>
  applyColumnState: ReturnType<typeof vi.fn>
} {
  const viewportUnpinned = new Map<string, 'left' | 'right'>(
    args?.viewportUnpinned ?? []
  )

  const rawStore = Object.create(BaseDataGridStore.prototype)
  const store: BaseDataGridStore<PinnedEventRow> = rawStore
  const mutableStore: {
    updateColumnState: ReturnType<typeof vi.fn>
    saveState: ReturnType<typeof vi.fn>
    $columnState: Partial<Record<string, ColumnStatePreference>> | undefined
    _viewportUnpinnedColumns: Map<string, 'left' | 'right'>
    _pendingViewportRepinColIds: Set<string>
    _isColumnDragInProgress: boolean
    _hasDeferredDragSave: boolean
  } = rawStore
  mutableStore.updateColumnState = vi.fn()
  mutableStore.saveState = vi.fn()
  mutableStore.$columnState = args?.savedColumnState
  mutableStore._viewportUnpinnedColumns = viewportUnpinned
  mutableStore._pendingViewportRepinColIds = new Set()
  mutableStore._isColumnDragInProgress = false
  mutableStore._hasDeferredDragSave = false

  const gridColumnState: ColumnState[] = args?.gridColumnState ?? [
    { colId: 'name', pinned: null, hide: false, width: 150 },
    { colId: 'status', pinned: 'left', hide: false, width: 100 }
  ]

  const applyColumnState = vi.fn()
  const eventColumns = (args?.eventColumnIds ?? []).map(colId => {
    const rawColumn = Object.create(null)
    const mutableColumn: { getColId: () => string } = rawColumn
    mutableColumn.getColId = () => colId
    return rawColumn
  })

  const rawEvent = Object.create(null)
  const event: ColumnPinnedEvent = rawEvent
  const sizeEvent: GridSizeChangedEvent = rawEvent
  const centerViewportWidth = args?.centerViewportWidth ?? 1000
  const mutableEvent: {
    type: string
    source: ColumnEventType
    clientWidth: number
    columns: Array<{ getColId: () => string }>
    api: {
      getColumnState: () => ColumnState[]
      applyColumnState: ReturnType<typeof vi.fn>
      getToolPanelInstance: () => undefined
      refreshToolPanel: ReturnType<typeof vi.fn>
      getHorizontalPixelRange: () => { left: number; right: number }
    }
  } = rawEvent
  mutableEvent.type = args?.eventType ?? 'columnPinned'
  mutableEvent.source = args?.source ?? 'uiColumnDragged'
  mutableEvent.clientWidth = centerViewportWidth
  mutableEvent.columns = eventColumns
  mutableEvent.api = {
    getColumnState: () => gridColumnState,
    applyColumnState,
    getToolPanelInstance: () => undefined,
    refreshToolPanel: vi.fn(),
    getHorizontalPixelRange: () => ({ left: 0, right: centerViewportWidth })
  }

  return {
    event,
    sizeEvent,
    params: { store, columnDefs: args?.columnDefs ?? [] },
    viewportUnpinned,
    updateColumnState: mutableStore.updateColumnState,
    saveState: mutableStore.saveState,
    applyColumnState
  }
}

describe('handleTableEvent', () => {
  it('does not persist viewport-driven auto-unpins', () => {
    // When the window shrinks, AG Grid unpins overflowing columns itself and
    // emits columnPinned with source 'viewportSizeFeature'. Persisting that
    // would silently overwrite the user's pinned columns.
    const { event, params, updateColumnState, saveState } = createGridFixture({
      source: 'viewportSizeFeature'
    })

    handleTableEvent(params)(event)

    expect(updateColumnState).not.toHaveBeenCalled()
    expect(saveState).not.toHaveBeenCalled()
  })

  it('persists user-driven pin changes', () => {
    const { event, params, updateColumnState, saveState } = createGridFixture({
      source: 'uiColumnDragged'
    })

    handleTableEvent(params)(event)

    expect(updateColumnState).toHaveBeenCalledOnce()
    expect(saveState).toHaveBeenCalledOnce()
  })

  it('records the intended side from saved preferences when the grid auto-unpins', () => {
    const { event, params, viewportUnpinned } = createGridFixture({
      source: 'viewportSizeFeature',
      eventColumnIds: ['status'],
      savedColumnState: { status: { pinned: 'right' } }
    })

    handleTableEvent(params)(event)

    expect(viewportUnpinned.get('status')).toBe('right')
  })

  it('records the intended side from the column definition default when there is no saved preference', () => {
    const { event, params, viewportUnpinned } = createGridFixture({
      source: 'viewportSizeFeature',
      eventColumnIds: ['status'],
      columnDefs: [{ field: 'status', pinned: 'left' }]
    })

    handleTableEvent(params)(event)

    expect(viewportUnpinned.get('status')).toBe('left')
  })

  it('persists the intended pin for auto-unpinned columns when another change saves while narrow', () => {
    // The regression this guards: a save triggered by anything else (here a
    // column resize) while the window is narrow snapshots getColumnState(),
    // which shows the auto-unpinned column as unpinned. The recorded intent
    // must win over that ephemeral visual state.
    const { event, params, updateColumnState } = createGridFixture({
      eventType: 'columnResized',
      source: 'uiColumnResized',
      viewportUnpinned: [['status', 'left']],
      gridColumnState: [
        { colId: 'name', pinned: null, hide: false, width: 150 },
        { colId: 'status', pinned: null, hide: false, width: 100 }
      ]
    })

    handleTableEvent(params)(event)

    expect(updateColumnState).toHaveBeenCalledOnce()
    const savedPrefs = updateColumnState.mock.calls[0][0]
    expect(savedPrefs.status.pinned).toBe('left')
    expect(savedPrefs.name.pinned).toBeNull()
  })

  it('defers the save while a column drag is in flight and flushes once on drag stop', () => {
    // Dragging a column across the pinned boundary fires columnPinned
    // mid-drag; saving then AND on the drop's columnMoved produced two PUTs
    // for one gesture.
    const { event, params, updateColumnState, saveState } = createGridFixture({
      source: 'uiColumnDragged'
    })

    params.store.setColumnDragInProgress(true)
    handleTableEvent(params)(event)

    // State tracked immediately, but nothing persisted mid-drag
    expect(updateColumnState).toHaveBeenCalledOnce()
    expect(saveState).not.toHaveBeenCalled()

    params.store.setColumnDragInProgress(false)

    expect(saveState).toHaveBeenCalledOnce()
  })

  it('does not save on drag stop when nothing was deferred', () => {
    const { params, saveState } = createGridFixture()

    params.store.setColumnDragInProgress(true)
    params.store.setColumnDragInProgress(false)

    expect(saveState).not.toHaveBeenCalled()
  })

  it('treats a user pin change as new intent, clearing the viewport override', () => {
    // The user explicitly unpins a column that had earlier been auto-unpinned
    // and re-pinned: the explicit unpin must persist, not the stale intent.
    const { event, params, viewportUnpinned, updateColumnState } =
      createGridFixture({
        source: 'uiColumnDragged',
        eventColumnIds: ['status'],
        viewportUnpinned: [['status', 'left']],
        gridColumnState: [
          { colId: 'name', pinned: null, hide: false, width: 150 },
          { colId: 'status', pinned: null, hide: false, width: 100 }
        ]
      })

    handleTableEvent(params)(event)

    expect(viewportUnpinned.size).toBe(0)
    const savedPrefs = updateColumnState.mock.calls[0][0]
    expect(savedPrefs.status.pinned).toBeNull()
  })
})

describe('handleColumnPinned', () => {
  it('skips the pinned-order rewrite and persistence for viewport-driven auto-unpins', () => {
    // The reorder would rewrite the user's column order for a presentation-only
    // change, and its applyColumnState call can cascade an 'api'-sourced
    // columnMoved event that persists the narrowed state via handleColumnMoved.
    const { event, params, applyColumnState, saveState } = createGridFixture({
      source: 'viewportSizeFeature'
    })

    handleColumnPinned(params)(event)

    expect(applyColumnState).not.toHaveBeenCalled()
    expect(saveState).not.toHaveBeenCalled()
  })

  it('reorders and persists user-driven pin changes', () => {
    const { event, params, applyColumnState, saveState } = createGridFixture({
      source: 'uiColumnDragged'
    })

    handleColumnPinned(params)(event)

    expect(applyColumnState).toHaveBeenCalledOnce()
    expect(saveState).toHaveBeenCalledOnce()
  })
})

describe('handleGridSizeChanged', () => {
  it('re-pins recorded columns when the viewport grows enough', () => {
    // Budget: 1000 center viewport - 60 reserve = 940 >= 100.
    const { sizeEvent, params, applyColumnState, viewportUnpinned } =
      createGridFixture({
        viewportUnpinned: [['status', 'left']],
        gridColumnState: [
          { colId: 'name', pinned: 'left', hide: false, width: 150 },
          { colId: 'status', pinned: null, hide: false, width: 100 }
        ],
        centerViewportWidth: 1000
      })

    handleGridSizeChanged(params)(sizeEvent)

    expect(applyColumnState).toHaveBeenCalledWith({
      state: [{ colId: 'status', pinned: 'left' }]
    })
    expect(viewportUnpinned.size).toBe(0)
  })

  it('keeps columns unpinned while there is still no room', () => {
    // Budget: 140 center viewport - 60 reserve = 80 < 100.
    const { sizeEvent, params, applyColumnState, viewportUnpinned } =
      createGridFixture({
        viewportUnpinned: [['status', 'left']],
        gridColumnState: [
          { colId: 'name', pinned: 'left', hide: false, width: 150 },
          { colId: 'status', pinned: null, hide: false, width: 100 }
        ],
        centerViewportWidth: 140
      })

    handleGridSizeChanged(params)(sizeEvent)

    expect(applyColumnState).not.toHaveBeenCalled()
    expect(viewportUnpinned.get('status')).toBe('left')
  })

  it('re-pins most recently evicted first and stops when the next one does not fit', () => {
    // Eviction order was status then payer (map insertion order), so payer
    // returns first. Budget: 340 center viewport - 60 reserve = 280: payer
    // (150) fits, status (200) no longer does and stays recorded for the
    // next size change.
    const { sizeEvent, params, applyColumnState, viewportUnpinned } =
      createGridFixture({
        viewportUnpinned: [
          ['status', 'left'],
          ['payer', 'right']
        ],
        gridColumnState: [
          { colId: 'name', pinned: null, hide: false, width: 150 },
          { colId: 'status', pinned: null, hide: false, width: 200 },
          { colId: 'payer', pinned: null, hide: false, width: 150 }
        ],
        centerViewportWidth: 340
      })

    handleGridSizeChanged(params)(sizeEvent)

    expect(applyColumnState).toHaveBeenCalledWith({
      state: [{ colId: 'payer', pinned: 'right' }]
    })
    expect(viewportUnpinned.has('payer')).toBe(false)
    expect(viewportUnpinned.get('status')).toBe('left')
  })

  it('does not let a smaller, earlier-evicted column leapfrog a non-fitting one', () => {
    // system was evicted first, then name. name (most recent, width 400)
    // does not fit the 280 budget, so nothing re-pins — re-pinning system
    // (100) around it would shuffle which columns are pinned as the window
    // resizes instead of restoring them in a stable order.
    const { sizeEvent, params, applyColumnState, viewportUnpinned } =
      createGridFixture({
        viewportUnpinned: [
          ['system', 'left'],
          ['name', 'left']
        ],
        gridColumnState: [
          { colId: 'name', pinned: null, hide: false, width: 400 },
          { colId: 'system', pinned: null, hide: false, width: 100 },
          { colId: 'status', pinned: 'left', hide: false, width: 150 }
        ],
        centerViewportWidth: 340
      })

    handleGridSizeChanged(params)(sizeEvent)

    expect(applyColumnState).not.toHaveBeenCalled()
    expect(viewportUnpinned.get('system')).toBe('left')
    expect(viewportUnpinned.get('name')).toBe('left')
  })

  it('re-pins from saved preferences when the page loaded at a narrow width', () => {
    // AI-14923: loading narrow applies the pinned preferences and AG Grid
    // evicts them again around the same tick, so nothing is recorded in the
    // session's viewport-unpinned map. Widening the window must still restore
    // the saved intent instead of waiting for a second reload.
    const { sizeEvent, params, applyColumnState } = createGridFixture({
      viewportUnpinned: [],
      savedColumnState: {
        name: { pinned: 'left' },
        status: { pinned: 'left' },
        payer: { pinned: 'right' }
      },
      gridColumnState: [
        { colId: 'name', pinned: null, hide: false, width: 150 },
        { colId: 'status', pinned: null, hide: false, width: 100 },
        { colId: 'payer', pinned: null, hide: false, width: 120 }
      ],
      centerViewportWidth: 1000
    })

    handleGridSizeChanged(params)(sizeEvent)

    // Outer-most first: left-intent in display order, then right-intent
    expect(applyColumnState).toHaveBeenCalledWith({
      state: [
        { colId: 'name', pinned: 'left' },
        { colId: 'status', pinned: 'left' },
        { colId: 'payer', pinned: 'right' }
      ]
    })
  })

  it('does not re-pin a column the user explicitly unpinned', () => {
    // An explicit unpin persists pinned: null, which is intent — not an
    // eviction to undo.
    const { sizeEvent, params, applyColumnState } = createGridFixture({
      viewportUnpinned: [],
      savedColumnState: { status: { pinned: null } },
      columnDefs: [{ field: 'status', pinned: 'left' }],
      gridColumnState: [
        { colId: 'status', pinned: null, hide: false, width: 100 }
      ],
      centerViewportWidth: 1000
    })

    handleGridSizeChanged(params)(sizeEvent)

    expect(applyColumnState).not.toHaveBeenCalled()
  })

  it('ignores columns that are already pinned or hidden', () => {
    const { sizeEvent, params, applyColumnState } = createGridFixture({
      viewportUnpinned: [],
      savedColumnState: {
        name: { pinned: 'left' },
        status: { pinned: 'left' }
      },
      gridColumnState: [
        { colId: 'name', pinned: 'left', hide: false, width: 150 },
        { colId: 'status', pinned: null, hide: true, width: 100 }
      ],
      centerViewportWidth: 1000
    })

    handleGridSizeChanged(params)(sizeEvent)

    expect(applyColumnState).not.toHaveBeenCalled()
  })

  it('does nothing when no columns were auto-unpinned', () => {
    const { sizeEvent, params, applyColumnState } = createGridFixture({
      centerViewportWidth: 2000
    })

    handleGridSizeChanged(params)(sizeEvent)

    expect(applyColumnState).not.toHaveBeenCalled()
  })

  it('does not persist state or reorder from its own re-pin event, delivered asynchronously', () => {
    // The re-pin's applyColumnState produces an 'api'-sourced columnPinned
    // event that AG Grid dispatches ASYNCHRONOUSLY (batched via setTimeout),
    // i.e. only after handleGridSizeChanged has fully returned — so the
    // handlers must recognize it by its contents, not by any in-progress
    // window. Without that, every re-pin during a resize saved preferences
    // and re-triggered the pinned-order rewrite, scrambling column order.
    const { event, sizeEvent, params, applyColumnState, saveState } =
      createGridFixture({
        source: 'api',
        eventColumnIds: ['status'],
        viewportUnpinned: [['status', 'left']],
        // status is still unpinned when the size event arrives — that is what
        // handleGridSizeChanged re-pins
        gridColumnState: [
          { colId: 'name', pinned: null, hide: false, width: 150 },
          { colId: 'status', pinned: null, hide: false, width: 100 }
        ],
        centerViewportWidth: 1000
      })

    handleGridSizeChanged(params)(sizeEvent)
    // Simulate AG Grid's late async dispatch of the resulting event
    handleColumnPinned(params)(event)

    // Exactly one applyColumnState: the re-pin itself, no reorder cascade
    expect(applyColumnState).toHaveBeenCalledOnce()
    expect(saveState).not.toHaveBeenCalled()
    // The pending marker was consumed by the event that reported the re-pin
    expect(params.store.isViewportRepinPending(['status'])).toBe(false)
  })

  it('still persists a user pin on a column whose re-pin marker was consumed', () => {
    const { event, sizeEvent, params, saveState } = createGridFixture({
      source: 'api',
      eventColumnIds: ['status'],
      viewportUnpinned: [['status', 'left']],
      gridColumnState: [
        { colId: 'name', pinned: null, hide: false, width: 150 },
        { colId: 'status', pinned: null, hide: false, width: 100 }
      ],
      centerViewportWidth: 1000
    })
    const rawEvent: { source: ColumnEventType } = event
    handleGridSizeChanged(params)(sizeEvent)
    handleColumnPinned(params)(event)
    expect(saveState).not.toHaveBeenCalled()

    // The user now drags the same column somewhere else — that must save.
    rawEvent.source = 'uiColumnDragged'
    handleColumnPinned(params)(event)

    expect(saveState).toHaveBeenCalledOnce()
  })
})

function createFakeColumn(args: {
  colId: string
  pinned: 'left' | 'right' | null
  width: number
  lockPinned?: boolean
}): Column {
  const rawColumn = Object.create(null)
  const column: Column = rawColumn
  const mutableColumn: {
    getColId: () => string
    getPinned: () => 'left' | 'right' | null
    getActualWidth: () => number
    getColDef: () => { lockPinned?: boolean }
  } = rawColumn
  mutableColumn.getColId = () => args.colId
  mutableColumn.getPinned = () => args.pinned
  mutableColumn.getActualWidth = () => args.width
  mutableColumn.getColDef = () => ({ lockPinned: args.lockPinned })
  return column
}

function createUnpinParams(args: {
  columns: Column[]
  viewportWidth: number
}): ProcessUnpinnedColumnsParams<PinnedEventRow> {
  const rawParams = Object.create(null)
  const params: ProcessUnpinnedColumnsParams<PinnedEventRow> = rawParams
  const mutableParams: {
    viewportWidth: number
    columns: Column[]
    api: { getAllDisplayedColumns: () => Column[] }
  } = rawParams
  mutableParams.viewportWidth = args.viewportWidth
  // AG Grid's own (left-most first) proposal; ours must not depend on it
  mutableParams.columns = []
  mutableParams.api = { getAllDisplayedColumns: () => args.columns }
  return params
}

describe('selectViewportUnpinColumns', () => {
  const displayedColumns = [
    createFakeColumn({ colId: 'name', pinned: 'left', width: 100 }),
    createFakeColumn({ colId: 'system', pinned: 'left', width: 150 }),
    createFakeColumn({ colId: 'status', pinned: 'left', width: 150 }),
    createFakeColumn({ colId: 'frequency', pinned: null, width: 150 }),
    createFakeColumn({
      colId: 'actions',
      pinned: 'right',
      width: 70,
      lockPinned: true
    })
  ]

  it('evicts the right-most left-pinned column first, not the left-most', () => {
    // Pinned total 470 must leave 50px of a 500px viewport: 20px over. The
    // eviction must come from the center boundary (status), not the user's
    // most important column (name) as AG Grid's default proposes.
    const result = selectViewportUnpinColumns(
      createUnpinParams({ columns: displayedColumns, viewportWidth: 500 })
    )

    expect(result.map(col => col.getColId())).toEqual(['status'])
  })

  it('walks outward as more space is needed', () => {
    // 470 - (270 - 50) = 250 over: status (150) + system (150) free it up;
    // name survives the longest.
    const result = selectViewportUnpinColumns(
      createUnpinParams({ columns: displayedColumns, viewportWidth: 270 })
    )

    expect(result.map(col => col.getColId())).toEqual(['status', 'system'])
  })

  it('never evicts lockPinned columns', () => {
    const result = selectViewportUnpinColumns(
      createUnpinParams({ columns: displayedColumns, viewportWidth: 100 })
    )

    expect(result.map(col => col.getColId())).toEqual([
      'status',
      'system',
      'name'
    ])
  })

  it('evicts nothing while the pinned columns still fit', () => {
    const result = selectViewportUnpinColumns(
      createUnpinParams({ columns: displayedColumns, viewportWidth: 600 })
    )

    expect(result).toEqual([])
  })
})

type SortEventRow = { id: string }

/**
 * Builds the pieces handleSortChanged touches. Same shape as the fixtures
 * above: a prototype-backed store with the methods under observation stubbed,
 * and an event whose api only implements what the handler calls.
 */
function createSortFixture(args: {
  source: ColumnEventType
  displayedRowCount?: number
  sortedColId?: string
}): {
  event: SortChangedEvent
  params: DataGridHandlerParams<SortEventRow>
  ensureIndexVisible: ReturnType<typeof vi.fn>
  rememberScrollPosition: ReturnType<typeof vi.fn>
  updateSortModel: ReturnType<typeof vi.fn>
} {
  const rawStore = Object.create(BaseDataGridStore.prototype)
  const store: BaseDataGridStore<SortEventRow> = rawStore
  const mutableStore: {
    updateSortModel: ReturnType<typeof vi.fn>
    rememberScrollPosition: ReturnType<typeof vi.fn>
    updateColumnState: ReturnType<typeof vi.fn>
    saveState: ReturnType<typeof vi.fn>
    $columnState: undefined
    _viewportUnpinnedColumns: Map<string, 'left' | 'right'>
    _pendingViewportRepinColIds: Set<string>
    _isColumnDragInProgress: boolean
    _hasDeferredDragSave: boolean
  } = rawStore
  mutableStore.updateSortModel = vi.fn()
  mutableStore.rememberScrollPosition = vi.fn()
  mutableStore.updateColumnState = vi.fn()
  mutableStore.saveState = vi.fn()
  mutableStore.$columnState = undefined
  mutableStore._viewportUnpinnedColumns = new Map()
  mutableStore._pendingViewportRepinColIds = new Set()
  mutableStore._isColumnDragInProgress = false
  mutableStore._hasDeferredDragSave = false

  const ensureIndexVisible = vi.fn()
  const columnState: ColumnState[] = [
    {
      colId: args.sortedColId ?? 'name',
      sort: 'asc',
      sortIndex: 0,
      pinned: null,
      hide: false,
      width: 150
    }
  ]

  const rawEvent = Object.create(null)
  const event: SortChangedEvent = rawEvent
  const mutableEvent: {
    type: string
    source: ColumnEventType
    columns: Column[]
    api: {
      getColumnState: () => ColumnState[]
      applyColumnState: ReturnType<typeof vi.fn>
      getDisplayedRowCount: () => number
      ensureIndexVisible: ReturnType<typeof vi.fn>
      getToolPanelInstance: () => undefined
      refreshToolPanel: ReturnType<typeof vi.fn>
      getHorizontalPixelRange: () => { left: number; right: number }
    }
  } = rawEvent
  mutableEvent.type = 'sortChanged'
  mutableEvent.source = args.source
  mutableEvent.columns = []
  mutableEvent.api = {
    getColumnState: () => columnState,
    applyColumnState: vi.fn(),
    getDisplayedRowCount: () => args.displayedRowCount ?? 100,
    ensureIndexVisible,
    getToolPanelInstance: () => undefined,
    refreshToolPanel: vi.fn(),
    getHorizontalPixelRange: () => ({ left: 0, right: 1000 })
  }

  return {
    event,
    params: { store, columnDefs: [] },
    ensureIndexVisible,
    rememberScrollPosition: mutableStore.rememberScrollPosition,
    updateSortModel: mutableStore.updateSortModel
  }
}

describe('handleSortChanged scroll reset', () => {
  // Sorting is a request for a new ordering. AG Grid keeps the previous scroll
  // offset, which leaves the user part-way down a list that no longer means
  // what it did, so send them to the start of it.
  it('scrolls to the top when the user sorts from the header', () => {
    const { event, params, ensureIndexVisible, rememberScrollPosition } =
      createSortFixture({ source: 'uiColumnSorted' })

    handleSortChanged(params)(event)

    expect(ensureIndexVisible).toHaveBeenCalledWith(0, 'top')
    // Recorded against the new view so the restore effect doesn't then offer
    // to move them somewhere else.
    expect(rememberScrollPosition).toHaveBeenCalledWith(0)
  })

  // The sort restored from saved preferences or URL state on mount arrives as
  // a sortChanged too. Moving the user for that would undo scroll restoration.
  it.each<ColumnEventType>([
    'api',
    'gridInitializing',
    'columnMenu'
  ])('leaves scroll alone for a sort from %s', source => {
    const { event, params, ensureIndexVisible, rememberScrollPosition } =
      createSortFixture({ source })

    handleSortChanged(params)(event)

    expect(ensureIndexVisible).not.toHaveBeenCalled()
    expect(rememberScrollPosition).not.toHaveBeenCalled()
  })

  it('still records the sort itself regardless of where it came from', () => {
    const { event, params, updateSortModel } = createSortFixture({
      source: 'api',
      sortedColId: 'payerName'
    })

    handleSortChanged(params)(event)

    expect(updateSortModel).toHaveBeenCalledWith({
      colId: 'payerName',
      sort: 'asc'
    })
  })

  // An empty grid has no row 0; ensureIndexVisible warns and bails on an
  // out-of-range index, so don't ask.
  it('does not try to scroll an empty grid', () => {
    const { event, params, ensureIndexVisible } = createSortFixture({
      source: 'uiColumnSorted',
      displayedRowCount: 0
    })

    handleSortChanged(params)(event)

    expect(ensureIndexVisible).not.toHaveBeenCalled()
  })
})
