import type { ColDef, IOverlayParams } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useMemo, useRef, useState } from 'react'
import { DataGridSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { useDarkMode } from '@/service-design-system'
import { Loader } from '@/src/components/ui/Loader'
import { DefaultError } from '@/src/components/ui/LoaderDefaults'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { BaseUrlState } from '@/src/stores/GridStore'
import type { BaseDataGridStore } from '@/src/stores/GridStore/BaseDataGridStore'
import { createAgGridGetLocaleText } from '@/src/utils/agGridLocale'
import {
  createAgGridColumnsSidebar,
  createAgGridTheme
} from '@/src/utils/agGridTheme'
import {
  type DataGridHandlerParams,
  handleCellFocused,
  handleColumnMoved,
  handleColumnPinned,
  handleColumnResized,
  handleColumnVisible,
  handleGridReady,
  handleRowClicked,
  handleSortChanged,
  handleToolPanelVisibleChanged
} from './DataGrid.handlers'
import { DataGridFilters } from './DataGridFilters'
import { DataGridNoRowsOverlay } from './DataGridNoRowsOverlay'
import type { DataGridProps } from './DataGridProps'
import { DataGridSkeleton } from './DataGridSkeleton'
import { DataGridUrlState } from './DataGridUrlState'

/**
 * Helper to safely create handler params for AG Grid event handlers
 * This handles TypeScript's strict variance checking for generic types
 */
function createHandlerParams<
  TData extends object,
  TColumnId extends string,
  TSortableColumnId extends TColumnId,
  TFilterKey extends string
>(
  store: BaseDataGridStore<TData, TColumnId, TSortableColumnId, TFilterKey>,
  columnDefs: ColDef<TData>[]
): DataGridHandlerParams<TData, TColumnId, TSortableColumnId, TFilterKey> {
  // TypeScript's strict variance checking doesn't allow TData to be directly assigned to
  // the handler params even though TData extends object. This cast is safe because we're
  // maintaining the same generic type throughout.
  return {
    store,
    columnDefs
  } as DataGridHandlerParams<TData, TColumnId, TSortableColumnId, TFilterKey>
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
export const DataGrid = observer(function DataGrid<
  TData extends object,
  TColumnId extends string = string,
  TSortableColumnId extends TColumnId = TColumnId,
  TFilterKey extends string = string,
  TUrlState extends
    BaseUrlState<TSortableColumnId> = BaseUrlState<TSortableColumnId>
>({
  ref,
  store,
  createColumnDefinitions,
  filterUIOverrides,
  customActions,
  onRowClicked,
  onFirstDataRendered,
  getRowClass,
  testIdKey,
  urlSync,
  clearCacheOnMount = true
}: DataGridProps<TData, TColumnId, TSortableColumnId, TFilterKey, TUrlState>) {
  const darkMode = useDarkMode()
  const { toast } = useToast()
  const { t, i18n } = useTypedI18n()
  const internalRef = useRef<AgGridReact<TData>>(null)
  const gridRef = ref || internalRef

  // Component-level loading state to cover AG Grid's native skeleton during initial mount
  // This is separate from store.gridLoader because the store persists across navigation
  // and may already have data loaded, but AG Grid still shows its skeleton on mount
  const [isComponentLoading, setIsComponentLoading] = useState(true)

  // Track if this component instance has seen a successful fetch yet
  // This is separate from store.fetchCount because the store persists across navigation
  const [hasCompletedFirstFetch, setHasCompletedFirstFetch] = useState(false)

  // Track if animations should be enabled (separate from store state to handle navigation)
  // Animations are disabled initially to prevent flickering on mount, even if store has data
  const [shouldEnableAnimations, setShouldEnableAnimations] = useState(false)

  const isClientOverlayBlockedNow =
    store.rowModelType === 'clientSide' &&
    (!store.hasReceivedClientData ||
      store.isLoading ||
      store.filterLoader.isLoading ||
      isComponentLoading)

  // Clear cache and search input on mount if enabled (runs once per component mount)
  // This ensures fresh data and search state each time the component loads
  useEffect(() => {
    if (clearCacheOnMount) {
      store.clearPageCache()
      store.clearSearchInput()
    }
  }, [])

  // Clear component loading state after grid is ready
  // We do this on a microtask to ensure AG Grid has mounted
  useEffect(() => {
    Promise.resolve().then(() => {
      setIsComponentLoading(false)
    })
  }, [])

  // Track when first successful fetch completes for this component instance
  useEffect(() => {
    if (store.fetchCount > 0 && !hasCompletedFirstFetch) {
      setHasCompletedFirstFetch(true)
    }
  }, [store.fetchCount, hasCompletedFirstFetch])

  // Create the locale text callback for AG Grid
  const getLocaleText = useMemo(
    () => createAgGridGetLocaleText(store.rootStore.i18nHelpers),
    [store.rootStore.i18nHelpers]
  )
  const cleanupListenerRef = useRef<(() => void) | null>(null)
  const initialColumnDefsRef = useRef<ColDef[] | null>(null)
  const strippedColumnDefsRef = useRef<ColDef[] | null>(null)

  // Create columnDefs once on first render with sort properties
  // Then strip sort properties and cache the result to prevent AG Grid from seeing changes
  const columnDefs = useMemo(() => {
    // First render: create and cache columnDefs with sort properties
    if (!initialColumnDefsRef.current) {
      initialColumnDefsRef.current = createColumnDefinitions(t, store)
      return initialColumnDefsRef.current
    }

    // After applyColumnState has extracted the sort: strip sort properties and cache the result
    // Use hasAppliedColumnState instead of isInitialLoadComplete because we need to wait
    // until AFTER the sort has been extracted from columnDefs
    if (store.hasAppliedColumnState && !strippedColumnDefsRef.current) {
      strippedColumnDefsRef.current = initialColumnDefsRef.current.map(def => {
        const { sort, ...rest } = def
        return rest
      })
      return strippedColumnDefsRef.current
    }

    // Return whichever version we have cached
    return strippedColumnDefsRef.current || initialColumnDefsRef.current
  }, [createColumnDefinitions, t, store, store.hasAppliedColumnState])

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
   * Enable animations 1 second after grid is ready
   * This prevents column/row animations from showing during initial mount/navigation,
   * even when the store already has data loaded (e.g., returning to a previously visited page)
   */
  useEffect(() => {
    if (store.isInitialMountComplete) {
      const timer = setTimeout(() => {
        setShouldEnableAnimations(true)
      }, 1000)

      return () => clearTimeout(timer)
    } else {
      setShouldEnableAnimations(false)
    }
  }, [store.isInitialMountComplete])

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
   * Use DataGridNoRowsOverlay as default if no custom overlay is provided
   */
  const NoRowsOverlay = useMemo(
    () => store.noRowsOverlayComponent ?? DataGridNoRowsOverlay,
    [store.noRowsOverlayComponent]
  )

  /**
   * Prepare translations for the overlay component
   */
  const noRowsOverlayParams = useMemo(
    () => ({
      store,
      translations: {
        noData: t('common.noData'),
        tryRemovingFilters: t(
          'components.dataGrid.noResults.tryRemovingFilters'
        )
      },
      customEmptyMessage: store.customEmptyMessage
    }),
    // i18n.language ensures translated strings are recomputed when the locale changes,
    // since t's function reference may stay stable across language switches
    [store, t, i18n.language]
  )

  /**
   * Selector that routes both the "no data" and "no matching rows" (filtered) overlay
   * types to our custom DataGridNoRowsOverlay. This covers two AG Grid overlay types:
   *   - `noRows`: shown when rowData is empty
   *   - `noMatchingRows`: shown when quickFilter/column filters reduce visible rows to 0
   * Both are handled identically; DataGridNoRowsOverlay reads store.searchInput /
   * store.selectedFilters to decide whether to render the filter hint subtitle.
   */
  const overlayComponentSelector = useMemo(
    () => (params: IOverlayParams) => {
      if (
        params.overlayType === 'noRows' ||
        params.overlayType === 'noMatchingRows'
      ) {
        return { component: NoRowsOverlay, params: noRowsOverlayParams }
      }
      return undefined
    },
    [NoRowsOverlay, noRowsOverlayParams]
  )

  /**
   * AG Grid can occasionally retain a previously rendered no-rows overlay for a frame
   * while model updates settle. Explicitly managing overlay visibility here ensures
   * stale overlays are cleared immediately when blocked.
   */
  useEffect(() => {
    const api = gridRef.current?.api
    if (!api || api.isDestroyed()) {
      return
    }

    if (store.rowModelType !== 'clientSide') {
      return
    }

    if (isClientOverlayBlockedNow) {
      api.hideOverlay()
      return
    }

    const displayedRowCount = api.getDisplayedRowCount()

    if (displayedRowCount === 0) {
      api.showNoRowsOverlay()
    } else {
      api.hideOverlay()
    }
  }, [
    gridRef,
    store.rowModelType,
    store.totalRowCount,
    isClientOverlayBlockedNow
  ])

  /**
   * Clean up AG Grid event listeners on unmount
   * Note: Store is not destroyed - it persists across component lifecycle
   */
  useEffect(() => {
    return () => {
      // Clean up the modelUpdated event listener if it exists
      if (cleanupListenerRef.current) {
        cleanupListenerRef.current()
        cleanupListenerRef.current = null
      }
    }
  }, [])

  /**
   * Show toast for fetch errors (only for non-initial load errors)
   * Initial load errors are handled by the persistent error display
   */
  useEffect(() => {
    if (store.fetchError) {
      // Only show toast and clear error for subsequent fetches (not initial load)
      if (store.fetchCount > 0) {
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
    }
  }, [
    store,
    store.fetchError,
    store.fetchCount,
    store.fetchErrorTitle,
    store.fetchErrorDescription,
    toast,
    t
  ])

  /**
   * Graceful error recovery for initial load failures with non-default state
   * If the first fetch fails and we're using stored preferences (filters, sort, etc.),
   * automatically retry with default settings instead of showing a persistent error
   */
  useEffect(() => {
    // Check if we have an initial load error with non-default state
    // Initial load errors go to store.error, subsequent ones go to store.fetchError
    const hasError = store.error || store.fetchError
    const isFirstLoadForThisComponent = !hasCompletedFirstFetch
    const isUsingNonDefaultState = store.isUsingNonDefaultState
    const isLoading = store.gridLoader.isLoading

    if (
      hasError &&
      isFirstLoadForThisComponent &&
      isUsingNonDefaultState &&
      !isLoading
    ) {
      // Show toast notification about the error
      toast({
        variant: 'destructive',
        title:
          store.fetchErrorTitle ?? t('components.dataGrid.fetchError.title'),
        description:
          store.fetchErrorDescription ??
          t('components.dataGrid.fetchError.description')
      })

      // Reset to defaults and retry
      store.resetToDefaultsAndRetry()

      // Mark that we've attempted recovery so we don't keep retrying
      setHasCompletedFirstFetch(true)
    }
  }, [
    store,
    store.error,
    store.fetchError,
    hasCompletedFirstFetch,
    store.isUsingNonDefaultState,
    store.gridLoader.isLoading
  ])

  return (
    <>
      {/* URL State Synchronization (conditionally rendered) */}
      {urlSync && (
        <DataGridUrlState
          store={store}
          urlState={urlSync.urlState}
          routePattern={urlSync.routePattern}
          routeParams={urlSync.routeParams}
        />
      )}

      <div
        className="flex flex-col gap-4 h-full"
        data-testid={DataGridSelectors.container}
        data-testid-key={testIdKey}
      >
        {/* Show persistent error state when initial load fails */}
        {store.shouldShowPersistentError && store.error ? (
          <DefaultError
            error={store.error}
            title={
              store.fetchErrorTitle ?? t('components.dataGrid.fetchError.title')
            }
            description={store.fetchErrorDescription}
            className="flex flex-col gap-4"
          />
        ) : (
          <>
            {/* Filters */}
            <DataGridFilters
              store={store}
              filterUIOverrides={filterUIOverrides}
              customActions={customActions}
            />

            {/* Grid with Loader */}
            <Loader
              stores={[store.gridLoader, store.filterLoader]}
              minLoadTime={store.minLoadingTimeMs}
              loadingComponent={<DataGridSkeleton />}
              // Render grid while loading so that AG Grid can initialize properly - we rely on onGridReady to call the store's init method
              renderChildrenWhileLoading={true}
              forceLoading={isComponentLoading}
            >
              <div className="flex flex-col h-full flex-1 min-h-0 data-grid">
                <AgGridReact<TData>
                  ref={gridRef}
                  theme={theme}
                  columnDefs={columnDefs}
                  defaultColDef={store.defaultColDef}
                  rowModelType={store.rowModelType}
                  rowData={store.rowData}
                  quickFilterText={store.quickFilterText}
                  {...(store.rowModelType === 'serverSide' && {
                    serverSideInitialRowCount: store.serverSideInitialRowCount,
                    cacheBlockSize: store.cacheBlockSize
                  })}
                  allowDragFromColumnsToolPanel={true}
                  suppressDragLeaveHidesColumns={true}
                  suppressMultiSort={true}
                  sideBar={sideBar}
                  getLocaleText={getLocaleText}
                  onGridReady={handleGridReady(
                    store,
                    columnDefs,
                    cleanupListenerRef
                  )}
                  onColumnPinned={handleColumnPinned(
                    createHandlerParams(store, columnDefs)
                  )}
                  onColumnMoved={handleColumnMoved(
                    createHandlerParams(store, columnDefs)
                  )}
                  onColumnVisible={handleColumnVisible(
                    createHandlerParams(store, columnDefs)
                  )}
                  onColumnResized={handleColumnResized(
                    createHandlerParams(store, columnDefs)
                  )}
                  onSortChanged={handleSortChanged(
                    createHandlerParams(store, columnDefs)
                  )}
                  onToolPanelVisibleChanged={handleToolPanelVisibleChanged(
                    store
                  )}
                  onCellFocused={handleCellFocused()}
                  onRowClicked={handleRowClicked(onRowClicked)}
                  onFirstDataRendered={onFirstDataRendered}
                  getRowId={store.getRowId}
                  getRowClass={getRowClass}
                  // Disable animations during initial mount to prevent flickering and improve
                  // perceived performance while AG Grid applies column state (width, order, visibility, etc.)
                  // Animations are enabled 1 second after grid is ready, regardless of row model type
                  animateRows={shouldEnableAnimations}
                  suppressColumnMoveAnimation={!shouldEnableAnimations}
                  domLayout="normal"
                  headerHeight={store.headerHeight}
                  rowHeight={store.rowHeight}
                  loading={false}
                  suppressNoRowsOverlay={
                    store.rowModelType === 'clientSide'
                      ? isClientOverlayBlockedNow
                      : false
                  }
                  overlayComponentSelector={overlayComponentSelector}
                  enableCellTextSelection
                  ensureDomOrder
                />
              </div>
            </Loader>
          </>
        )}
      </div>
    </>
  )
})
