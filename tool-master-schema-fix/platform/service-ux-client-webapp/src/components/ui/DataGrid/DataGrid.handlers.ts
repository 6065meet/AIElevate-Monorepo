import type {
  CellFocusedEvent,
  ColDef,
  Column,
  ColumnMovedEvent,
  ColumnPinnedEvent,
  ColumnPinnedType,
  ColumnResizedEvent,
  ColumnState,
  ColumnVisibleEvent,
  CsvExportParams,
  GridApi,
  GridReadyEvent,
  GridSizeChangedEvent,
  ProcessUnpinnedColumnsParams,
  RowClickedEvent,
  RowSelectionOptions,
  SelectionChangedEvent,
  SortChangedEvent,
  ToolPanelVisibleChangedEvent
} from 'ag-grid-community'
import type { AgGridReact } from 'ag-grid-react'
import { DateTime } from 'luxon'
import { action } from 'mobx'
import type { RefObject } from 'react'
import type { ColumnStatePreference } from '@/library-common-resources/types/dataGridState'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import { ACTIONS_COLUMN_ID } from '@/src/utils/agGridActionsColumn'
import type {
  DataGridRowSelectionMode,
  DataGridSelectionChange
} from './DataGridProps'

/**
 * Params for creating DataGrid event handlers
 * Note: gridApi is extracted from events at runtime, not passed upfront
 */
export interface DataGridHandlerParams<
  TEntity extends object,
  TColumnId extends string = string,
  TSortableColumnId extends TColumnId = TColumnId,
  TFilterKey extends string = string
> {
  store: BaseDataGridStore<TEntity, TColumnId, TSortableColumnId, TFilterKey>
  columnDefs: ColDef<TEntity>[]
}

/**
 * Expands DataGrid's row-selection shorthand into AG Grid's configuration.
 *
 * Centralizes the verbose option object so callers only declare intent
 * (`'single'` / `'multiple'`). Additional AG Grid options are intentionally not
 * surfaced here until a concrete need arises.
 */
export function resolveRowSelection<TData>(
  mode: DataGridRowSelectionMode
): RowSelectionOptions<TData> {
  if (mode === 'single') {
    return {
      mode: 'singleRow',
      checkboxes: true,
      enableClickSelection: true
    }
  }

  return {
    mode: 'multiRow',
    checkboxes: true,
    headerCheckbox: true,
    selectAll: 'all',
    enableClickSelection: true,
    enableSelectionWithoutKeys: true
  }
}

/**
 * Handler for grid ready events
 * Applies saved column state, sort state, and sets up server-side datasource if needed
 */
export const handleGridReady = action(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string
  >(
    store: BaseDataGridStore<TEntity, TColumnId, TSortableColumnId, TFilterKey>,
    columnDefs: ColDef<TEntity>[],
    cleanupListenerRef: React.MutableRefObject<(() => void) | null>
  ) =>
    async (params: GridReadyEvent) => {
      // CRITICAL: Wait for store initialization to complete before applying column state
      // This ensures that saved preferences (including column order) are loaded
      await store.init()

      // Guard: component may have unmounted while awaiting store.init()
      if (params.api.isDestroyed()) return

      // Apply saved column state (visibility, width, pinned, ORDER) if available
      store.applyColumnState(params.api, columnDefs)

      // Restore columns panel state if it was open
      if (store.isColumnsPanelOpen) {
        params.api.openToolPanel('columns')
      }

      // For grids WITHOUT URL sync, enable saves after initialization + a microtask delay
      // This allows AG Grid's initial events to fire without triggering saves
      // For grids WITH URL sync, applyUrlState will handle enabling saves
      if (!store.usesUrlPersistence) {
        Promise.resolve().then(() => {
          if (!store.isInitialMountComplete) {
            store.setIsInitialMountComplete(true)
          }
        })
      }

      // Set up model update listener for both client-side and server-side row models
      // This updates the total row count and manages the no-rows overlay
      const onModelUpdated = () => {
        // Check if grid is destroyed before calling API methods
        if (params.api.isDestroyed()) {
          return
        }

        const displayedRowCount = params.api.getDisplayedRowCount()

        // Update the store's total row count
        store.setTotalRowCount(displayedRowCount)

        // For server-side row model, manually show no-rows overlay when there are 0 rows
        // AG Grid doesn't automatically show it for SSRM like it does for client-side
        if (store.rowModelType === 'serverSide') {
          if (displayedRowCount === 0) {
            params.api.showNoRowsOverlay()
          } else {
            params.api.hideOverlay()
          }
        }
      }

      // Listen for model updates
      params.api.addEventListener('modelUpdated', onModelUpdated)

      // Store cleanup function to remove listener when grid is destroyed
      // This prevents memory leaks from event listeners
      cleanupListenerRef.current = () => {
        // Check if grid is destroyed before attempting to remove event listener
        // to avoid AG Grid warning #26
        if (!params.api.isDestroyed()) {
          params.api.removeEventListener('modelUpdated', onModelUpdated)
        }
      }

      // Set the server-side datasource only for server-side row model
      if (store.rowModelType === 'serverSide' && store.serverSideDatasource) {
        params.api.setGridOption(
          'serverSideDatasource',
          store.serverSideDatasource
        )
      }
    }
)

/**
 * Handler for tool panel visibility changed events
 * Tracks when the columns panel is opened or closed and persists the state
 */
