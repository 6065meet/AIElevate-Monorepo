import type {
  ColDef,
  ColumnMovedEvent,
  ColumnPinnedEvent,
  ColumnPinnedType,
  ColumnVisibleEvent,
  GridReadyEvent,
  RowClassParams,
  RowClickedEvent,
  ToolPanelClassParams
} from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useMemo, useRef } from 'react'
import { DataGridSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { useDarkMode } from '@/service-design-system'
import { Loader } from '@/src/components/ui/Loader'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { BaseDataGridStore } from '@/src/stores/GridStore/BaseDataGridStore'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import {
  createAgGridColumnsSidebar,
  createAgGridTheme
} from '@/src/utils/agGridTheme'
import { DataGridFilters } from './DataGridFilters'
import { DataGridSkeleton } from './DataGridSkeleton'

/**
 * UI customizations for a filter
 */
export interface FilterUIConfig {
  /**
   * Custom renderer for filter options
   * Allows rendering options with icons, formatting, etc.
   */
  renderOption?: (value: string, label: string) => React.ReactNode
  /**
   * Additional UI customizations can be added here in the future
   * Examples: custom icons, tooltips, disabled states, etc.
   */
}

/**
 * Props for the DataGrid component
 * @template TData - The type of data for each row in the grid
 */
export interface DataGridProps<TData> {
  /**
   * Ref to the AgGridReact instance
   */
  ref?: React.RefObject<AgGridReact<TData>>
  /**
   * Store that provides column definitions, datasource, filters, and state
   */
  store: TData extends object ? BaseDataGridStore<TData> : never

  /**
   * Column definitions for the grid
   * Function that takes translations and returns column definitions
   */
  createColumnDefinitions: (
    t: ReturnType<typeof useTypedI18n>['t']
  ) => ColDef<TData>[]

  /**
   * Optional UI customizations for filters by filter key
   * Allows customizing how filter options are rendered and other UI aspects
   */
  filterUIOverrides?: Record<string, FilterUIConfig>

  /**
   * Callback for row clicked events
   */
  onRowClicked?: (event: RowClickedEvent<TData>) => void

  /**
   * Function to get row CSS class(es)
   */
  getRowClass?: (params: RowClassParams<TData>) => string | string[] | undefined

  /**
   * Test ID key for testing
   */
  testIdKey?: string
}

/**
 * Generic AG Grid component with common configuration supporting both server-side and client-side row models
 *
 * This component wraps AG Grid with standard configuration for:
 * - Server-side row model with datasource OR client-side row model with rowData
 * - Client-side sorting (when using clientSide row model)
 * - Dark mode theme support
 * - Column tool panel sidebar
 * - Error handling (critical errors throw, fetch errors show toast)
 * - Standard grid styling and behavior
 * - Filter management via store
 *
 * @template TData - The type of data for each row in the grid
 *
 * @example Server-side with filters
 * ```tsx
 * <DataGrid
 *   store={contractChargesStore}
 *   createColumnDefinitions={createColumnDefinitions}
 *   getRowId={(params) => params.data.id}
 * />
 * ```
 *
 * @example Client-side with sorting
 * ```tsx
 * <DataGrid
 *   store={store}
 *   rowModelType="clientSide"
 *   rowData={data}
 *   createColumnDefinitions={createColumnDefinitions}
 *   getRowId={(params) => params.data.id}
 * />
 * ```
 */
export const DataGrid = observer(function DataGrid<TData>({
  ref,
  store,
  createColumnDefinitions,
  filterUIOverrides,
  onRowClicked,
  getRowClass,
  testIdKey
}: DataGridProps<TData>) {
  const darkMode = useDarkMode()
  const { toast } = useToast()
  const { t } = useTypedI18n()
  const internalRef = useRef<AgGridReact<TData>>(null)
  const gridRef = ref || internalRef

  const columnDefs = useMemo(
    () => createColumnDefinitions(t),
    [createColumnDefinitions, t]
  )

  /**
   * Set up refresh callback for filter changes
   * Supports multiple DataGrid instances sharing the same store by using add/remove pattern.
   * Each instance registers its own callback, and the store triggers all of them when filters change.
   */
  useEffect(() => {
    const refreshGrid = () => {
      const api = gridRef.current?.api
      if (api && store.rowModelType === 'serverSide') {
        api.refreshServerSide({ purge: true })
      }
    }

    // Register the refresh callback and get cleanup function
    const cleanup = store.addRefreshCallback(refreshGrid)

    // Clean up on unmount
    return cleanup
  }, [store, gridRef])

  /**
   * Configure sidebar with columns tool panel
   * Memoized to prevent sidebar from closing during re-renders (e.g., when fetching more data)
   */
  const sideBar = useMemo(
    () => createAgGridColumnsSidebar(store.columnsToolPanelLabel),
    [store.columnsToolPanelLabel]
  )

  /**
   * Create AG Grid theme based on dark mode with custom cell padding
   */
  const theme = useMemo(() => createAgGridTheme(darkMode), [darkMode])

  /**
   * Initialize the grid store on mount and clean up on unmount
   * The store instance is cached and reused, so we don't want to re-initialize on every render
   */
  useEffect(() => {
    store.init()
  }, [store])

  /**
   * Handle grid ready event
   */
  const onGridReady = (params: GridReadyEvent) => {
    // Apply persisted sort state if available
    if (store.sortModel) {
      params.api.applyColumnState({
        state: [
          {
            colId: store.sortModel.colId,
            sort: store.sortModel.sort
          }
        ],
        defaultState: { sort: null }
      })
    }

    // Set the server-side datasource only for server-side row model
    if (store.rowModelType === 'serverSide' && store.serverSideDatasource) {
      params.api.setGridOption(
        'serverSideDatasource',
        store.serverSideDatasource
      )
    }
  }

  /**
   * Handle column pinned/unpinned event
   * Reorders columns so left-pinned columns come first, followed by unpinned, then right-pinned
   * Refreshes the side panel if it's open to update the UI
   */
  const onColumnPinned = (event: ColumnPinnedEvent) => {
    const columnState = event.api.getColumnState()

    // Separate columns by pinned state
    const leftPinned = columnState.filter(col => col.pinned === 'left')
    const unpinned = columnState.filter(col => !col.pinned)
    const rightPinned = columnState.filter(col => col.pinned === 'right')

    // Reorder: left-pinned, unpinned, right-pinned
    const reorderedColumns = [...leftPinned, ...unpinned, ...rightPinned]

    // Apply the new column order
    event.api.applyColumnState({
      state: reorderedColumns,
      applyOrder: true
    })

    // Refresh the side panel if it's open
    const toolPanelInstance = event.api.getToolPanelInstance('columns')
    if (toolPanelInstance) {
      event.api.refreshToolPanel()
    }

    // Notify column state changed
    store.onColumnStateChanged?.()
  }

  /**
   * Handle column moved event (dragged in sidebar)
   * Updates the pinned state if the column is moved between different pinned regions
   */
  const onColumnMoved = (event: ColumnMovedEvent) => {
    // Only process if the move was from the tool panel (sidebar)
    if (!event.source || event.source !== 'toolPanelUi') {
      return
    }

    const columnState = event.api.getColumnState()
    const movedColumn = event.column

    if (!movedColumn) {
      return
    }

    // Find the index of the moved column
    const movedIndex = columnState.findIndex(
      col => col.colId === movedColumn.getColId()
    )

    if (movedIndex === -1) {
      return
    }

    // Helper to normalize pinned state
    const normalizePinned = (
      pinned: ColumnPinnedType
    ): 'left' | 'right' | null => {
      if (pinned === 'left' || pinned === 'right') {
        return pinned
      }
      // AG Grid uses false to represent unpinned columns
      return null
    }

    // Determine the pinned state based on neighboring columns
    let newPinnedState: ColumnPinnedType

    // Check previous column
    const prevColumn = movedIndex > 0 ? columnState[movedIndex - 1] : null
    // Check next column
    const nextColumn =
      movedIndex < columnState.length - 1 ? columnState[movedIndex + 1] : null

    if (prevColumn && nextColumn) {
      // Column is between two other columns
      const prevPinned = normalizePinned(prevColumn.pinned)
      const nextPinned = normalizePinned(nextColumn.pinned)

      if (prevPinned === nextPinned) {
        // Both neighbors have the same pinned state
        newPinnedState = prevPinned
      } else if (prevPinned === 'left' && nextPinned === null) {
        // Between left-pinned and unpinned - should be unpinned
        newPinnedState = null
      } else if (prevPinned === null && nextPinned === 'right') {
        // Between unpinned and right-pinned - should be unpinned
        newPinnedState = null
      } else if (prevPinned === 'left' && nextPinned === 'right') {
        // Between left-pinned and right-pinned - should be unpinned
        newPinnedState = null
      }
    } else if (prevColumn && !nextColumn) {
      // At the end - take the previous column's state
      newPinnedState = normalizePinned(prevColumn.pinned)
    } else if (!prevColumn && nextColumn) {
      // At the beginning - take the next column's state
      newPinnedState = normalizePinned(nextColumn.pinned)
    }

    // Only update if the pinned state needs to change
    const currentPinned = normalizePinned(columnState[movedIndex].pinned)
    if (newPinnedState !== undefined && newPinnedState !== currentPinned) {
      // Update the column's pinned state
      const updatedState = columnState.map(col => {
        if (col.colId === movedColumn.getColId()) {
          return { ...col, pinned: newPinnedState }
        }
        return col
      })

      event.api.applyColumnState({
        state: updatedState,
        applyOrder: true
      })

      // Notify column state changed
      store.onColumnStateChanged?.()
    }
  }

  /**
   * Handle column visible event
   */
  const onColumnVisible = (event: ColumnVisibleEvent) => {
    // Notify column state changed
    store.onColumnStateChanged?.()
  }

  /**
   * Throw critical errors
   */
  useEffect(() => {
    if (store.error) {
      throw store.error
    }
  }, [store.error])

  /**
   * Show toast for fetch errors
   */
  useEffect(() => {
    if (store.fetchError) {
      toast({
        variant: 'destructive',
        title:
          store.fetchErrorTitle ?? t('components.dataGrid.fetchError.title'),
        description:
          store.fetchErrorDescription ??
          t('components.dataGrid.fetchError.description')
      })
      store.clearFetchError()
    }
  }, [
    store.fetchError,
    store.fetchErrorTitle,
    store.fetchErrorDescription,
    toast,
    t
  ])

  return (
    <div
      className="flex flex-col gap-4 h-full"
      data-testid={DataGridSelectors.container}
      data-testid-key={testIdKey}
    >
      {/* Filters */}
      <DataGridFilters store={store} filterUIOverrides={filterUIOverrides} />

      {/* Grid with Loader */}
      <Loader
        stores={store.gridLoader}
        minLoadTime={store.minLoadingTimeMs}
        loadingComponent={<DataGridSkeleton />}
      >
        <div className="flex flex-col h-full flex-1 min-h-0 data-grid">
          <AgGridReact<TData>
            ref={gridRef}
            theme={theme}
            columnDefs={columnDefs}
            defaultColDef={{
              sortable: store.rowModelType === 'clientSide',
              filter: false,
              resizable: true,
              minWidth: 100,
              ...cellTextMode('ellipsis'),
              toolPanelClass: (params: ToolPanelClassParams<TData>) =>
                params.column?.isPinned() ? 'pinned-column-toolpanel' : '',
              ...store.defaultColDef
            }}
            rowModelType={store.rowModelType}
            rowData={
              store.rowModelType === 'clientSide' ? store.rowData : undefined
            }
            {...(store.rowModelType === 'serverSide' && {
              serverSideInitialRowCount: store.serverSideInitialRowCount,
              cacheBlockSize: store.cacheBlockSize
            })}
            allowDragFromColumnsToolPanel={true}
            suppressDragLeaveHidesColumns={true}
            sideBar={sideBar}
            onGridReady={onGridReady}
            onColumnPinned={onColumnPinned}
            onColumnMoved={onColumnMoved}
            onColumnVisible={onColumnVisible}
            onRowClicked={onRowClicked}
            getRowId={store.getRowId}
            getRowClass={getRowClass}
            animateRows
            domLayout="normal"
            headerHeight={store.headerHeight}
            rowHeight={store.rowHeight}
            loading={false}
            noRowsOverlayComponent={store.noRowsOverlayComponent}
            enableCellTextSelection
            ensureDomOrder
          />
        </div>
      </Loader>
    </div>
  )
})
