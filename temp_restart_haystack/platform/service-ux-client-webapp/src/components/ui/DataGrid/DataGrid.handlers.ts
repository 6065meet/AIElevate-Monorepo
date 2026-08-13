import type {
  CellFocusedEvent,
  ColDef,
  ColumnMovedEvent,
  ColumnPinnedEvent,
  ColumnPinnedType,
  ColumnResizedEvent,
  ColumnState,
  ColumnVisibleEvent,
  GridApi,
  GridReadyEvent,
  RowClickedEvent,
  SortChangedEvent,
  ToolPanelVisibleChangedEvent
} from 'ag-grid-community'
import { action } from 'mobx'
import type { ColumnStatePreference } from '@/library-common-resources/types/dataGridState'
import type { BaseDataGridStore } from '@/src/stores/GridStore'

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
 * Handler for grid ready events
 * Applies saved column state, sort state, and sets up server-side datasource if needed
 *
 * @param store - The grid store
 * @param columnDefs - Column definitions
 * @param cleanupListenerRef - Ref to store cleanup function for event listeners
 * @returns Event handler function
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
 *
 * @param store - The grid store
 * @returns Event handler function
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
 *
 * @param onRowClicked - Optional callback to invoke if the click should be handled
 * @returns Event handler function
 */
export const handleRowClicked = action(
  <TEntity extends object>(
    onRowClicked?: (event: RowClickedEvent<TEntity>) => void
  ) =>
    (event: RowClickedEvent<TEntity>) => {
      // Ignore clicks on interactive cells to prevent opening modals/actions
      // when clicking interactive elements like action menus or buttons
      const target = event.event?.target
      if (
        target instanceof HTMLElement &&
        target.closest('.cell-interactive')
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
 * Handler for cell focused event to make focusable elements within cells keyboard-accessible
 * This allows buttons and other interactive elements (like action menus) to be focused via Tab key
 *
 * @returns Event handler function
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
    ) as HTMLElement
    if (focusable) {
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
 * Extracts column state preferences from AG Grid column state
 * Only includes preferences for columns that are not locked
 */
function extractColumnStatePreferences<
  TEntity extends object,
  TColumnId extends string = string
>(
  columnState: ColumnState[],
  columnDefs: ColDef<TEntity>[]
): Partial<Record<TColumnId, ColumnStatePreference>> {
  const preferences: Partial<Record<TColumnId, ColumnStatePreference>> = {}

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
      const normalized = normalizePinned(col.pinned)
      if (normalized !== null) {
        pref.pinned = normalized
      }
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

    // Skip if position is locked
    if (colDef?.lockPosition === true) continue

    columnOrder.push(colId)
  }

  return columnOrder
}

/**
 * Unified handler for table events (column moved, resized, pinned, visibility, sort)
 * This centralizes all column state management logic in one place
 *
 * @param params - Handler parameters with store and columnDefs
 * @param options - Optional configuration for the handler
 * @param options.skipSave - If true, skips saving column state (useful during restoration)
 * @returns Event handler function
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
    options?: { skipSave?: boolean }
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

      // Extract current column state
      const columnState = gridApi.getColumnState()
      const columnStatePrefs = extractColumnStatePreferences<
        TEntity,
        TColumnId
      >(columnState, columnDefs)
      const columnOrder = extractColumnOrder<TEntity, TColumnId>(
        columnState,
        columnDefs
      )

      // Update store's column state synchronously
      store.updateColumnState(columnStatePrefs, columnOrder)

      // Refresh side panel if open
      refreshSidePanelIfOpen(gridApi)

      // Save to backend (debounced)
      if (!skipSave) {
        store.saveState()
      }
    }
)

/**
 * Handler for column pinned/unpinned events
 * This reorders columns and refreshes the side panel if needed
 *
 * @param params - Handler parameters with store and columnDefs
 * @returns Event handler function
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

      reorderColumnsRespectingPinnedState(gridApi)

      // Save the column state
      handleTableEvent(params)(event)
    }
)

/**
 * Handler for column moved events
 *
 * @param params - Handler parameters with store and columnDefs
 * @returns Event handler function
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

      // For toolPanelUi source, normalize pinning
      if (event.source === 'toolPanelUi') {
        normalizePinningFromToolPanel(gridApi, columnDefs, event)
      }

      // Save the column state
      handleTableEvent(params)(event)
    }
)

/**
 * Handler for column resized events
 * Only saves state when the resize is finished (user released mouse)
 *
 * @param params - Handler parameters with store, gridApi, and columnDefs
 * @returns Event handler function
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
 *
 * @param params - Handler parameters with store, gridApi, and columnDefs
 * @returns Event handler function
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
      // Save the column state
      handleTableEvent(params)(event)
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
 *
 * @param params - Handler parameters with store, gridApi, and columnDefs
 * @returns Event handler function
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
        store.logger.warn(
          `DataGrid: Multiple columns are sorted (${sortedColumns.length}), but only the first sorted column will be persisted. ` +
            `Sorted columns: ${sortedColumns.map(c => c.colId).join(', ')}`
        )
      }

      const sortedColumn = sortedColumns[0]

      if (sortedColumn?.colId && sortedColumn.sort) {
        // Update store with new sort model
        store.updateSortModel({
          colId: sortedColumn.colId as TSortableColumnId,
          sort: sortedColumn.sort
        })
      } else {
        // Clear sort model if no column is sorted
        store.updateSortModel(undefined)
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
    const colId = (colDef.colId || colDef.field) as TColumnId | undefined
    if (colId) {
      colDefMap.set(colId, colDef)
    }
  }

  // Check if this column's pinning is locked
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