export const handleToolPanelVisibleChanged = action(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string
  >(
    store: BaseDataGridStore<TEntity, TColumnId, TSortableColumnId, TFilterKey>
  ) =>
    (event: ToolPanelVisibleChangedEvent) => {
      // Check if the columns tool panel is visible
      const isOpen = event.api.getOpenedToolPanel() === 'columns'

      // Update store state and persist
      store.updateColumnsPanelState(isOpen)
    }
)

/**
 * Handler for row clicked events that filters out clicks on interactive cells
 * This prevents opening modals or triggering row actions when clicking interactive elements
 * (e.g., action menus, buttons) within cells marked with .cell-interactive class
 */
export const handleRowClicked = action(
  <TEntity extends object>(
    onRowClicked?: (event: RowClickedEvent<TEntity>) => void
  ) =>
    (event: RowClickedEvent<TEntity>) => {
      // Ignore clicks on interactive cells to prevent opening modals/actions
      // when clicking interactive elements like action menus or buttons.
      // Also ignore clicks where the target is no longer in the DOM: react-aria
      // fires onChange on pointerup, which can cause a re-render that removes
      // the clicked element (e.g. the Check icon inside a checkbox) before the
      // click event fires. A detached target cannot be traced back to an ag-cell,
      // so closest() fails — but the intent was clearly within the cell renderer.
      const target = event.event?.target
      if (
        target instanceof HTMLElement &&
        (!target.isConnected || target.closest('.cell-interactive'))
      ) {
        return
      }

      // Call the user's onRowClicked handler if provided
      if (onRowClicked) {
        onRowClicked(event)
      }
    }
)

/**
 * Reads the currently selected rows from the grid API.
 *
 * `api.getSelectedRows()` cannot be used: with the server-side row model, the
 * "select all" header checkbox sets a global flag and empties AG Grid's internal
 * selected-nodes map, so `getSelectedRows()` returns `[]` even though every row
 * is logically selected. Iterating loaded nodes and checking `isSelected()`
 * reflects both individual selection and select-all, for both row models.
 *
 * Note: for the server-side row model this only sees rows in loaded cache
 * blocks, which is the practical behaviour for bulk actions on visible rows.
 */
function getSelectedRowsFromApi<TEntity>(api: GridApi<TEntity>): TEntity[] {
  const rows: TEntity[] = []
  api.forEachNode(node => {
    if (node.data && node.isSelected()) {
      rows.push(node.data)
    }
  })
  return rows
}

/**
 * Options for {@link exportDataGridCsv}. Extends AG Grid's `CsvExportParams` so
 * callers keep access to passthrough options (e.g. `fileName`,
 * `processCellCallback`), while the row-model-specific concerns
 * (`columnKeys`, `shouldRowBeSkipped`) are hidden behind the abstraction.
 */
export interface DataGridCsvExportOptions
  extends Omit<
    CsvExportParams,
    | 'columnKeys'
    | 'onlySelected'
    | 'onlySelectedAllPages'
    | 'shouldRowBeSkipped'
  > {
  /**
   * Additional column ids to omit from the export. The actions column
   * ({@link ACTIONS_COLUMN_ID}) is always excluded — it renders controls, not
   * data — so it never needs to be listed here. Any other displayed column is
   * included.
   */
  excludeColumnIds?: string[]
  /**
   * Base name for the downloaded file. The handler appends a date suffix and the
   * `.csv` extension, e.g. `fileNameBase: 'Accounts'` → `Accounts_2026-06-17.csv`.
   *
   * For full control over the name, pass AG Grid's `fileName` instead — when set
   * it is used verbatim and overrides `fileNameBase`. If neither is provided,
   * AG Grid's default (`export.csv`) is used.
   */
  fileNameBase?: string
  /**
   * Which rows to export:
   * - `'auto'` (default): export only selected rows when a selection exists,
   *   otherwise export every loaded row.
   * - `true`: always export only the selected rows.
   * - `false`: always export every loaded row.
   *
   * Note: AG Grid's own `onlySelected` is intentionally not used. With the
   * server-side row model the "select all" header checkbox empties AG Grid's
   * selected-nodes map (see {@link getSelectedRowsFromApi}), so `onlySelected`
   * would export zero rows. Selection is resolved here via `node.isSelected()`,
   * which is correct for both row models and for select-all.
   */
  onlySelected?: boolean | 'auto'
}

/**
 * Builds a dated CSV file name from a base, e.g. `"Accounts"` →
 * `"Accounts_2026-06-17.csv"`. The date is the user's local date in
 * `YYYY-MM-DD` format.
 */
function buildDatedCsvFileName(base: string): string {
  const date = DateTime.now().toFormat('yyyy-MM-dd')
  return `${base}_${date}.csv`
}

/**
 * Exports the grid's rows to CSV, encapsulating AG Grid's row-model quirks so
 * callers only declare intent. Resolves the file name (`fileNameBase` + date +
 * `.csv`), the column set (always dropping the actions column, plus any
 * `excludeColumnIds`) and the selection behaviour, then delegates to
 * `api.exportDataAsCsv`.
 *
 * No-op when the grid API is unavailable (e.g. before the grid mounts).
 */
