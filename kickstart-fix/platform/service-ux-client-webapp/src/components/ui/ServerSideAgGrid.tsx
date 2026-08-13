import type {
  ColDef,
  ColumnMovedEvent,
  ColumnPinnedEvent,
  ColumnPinnedType,
  GetRowIdParams,
  GridReadyEvent,
  IServerSideDatasource,
  ToolPanelClassParams
} from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import type { Ref } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useDarkMode } from '@/service-design-system'
import TableDataLoadingOverlay from '@/src/components/ui/TableDataLoadingOverlay'
import TableNoRowsOverlay from '@/src/components/ui/TableNoRowsOverlay'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  createAgGridColumnsSidebar,
  createAgGridTheme
} from '@/src/utils/agGridTheme'
import PageContentBody from './PageContentBody'

/**
 * Props for the ServerSideAgGrid component
 * @template TData - The type of data for each row in the grid
 */
export interface ServerSideAgGridProps<TData> {
  /**
   * Ref to the AgGridReact instance
   */
  ref?: Ref<AgGridReact<TData>>

  /**
   * Column definitions for the grid
   */
  columnDefs: ColDef<TData>[]

  /**
   * Factory function to create the server-side datasource
   */
  createDatasource: () => IServerSideDatasource

  /**
   * Function to extract unique row ID from row data
   */
  getRowId: (params: GetRowIdParams<TData>) => string

  /**
   * Error from the store that should throw (e.g., critical errors)
   */
  error?: Error | null

  /**
   * Fetch error that should show a toast notification
   */
  fetchError?: Error | string | null

  /**
   * Function to clear the fetch error after displaying toast
   */
  clearFetchError?: () => void

  /**
   * Optional title for the fetch error toast (already translated)
   * @default Uses generic error message from translations
   */
  fetchErrorTitle?: string

  /**
   * Optional description for the fetch error toast (already translated)
   * @default Uses generic error message from translations
   */
  fetchErrorDescription?: string

  /**
   * Optional label for the columns tool panel (already translated)
   * @default "Columns"
   */
  columnsToolPanelLabel?: string

  /**
   * Optional className for the outer container
   */
  className?: string

  /**
   * Initial row count for server-side row model
   * @default 50
   */
  serverSideInitialRowCount?: number

  /**
   * Cache block size (number of rows per block)
   * @default 50
   */
  cacheBlockSize?: number

  /**
   * Maximum number of blocks to keep in cache
   * @default 10
   */
  maxBlocksInCache?: number

  /**
   * Header height in pixels
   * @default 48
   */
  headerHeight?: number

  /**
   * Row height in pixels
   * @default undefined (AG Grid default)
   */
  rowHeight?: number

  /**
   * Default column definitions to override the component's defaults
   * These will be merged with the component's default settings
   */
  defaultColDef?: ColDef<TData>

  /**
   * Whether the grid is in a loading state
   */
  loading?: boolean

  /**
   * Whether the initial load has completed
   * Used to control fade-in animation - only animate on initial load, not on refetch
   */
  isInitialLoadComplete?: boolean

  /**
   * Custom component to display when there are no rows
   * @default TableNoRowsOverlay
   */
  noRowsOverlayComponent?: React.FC

  /**
   * Custom component to display when loading data
   * @default TableDataLoadingOverlay
   */
  loadingOverlayComponent?: React.FC
}

/**
 * Generic server-side AG Grid component with common configuration
 *
 * This component wraps AG Grid with standard configuration for:
 * - Server-side row model with datasource
 * - Dark mode theme support
 * - Column tool panel sidebar
 * - Error handling (critical errors throw, fetch errors show toast)
 * - Standard grid styling and behavior
 *
 * @template TData - The type of data for each row in the grid
 *
 * @example
 * ```tsx
 * <ServerSideAgGrid
 *   columnDefs={columnDefs}
 *   createDatasource={() => store.createDatasource()}
 *   getRowId={(params) => params.data.id}
 *   error={store.error}
 *   fetchError={store.fetchError}
 *   clearFetchError={() => store.clearFetchError()}
 * />
 * ```
 */