export function exportDataGridCsv<TData extends object>(
  gridRef: RefObject<AgGridReact<TData> | null>,
  options: DataGridCsvExportOptions = {}
): void {
  const api = gridRef.current?.api

  if (!api || api.isDestroyed()) {
    return
  }

  const {
    excludeColumnIds,
    fileNameBase,
    fileName,
    onlySelected = 'auto',
    ...csvParams
  } = options

  // The actions column renders controls, not data, so it is never exportable.
  const excludedColumnIds = new Set([
    ACTIONS_COLUMN_ID,
    ...(excludeColumnIds ?? [])
  ])

  const columnKeys = api
    .getAllDisplayedColumns()
    .map(column => column.getColId())
    .filter(colId => !excludedColumnIds.has(colId))

  // An explicit `fileName` wins; otherwise derive "<base>_<date>.csv". When
  // neither is set, leave it undefined so AG Grid uses its own default.
  const resolvedFileName =
    fileName ?? (fileNameBase ? buildDatedCsvFileName(fileNameBase) : undefined)

  const exportSelectedOnly =
    onlySelected === 'auto'
      ? getSelectedRowsFromApi(api).length > 0
      : onlySelected

  api.exportDataAsCsv({
    allColumns: false,
    ...csvParams,
    fileName: resolvedFileName,
    columnKeys,
    shouldRowBeSkipped: exportSelectedOnly
      ? params => !params.node.isSelected()
      : undefined
  })
}

/**
 * Handler for AG Grid's selectionChanged event.
 *
 * Translates the row-model-specific AG Grid event into plain row data: it pushes
 * the selected rows into the store (the source of truth) and surfaces a
 * simplified, row-model-agnostic event to the optional consumer callback. No AG
 * Grid references leave this layer.
 */
export const handleSelectionChanged = action(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string
  >(
    store: BaseDataGridStore<TEntity, TColumnId, TSortableColumnId, TFilterKey>,
    onSelectionChanged?: (selection: DataGridSelectionChange<TEntity>) => void
  ) =>
    (event: SelectionChangedEvent<TEntity>) => {
      const rows = getSelectedRowsFromApi(event.api)
      store.setSelectedRows(rows)
      onSelectionChanged?.({ rows, count: rows.length })
    }
)

/**
 * Handler for cell focused event to make focusable elements within cells keyboard-accessible
 * This allows buttons and other interactive elements (like action menus) to be focused via Tab key
 */
export const handleCellFocused = action(
  // biome-ignore lint/suspicious/noExplicitAny: AG Grid's CellFocusedEvent uses any for row data and context
  () => (params: CellFocusedEvent<any, any>) => {
    // If the cell has a focusable element, focus on it
    // otherwise it will not be possible to access controls in a cell using a keyboard
    if (!params.column) return
    if (typeof params.column === 'string') return
    const focusable = document.activeElement?.querySelector(
      'button, [tabindex], [contenteditable], a, input, select, textarea'
    )
    if (focusable instanceof HTMLElement) {
      //remove 'ag-cell-focus' class from document.activeElement
      document.activeElement?.classList.remove('ag-cell-focus')
      focusable.focus()
    }
  }
)

/**
 * Normalized pinned type for consistency
 */
type NormalizedPinned = 'left' | 'right' | null

/**
 * Helper to normalize AG Grid's pinned type
 */
function normalizePinned(pinned: ColumnPinnedType): NormalizedPinned {
  if (pinned === 'left' || pinned === 'right') {
    return pinned
  }
  if (pinned === true) {
    return 'left' // AG Grid uses true to mean left
  }
  return null
}

/**
 * Resolves the side a column is meant to be pinned to: the user's saved
 * preference when there is one, otherwise the column definition's default.
 * Used when AG Grid auto-unpins a column for viewport size, at which point
 * the grid state already shows null and no longer carries the intent.
 */
function resolveIntendedPinnedSide<TEntity extends object>(
  savedPreference: ColumnStatePreference | undefined,
  colDef: ColDef<TEntity> | undefined
): NormalizedPinned {
  const savedPinned = savedPreference?.pinned
  if (savedPinned === 'left' || savedPinned === 'right') {
    return savedPinned
  }
  // An explicit null preference means the user unpinned it; only fall back to
  // the column definition default when there is no saved preference at all.
  if (savedPinned === null) {
    return null
  }
  return normalizePinned(colDef?.pinned ?? null)
}

/**
 * Extracts column state preferences from AG Grid column state
 * Only includes preferences for columns that are not locked
 *
 * `pinnedIntentOverrides` carries the intended pinned side for columns AG
 * Grid auto-unpinned because the viewport is too narrow: those columns are
 * saved with their intended side instead of the visual unpinned state, so a
 * save triggered while the window is narrow (e.g. a column resize) can't
 * bake the ephemeral unpin into preferences.
 *
 * Exported for testing; production callers go through handleTableEvent.
 */
export function extractColumnStatePreferences<
  TEntity extends object,
  TColumnId extends string = string
>(
  columnState: ColumnState[],
  columnDefs: ColDef<TEntity>[],
  pinnedIntentOverrides?: ReadonlyMap<TColumnId, 'left' | 'right'>
): Partial<Record<TColumnId, ColumnStatePreference>> {
  const preferences: Partial<Record<TColumnId, ColumnStatePreference>> = {}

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

    // Save pinned state only if not locked. An unpinned column is saved as an
    // explicit null so it overrides a pinned default in the column definition
    // on restore (see applyColumnState in BaseDataGridStore).
    if (colDef?.lockPinned !== true && col.pinned !== undefined) {
      const intendedPinned = pinnedIntentOverrides?.get(colId)
      pref.pinned = intendedPinned ?? normalizePinned(col.pinned)
    }

    // Always save width if overridden (resizing is typically always allowed unless resizable: false)
    // null is a valid value meaning "auto size"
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
 */
function extractColumnOrder<
  TEntity extends object,
  TColumnId extends string = string
>(columnState: ColumnState[], columnDefs: ColDef<TEntity>[]): TColumnId[] {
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

    // Skip if position is locked
    if (colDef?.lockPosition === true) continue

    columnOrder.push(colId)
  }

  return columnOrder
}

/**
 * Unified handler for table events (column moved, resized, pinned, visibility, sort)
 * This centralizes all column state management logic in one place.
 * options.skipSave skips saving column state (useful during restoration).
 */
export const handleTableEvent = action(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string
  >(
    params: DataGridHandlerParams<
      TEntity,
      TColumnId,
      TSortableColumnId,
      TFilterKey
    >,
    options?: { skipSave?: boolean; skipRefresh?: boolean }
  ) =>
    (
      event:
        | ColumnMovedEvent
        | ColumnResizedEvent
        | ColumnPinnedEvent
        | ColumnVisibleEvent
        | SortChangedEvent
    ) => {
      const { store, columnDefs } = params
      const gridApi = event.api
      const skipSave = options?.skipSave ?? false
      const skipRefresh = options?.skipRefresh ?? false

      // AG Grid auto-unpins columns that no longer fit when the viewport
      // shrinks (its ViewportSizeFeature). That change is presentation, not
      // user intent, so keep it out of the stored preferences — reloading or
      // re-widening the window should bring the user's pinned columns back.
      if (event.source === 'viewportSizeFeature') {
        // Remember each auto-unpinned column's intended side so later saves
        // persist the intent (not this ephemeral state) and so
        // handleGridSizeChanged can re-pin them when the viewport grows.
        if (event.type === 'columnPinned') {
          for (const column of event.columns ?? []) {
            // AG Grid boundary: Column.getColId() returns a plain string for
            // ids this grid declares via the TColumnId union.
            const colId = column.getColId() as TColumnId
            const colDef = columnDefs.find(
              def => (def.colId || def.field) === colId
            )
            const side = resolveIntendedPinnedSide(
              store.columnState?.[colId],
              colDef
            )
            if (side !== null && colDef?.lockPinned !== true) {
              store.recordViewportUnpinned(colId, side)
            }
          }
        }
        if (!skipRefresh) {
          refreshSidePanelIfOpen(gridApi)
        }
        return
      }

      if (event.type === 'columnPinned') {
        // AG Grid boundary: Column.getColId() returns a plain string for
        // TColumnId ids.
        const affectedColIds = (event.columns ?? []).map(
          column => column.getColId() as TColumnId
        )

        // Events produced by handleGridSizeChanged's own applyColumnState
        // call (dispatched asynchronously by AG Grid, hence matched by
        // content rather than timing) are viewport bookkeeping too: the
        // re-pinned state equals what the preferences already say, so there
        // is nothing new to persist.
        if (store.consumeViewportRepinPending(affectedColIds)) {
          if (!skipRefresh) {
            refreshSidePanelIfOpen(gridApi)
          }
          return
        }

        // A user-driven pin change is new intent for those columns — stop
        // preserving any viewport-unpinned override for them.
        store.clearViewportUnpinned(affectedColIds)
      }

      // Extract current column state
      const columnState = gridApi.getColumnState()
      const columnStatePrefs = extractColumnStatePreferences<
        TEntity,
        TColumnId
      >(columnState, columnDefs, store.viewportUnpinnedColumns)
      const columnOrder = extractColumnOrder<TEntity, TColumnId>(
        columnState,
        columnDefs
      )

      // Update store's column state synchronously
      store.updateColumnState(columnStatePrefs, columnOrder)

      // Refresh side panel if open. Skipped for pure visibility toggles: the
      // columns tool panel already updates the clicked checkbox itself, so a
      // refreshToolPanel() there is redundant — and it rebuilds the panel's
      // virtual list, which resets its scroll to the top. That made toggling a
      // column near the bottom of a long list snap the list back up (jarring).
      if (!skipRefresh) {
        refreshSidePanelIfOpen(gridApi)
      }

      // Save to backend (debounced). Mid-drag events (crossing the pinned
      // boundary fires columnPinned before the drop) defer to a single save
      // when the drag ends, so one gesture can't produce two PUTs.
      if (!skipSave) {
        if (store.isColumnDragInProgress) {
          store.deferSaveForColumnDrag()
        } else {
          store.saveState()
        }
      }
    }
)

/**
 * Handler for column pinned/unpinned events
 * This reorders columns and refreshes the side panel if needed
 */
export const handleColumnPinned = action(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string
  >(
    params: DataGridHandlerParams<
      TEntity,
      TColumnId,
      TSortableColumnId,
      TFilterKey
    >
  ) =>
    (event: ColumnPinnedEvent) => {
      const gridApi = event.api

      // Skip the reorder for viewport-driven pin changes (AG Grid's auto
      // unpin, and our own re-pin from handleGridSizeChanged): it would
      // rewrite the user's column order for a presentation-only change, and
      // the resulting 'api'-sourced columnMoved event would persist that
      // state via handleColumnMoved. handleTableEvent skips persistence for
      // both cases as well (peek here; handleTableEvent consumes).
      // AG Grid boundary: Column.getColId() returns a plain string for
      // TColumnId ids.
      const isViewportDriven =
        event.source === 'viewportSizeFeature' ||
        params.store.isViewportRepinPending(
          (event.columns ?? []).map(column => column.getColId() as TColumnId)
        )
      if (!isViewportDriven) {
        reorderColumnsRespectingPinnedState(gridApi)
      }

      // Save the column state
      handleTableEvent(params)(event)
    }
)