export function ServerSideAgGrid<TData>({
  ref,
  columnDefs,
  createDatasource,
  getRowId,
  error,
  fetchError,
  clearFetchError,
  fetchErrorTitle,
  fetchErrorDescription,
  columnsToolPanelLabel,
  className = 'flex flex-col h-full',
  serverSideInitialRowCount = 50,
  cacheBlockSize = 50,
  maxBlocksInCache = 10,
  headerHeight = 48,
  rowHeight,
  defaultColDef,
  loading,
  isInitialLoadComplete = false,
  noRowsOverlayComponent = TableNoRowsOverlay,
  loadingOverlayComponent = TableDataLoadingOverlay
}: ServerSideAgGridProps<TData>) {
  const darkMode = useDarkMode()
  const { toast } = useToast()
  const { t } = useTypedI18n()
  const internalRef = useRef<AgGridReact<TData>>(null)
  const gridRef = ref || internalRef
  const [hasLoaded, setHasLoaded] = useState(false)

  /**
   * Configure sidebar with columns tool panel
   * Memoized to prevent sidebar from closing during re-renders (e.g., when fetching more data)
   */
  const sideBar = useMemo(
    () => createAgGridColumnsSidebar(columnsToolPanelLabel ?? 'Columns'),
    [columnsToolPanelLabel]
  )

  /**
   * Create AG Grid theme based on dark mode with custom cell padding
   */
  const theme = useMemo(() => createAgGridTheme(darkMode), [darkMode])

  /**
   * Handle grid ready event
   */
  const onGridReady = (params: GridReadyEvent) => {
    // Set the server-side datasource
    params.api.setGridOption('serverSideDatasource', createDatasource())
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
    }
  }

  /**
   * Track when initial load completes
   * Only triggers fade-in animation once on initial load, not on subsequent refetches
   */
  useEffect(() => {
    if (isInitialLoadComplete && !hasLoaded) {
      setHasLoaded(true)
    }
  }, [isInitialLoadComplete, hasLoaded])

  /**
   * Throw critical errors
   */
  useEffect(() => {
    if (error) {
      throw error
    }
  }, [error])

  /**
   * Show toast for fetch errors
   */
  useEffect(() => {
    if (fetchError) {
      toast({
        variant: 'destructive',
        title:
          fetchErrorTitle ?? t('components.serverSideAgGrid.fetchError.title'),
        description:
          fetchErrorDescription ??
          t('components.serverSideAgGrid.fetchError.description')
      })
      clearFetchError?.()
    }
  }, [
    fetchError,
    toast,
    fetchErrorTitle,
    fetchErrorDescription,
    clearFetchError,
    t
  ])

  return (
    <PageContentBody className={className}>
      <div
        className="flex-1 min-h-0 server-side-ag-grid transition-opacity duration-300 delay-100"
        style={{ opacity: hasLoaded ? 1 : 0 }}
      >
        <AgGridReact<TData>
          ref={gridRef}
          theme={theme}
          columnDefs={columnDefs}
          defaultColDef={{
            sortable: false,
            filter: false,
            resizable: true,
            wrapText: true,
            autoHeight: true,
            minWidth: 100,
            toolPanelClass: (params: ToolPanelClassParams<TData>) =>
              params.column?.isPinned() ? 'pinned-column-toolpanel' : '',
            ...defaultColDef
          }}
          rowModelType="serverSide"
          serverSideInitialRowCount={serverSideInitialRowCount}
          cacheBlockSize={cacheBlockSize}
          maxBlocksInCache={maxBlocksInCache}
          allowDragFromColumnsToolPanel={true}
          suppressDragLeaveHidesColumns={true}
          sideBar={sideBar}
          onGridReady={onGridReady}
          onColumnPinned={onColumnPinned}
          onColumnMoved={onColumnMoved}
          getRowId={getRowId}
          animateRows
          domLayout="normal"
          headerHeight={headerHeight}
          rowHeight={rowHeight}
          loading={loading && !isInitialLoadComplete}
          noRowsOverlayComponent={noRowsOverlayComponent}
          loadingOverlayComponent={loadingOverlayComponent}
          enableCellTextSelection
          ensureDomOrder
        />
      </div>
    </PageContentBody>
  )
}