/**
 * AG Grid's ViewportSizeFeature demands pinned columns leave at least this
 * much center viewport before it starts auto-unpinning them.
 */
const VIEWPORT_MIN_CENTER_PX = 50

/**
 * Center-viewport width kept free when re-pinning viewport-unpinned columns:
 * AG Grid's minimum plus a small margin so a boundary-exact re-pin can't
 * flap against that rule.
 */
const VIEWPORT_REPIN_RESERVE_PX = VIEWPORT_MIN_CENTER_PX + 10

/**
 * Grid option callback (processUnpinnedColumns): chooses WHICH pinned columns
 * AG Grid auto-unpins when the viewport gets too narrow.
 *
 * AG Grid's default selection walks the left-pinned columns from the OUTSIDE
 * in, evicting the left-most — typically the column the user cares about
 * most — first. Recompute the selection so eviction starts at the boundary
 * with the center section (right-most left-pinned column, inner-most
 * right-pinned column) and works outward, using the same space arithmetic as
 * AG Grid's own overflow check. handleGridSizeChanged restores columns in
 * the reverse of this order when the viewport grows again.
 */
export function selectViewportUnpinColumns<TEntity extends object>(
  params: ProcessUnpinnedColumnsParams<TEntity>
): Column[] {
  const { api, viewportWidth } = params

  const displayedColumns = api.getAllDisplayedColumns()
  const leftPinned = displayedColumns.filter(col => col.getPinned() === 'left')
  const rightPinned = displayedColumns.filter(
    col => col.getPinned() === 'right'
  )

  const totalPinnedWidth = [...leftPinned, ...rightPinned].reduce(
    (total, col) => total + col.getActualWidth(),
    0
  )

  let spaceNecessary =
    totalPinnedWidth - (viewportWidth - VIEWPORT_MIN_CENTER_PX)
  if (spaceNecessary <= 0) {
    return []
  }

  // Candidates from the center boundary outward. Both lists are in display
  // order, so for the left side that means iterating from the end.
  const leftCandidates = [...leftPinned].reverse()
  const rightCandidates = rightPinned
  const columnsToRemove: Column[] = []
  let indexLeft = 0
  let indexRight = 0
  while (
    (indexLeft < leftCandidates.length ||
      indexRight < rightCandidates.length) &&
    spaceNecessary > 0
  ) {
    if (indexRight < rightCandidates.length) {
      const column = rightCandidates[indexRight++]
      if (column.getColDef().lockPinned !== true) {
        spaceNecessary -= column.getActualWidth()
        columnsToRemove.push(column)
      }
    }
    if (indexLeft < leftCandidates.length && spaceNecessary > 0) {
      const column = leftCandidates[indexLeft++]
      if (column.getColDef().lockPinned !== true) {
        spaceNecessary -= column.getActualWidth()
        columnsToRemove.push(column)
      }
    }
  }

  return columnsToRemove
}

/**
 * Builds the ordered list of columns to consider re-pinning when the viewport
 * grows, newest-evicted (outer-most) first.
 *
 * Two sources, because the in-memory record of AG Grid's auto-unpins only
 * covers evictions this session observed:
 *
 * 1. `store.viewportUnpinnedColumns` — columns seen being auto-unpinned,
 *    newest first (the reverse of selectViewportUnpinColumns' eviction walk).
 * 2. The saved preferences — any column the user's preferences say is pinned
 *    but that is currently unpinned. A user unpin always persists an explicit
 *    `pinned: null` (see extractColumnStatePreferences), so a mismatch here
 *    can only come from a viewport eviction. This covers the page that LOADS
 *    at a narrow width: the grid applies the pinned preferences and AG Grid
 *    evicts them again around the same tick, so nothing reliably lands in (1)
 *    and widening the window used to leave the columns unpinned until a
 *    second reload (AI-14923).
 *
 * Preference-derived candidates are ordered outer-most first — left-intent in
 * display order, right-intent reversed — mirroring (1)'s newest-first order,
 * since eviction walks from the center boundary outward.
 */
function collectViewportRepinCandidates<
  TEntity extends object,
  TColumnId extends string = string
>(
  columnState: ColumnState[],
  columnDefs: ColDef<TEntity>[],
  savedColumnState: Partial<Record<TColumnId, ColumnStatePreference>>,
  viewportUnpinnedColumns: ReadonlyMap<TColumnId, 'left' | 'right'>
): Array<[TColumnId, 'left' | 'right']> {
  const unpinnedColIds = new Set<string>()
  for (const col of columnState) {
    if (
      col.colId &&
      col.hide !== true &&
      normalizePinned(col.pinned) === null
    ) {
      unpinnedColIds.add(col.colId)
    }
  }

  const recorded: Array<[TColumnId, 'left' | 'right']> = []
  for (const [colId, side] of [...viewportUnpinnedColumns].reverse()) {
    if (unpinnedColIds.has(colId)) {
      recorded.push([colId, side])
    }
  }

  const recordedColIds = new Set<TColumnId>(recorded.map(([colId]) => colId))
  const fromPreferences: Array<[TColumnId, 'left' | 'right']> = []
  const rightIntent: Array<[TColumnId, 'left' | 'right']> = []
  for (const col of columnState) {
    // AG Grid boundary: ColumnState.colId is a plain string for TColumnId ids.
    const colId = col.colId as TColumnId | undefined
    if (!colId || !unpinnedColIds.has(colId) || recordedColIds.has(colId)) {
      continue
    }
    const colDef = columnDefs.find(def => (def.colId || def.field) === colId)
    if (colDef?.lockPinned === true) continue
    const side = resolveIntendedPinnedSide(savedColumnState[colId], colDef)
    if (side === 'left') {
      fromPreferences.push([colId, side])
    } else if (side === 'right') {
      rightIntent.unshift([colId, side])
    }
  }

  return [...recorded, ...fromPreferences, ...rightIntent]
}

/**
 * Handler for grid size changed events.
 *
 * AG Grid's ViewportSizeFeature auto-unpins columns when the viewport gets
 * too narrow, but never re-pins them when it grows again. This restores the
 * user's pinned intent (see collectViewportRepinCandidates) for every column
 * that fits the new width. The fit check is an estimate: if it overshoots, AG
 * Grid's own check reruns right after the pin (it observes the center
 * viewport's size, which pinning shrinks) and unpins again, which re-records
 * the intent — a single self-correcting pass, not a loop, since no new
 * gridSizeChanged fires until the grid element itself changes size.
 */
export const handleGridSizeChanged = action(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string
  >(
    params: DataGridHandlerParams<
      TEntity,
      TColumnId,
      TSortableColumnId,
      TFilterKey
    >
  ) =>
    (event: GridSizeChangedEvent) => {
      const { store, columnDefs } = params
      const gridApi = event.api

      const columnState = gridApi.getColumnState()
      const candidates = collectViewportRepinCandidates<TEntity, TColumnId>(
        columnState,
        columnDefs,
        store.columnState ?? {},
        store.viewportUnpinnedColumns
      )
      if (candidates.length === 0) {
        return
      }

      // Budget from the center viewport's real width — the exact quantity AG
      // Grid's eviction rule constrains. The event's clientWidth is the whole
      // grid div (sidebar strip, scrollbar, pinned sections included), which
      // overestimates free space and made re-pins flap during a shrink.
      const pixelRange = gridApi.getHorizontalPixelRange()
      const centerViewportWidth = pixelRange.right - pixelRange.left
      if (centerViewportWidth <= 0) {
        return
      }

      const widthByColId = new Map<string, number>()
      for (const col of columnState) {
        widthByColId.set(col.colId, col.width ?? 0)
      }

      // Re-pinned columns take their width out of the center viewport, and
      // what remains must stay above AG Grid's minimum.
      let budget = centerViewportWidth - VIEWPORT_REPIN_RESERVE_PX

      // Re-pin from the most recently evicted outward (LIFO — eviction walks
      // in from the pinned/center boundary, see selectViewportUnpinColumns)
      // and STOP at the first column that doesn't fit: letting a smaller,
      // earlier-evicted column leapfrog a bigger one would shuffle which
      // columns are pinned as the window resizes.
      const stateToApply: ColumnState[] = []
      const repinnedColIds: TColumnId[] = []
      for (const [colId, side] of candidates) {
        const width = widthByColId.get(colId) ?? 0
        if (width <= 0 || width > budget) {
          break
        }
        budget -= width
        stateToApply.push({ colId, pinned: side })
        repinnedColIds.push(colId)
      }

      if (stateToApply.length === 0) {
        return
      }

      // The apply produces an 'api'-sourced columnPinned event that AG Grid
      // dispatches asynchronously into handleColumnPinned ->
      // handleTableEvent; marking the colIds lets those handlers recognize
      // it as viewport bookkeeping so nothing in that cascade persists (the
      // preferences already hold exactly this intent).
      store.clearViewportUnpinned(repinnedColIds)
      store.markViewportRepinPending(repinnedColIds)
      gridApi.applyColumnState({ state: stateToApply })
    }
)

/**
 * Handler for column moved events
 */
export const handleColumnMoved = action(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string
  >(
    params: DataGridHandlerParams<
      TEntity,
      TColumnId,
      TSortableColumnId,
      TFilterKey
    >
  ) =>
    (event: ColumnMovedEvent) => {
      const gridApi = event.api
      const { columnDefs } = params

      if (!event.finished) {
        // Ignore intermediate move events
        return
      }

      // Handle restoration from gridOptionsChanged (e.g., during sort)
      //   if (event.source === 'gridOptionsChanged') {
      //     handleRestoreColumnState(params)(event)
      //     return
      //   }

      // A drag/drop within the columns tool panel triggers a panel rebuild
      // (refreshToolPanel, below) that resets the list scroll to the top, so the
      // list jumps and the user can lose sight of the item they just moved.
      // Capture the scroll position now (before the rebuild) so we can restore it.
      const restoreToolPanelScroll =
        event.source === 'toolPanelUi'
          ? captureToolPanelScroll(gridApi)
          : undefined

      // For toolPanelUi source, normalize pinning
      if (event.source === 'toolPanelUi') {
        normalizePinningFromToolPanel(gridApi, columnDefs, event)
      }

      // Save the column state (this also refreshes the tool panel)
      handleTableEvent(params)(event)

      // Restore the captured scroll position so the list stays exactly where it
      // was instead of snapping to the top.
      restoreToolPanelScroll?.()
    }
)

/**
 * Captures the columns tool panel's current scroll position and returns a
 * function that restores it after the panel has been refreshed.
 *
 * `refreshToolPanel()` rebuilds the virtual list and *replaces* its viewport
 * element, resetting scrollTop to the top — so restoring must re-query the (new)
 * viewport rather than hold a stale reference, and run on the next frame so it
 * lands after ag-grid's own post-refresh scroll handling. Scoped to this grid
 * via its grid-id so multiple grids on a page don't interfere.
 */
function captureToolPanelScroll<TEntity extends object>(
  gridApi: GridApi<TEntity>
): () => void {
  const findViewport = () =>
    document
      .querySelector(`[grid-id="${gridApi.getGridId()}"]`)
      ?.querySelector<HTMLElement>('.ag-column-select-virtual-list-viewport') ??
    null

  const scrollTop = findViewport()?.scrollTop ?? 0

  return () => {
    if (!scrollTop) return
    requestAnimationFrame(() => {
      const viewport = findViewport()
      if (viewport) viewport.scrollTop = scrollTop
    })
  }
}

/**
 * Handler for column resized events
 * Only saves state when the resize is finished (user released mouse)
 */
export const handleColumnResized = action(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string
  >(
    params: DataGridHandlerParams<
      TEntity,
      TColumnId,
      TSortableColumnId,
      TFilterKey
    >
  ) =>
    (event: ColumnResizedEvent) => {
      // Only save if the resize is finished (user released mouse)
      if (!event.finished) {
        return
      }

      // Save the column state
      handleTableEvent(params)(event)
    }
)

/**
 * Handler for column visibility change events
 */
export const handleColumnVisible = action(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string
  >(
    params: DataGridHandlerParams<
      TEntity,
      TColumnId,
      TSortableColumnId,
      TFilterKey
    >
  ) =>
    (event: ColumnVisibleEvent) => {
      // Save the column state. Skip the tool-panel refresh: the panel updates the
      // toggled checkbox on its own, and refreshing rebuilds its virtual list and
      // resets scroll to the top (snaps a long column list back up on toggle).
      handleTableEvent(params, { skipRefresh: true })(event)
    }
)

/**
 * Handler for sort changed events
 * Extracts and saves the sort model for both client-side and server-side row models.
 *
 * For client-side grids, this is the only place sort is persisted.
 *
 * For server-side grids, sort is also captured in the datasource's `getRows` callback.
 * However, when active filters produce zero results AG Grid skips the `getRows` call
 * entirely (there is nothing to fetch), so the sort change would otherwise never reach
 * the store.  By always extracting and persisting the sort here we guarantee the URL
 * and user-preferences stay in sync regardless of whether `getRows` fires.
 * `updateSortModel` is idempotent – duplicate calls with the same values are no-ops.
 */
export const handleSortChanged = action(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string
  >(
    params: DataGridHandlerParams<
      TEntity,
      TColumnId,
      TSortableColumnId,
      TFilterKey
    >
  ) =>
    (event: SortChangedEvent) => {
      const { store } = params
      const gridApi = event.api

      // Extract current sort state from AG Grid and persist it.
      // This must happen for ALL row model types so that the URL and user preferences
      // are updated even when the server-side datasource's getRows is not called
      // (e.g. when filters currently produce zero results).
      const columnState = gridApi.getColumnState()
      // Sort by AG Grid's sortIndex (ascending) so that the primary sort column is first.
      // sortIndex reflects the order in which the user applied multi-column sorts, not the
      // visual column order – so this is the correct way to identify the primary sort column.
      // Treat null/undefined sortIndex as Infinity so those columns sort last.
      const sortedColumns = columnState
        .filter(col => col.sort !== null && col.sort !== undefined)
        .sort((a, b) => (a.sortIndex ?? Infinity) - (b.sortIndex ?? Infinity))

      // Note: AG Grid supports multi-column sorting, but our store is designed for single-column sorting.
      // We only persist the first sorted column (lowest sortIndex = primary) to maintain consistency
      // with the store's data model.
      if (sortedColumns.length > 1) {
        const primaryColId = sortedColumns[0]?.colId

        store.logger.warn(
          `DataGrid: Multiple columns are sorted (${sortedColumns.length}); enforcing single-column sort and keeping only "${primaryColId}". ` +
            `Sorted columns: ${sortedColumns.map(c => c.colId).join(', ')}`
        )

        // Actively enforce single-column sort in the grid itself. `suppressMultiSort`
        // only stops the *user* from building a multi-sort by clicking headers; it does
        // not stop a multi-sort that arrives another way. The clearest example is the
        // column menu's "Reset Columns", which re-applies the column definitions — and
        // those definitions may declare a `sort` on more than one column. Left alone the
        // grid renders two sorted columns, contradicting our single-sort model. Clear the
        // sort on every column except the primary (lowest sortIndex). Re-applying column
        // state fires another sortChanged, but with a single sorted column it falls through
        // to the normal persistence path below, so this does not loop.
        gridApi.applyColumnState({
          state: columnState.map(col => ({
            colId: col.colId,
            sort: col.colId === primaryColId ? col.sort : null
          })),
          defaultState: { sort: null }
        })
      }

      const sortedColumn = sortedColumns[0]

      if (sortedColumn?.colId && sortedColumn.sort) {
        // Update store with new sort model.
        // AG Grid boundary: ColumnState types colId as string, but a sorted
        // column is necessarily one of the sortable TSortableColumnId ids.
        store.updateSortModel({
          colId: sortedColumn.colId as TSortableColumnId,
          sort: sortedColumn.sort
        })
      } else {
        // Clear sort model if no column is sorted
        store.updateSortModel(undefined)
      }

      // Sorting from the header leaves AG Grid's scroll offset alone, so a
      // user who was 70 rows down stays 70 rows down — now looking at an
      // unrelated stretch of a completely different ordering. Re-sorting is a
      // request for a new ordering, so send them to the start of it.
      //
      // Gated on `uiColumnSorted`, the source AG Grid uses for a header click
      // or the column menu. Sorts from anywhere else — saved preferences or
      // URL state applied on mount, `applyColumnState` above — arrive with a
      // different source and must not move the user, or this would undo the
      // scroll restoration in DataGrid.
      if (
        event.source === 'uiColumnSorted' &&
        gridApi.getDisplayedRowCount() > 0
      ) {
        gridApi.ensureIndexVisible(0, 'top')

        // Record where they now are, against the view they are now in (the
        // sort model was updated just above, so this stamps the new view).
        // Besides being true, this is what stops DataGrid's restore effect
        // from offering to move them somewhere else the moment it notices the
        // view changed.
        store.rememberScrollPosition(0)
      }

      // Save the column state (for any other column changes that might have occurred)
      handleTableEvent(params)(event)
    }
)

/**
 * Reorders columns so left-pinned columns come first, followed by unpinned, then right-pinned
 */
function reorderColumnsRespectingPinnedState<TEntity extends object>(
  gridApi: GridApi<TEntity>
): void {
  const currentState = gridApi.getColumnState()

  // Separate columns by pinned state
  const leftPinned = currentState.filter(c => c.pinned === 'left')
  const unpinned = currentState.filter(c => !c.pinned)
  const rightPinned = currentState.filter(c => c.pinned === 'right')

  // Combine in order: left pinned, unpinned, right pinned
  const reorderedState = [...leftPinned, ...unpinned, ...rightPinned]

  // Apply the reordered state
  gridApi.applyColumnState({
    state: reorderedState,
    applyOrder: true
  })
}

/**
 * Normalizes pinning when a column is moved via the tool panel
 * Ensures columns moved between pinned and unpinned sections get the correct pinned state
 */
function normalizePinningFromToolPanel<
  TEntity extends object,
  TColumnId extends string = string
>(
  gridApi: GridApi<TEntity>,
  columnDefs: ColDef<TEntity>[],
  event: ColumnMovedEvent
): void {
  if (!event.column) return

  const currentState = gridApi.getColumnState()
  const movedColId = event.column.getColId()
  const movedColIndex = currentState.findIndex(c => c.colId === movedColId)

  if (movedColIndex === -1) return

  const movedCol = currentState[movedColIndex]
  if (!movedCol) return

  // Create a map of column definitions for looking up lock flags
  const colDefMap = new Map<TColumnId, ColDef<TEntity>>()
  for (const colDef of columnDefs) {
    // AG Grid boundary: ColDef types colId/field as plain strings, while this
    // grid declares its column ids via the TColumnId union.
    const colId = (colDef.colId || colDef.field) as TColumnId | undefined
    if (colId) {
      colDefMap.set(colId, colDef)
    }
  }

  // Check if this column's pinning is locked.
  // AG Grid boundary: Column.getColId() returned a plain string for a
  // TColumnId id.
  const colDef = colDefMap.get(movedColId as TColumnId)
  if (colDef?.lockPinned === true) {
    // Don't modify pinning for locked columns
    return
  }

  // Find the boundaries of pinned regions
  // Exclude the moved column from this calculation since AG Grid may have already updated its state
  let lastLeftPinnedIndex = -1
  let firstUnpinnedIndex = -1
  let firstRightPinnedIndex = -1

  for (let i = 0; i < currentState.length; i++) {
    const col = currentState[i]
    if (!col) continue

    // Skip the moved column when determining boundaries
    if (col.colId === movedColId) continue

    if (col.pinned === 'left') {
      lastLeftPinnedIndex = i
    } else if (!col.pinned && firstUnpinnedIndex === -1) {
      firstUnpinnedIndex = i
    } else if (col.pinned === 'right' && firstRightPinnedIndex === -1) {
      firstRightPinnedIndex = i
    }
  }

  // Determine what the pinned state should be based on position
  let targetPinned: 'left' | 'right' | null = null

  // Check if moved into left-pinned section (at or before last left-pinned column)
  if (lastLeftPinnedIndex !== -1 && movedColIndex <= lastLeftPinnedIndex) {
    targetPinned = 'left'
  }
  // Check if moved into right-pinned section
  // This should be determined by whether the column is at or after the first right-pinned column
  // AND after any unpinned columns
  else if (firstRightPinnedIndex !== -1) {
    // If there are unpinned columns and we're before them, we're not in right-pinned
    if (firstUnpinnedIndex !== -1 && movedColIndex < firstUnpinnedIndex) {
      targetPinned = null
    }
    // If we're at or after the first right-pinned column, we're in right-pinned
    else if (movedColIndex >= firstRightPinnedIndex) {
      targetPinned = 'right'
    }
    // Otherwise we're in unpinned
    else {
      targetPinned = null
    }
  }
  // If no right-pinned columns exist, check if we're after left-pinned (unpinned section)
  else {
    targetPinned = null
  }

  const oldPinned = normalizePinned(movedCol.pinned)
  // If pinned state needs to change, update it
  if (oldPinned !== targetPinned) {
    gridApi.applyColumnState({
      state: [
        {
          colId: movedColId,
          pinned: targetPinned
        }
      ]
    })
    reorderColumnsRespectingPinnedState(gridApi)
  }
}

/**
 * Refreshes the side panel if it's currently open
 */
function refreshSidePanelIfOpen<TEntity extends object>(
  gridApi: GridApi<TEntity>
): void {
  // Refresh the side panel if it's open
  const toolPanelInstance = gridApi.getToolPanelInstance('columns')
  if (toolPanelInstance) {
    gridApi.refreshToolPanel()
  }
}
