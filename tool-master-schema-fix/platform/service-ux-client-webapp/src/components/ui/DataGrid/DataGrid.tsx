import type {
  ColDef,
  FirstDataRenderedEvent,
  IOverlayParams,
  RowClickedEvent
} from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { observer } from 'mobx-react-lite'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DataGridSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  createAgGridColumnsSidebar,
  createAgGridTheme,
  DefaultError,
  useDarkMode
} from '@/service-design-system'
import { Loader } from '@/src/components/ui/Loader'
import { useIsAdmin } from '@/src/hooks/useIsAdmin'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ensureAgGridRegistered } from '@/src/lib/agGridSetup'
import type { BaseUrlState } from '@/src/stores/GridStore'
import {
  type BaseDataGridStore,
  LAST_CLICKED_ROW_CLASS
} from '@/src/stores/GridStore/BaseDataGridStore'
import { createAgGridGetLocaleText } from '@/src/utils/agGridLocale'
import {
  type DataGridHandlerParams,
  handleCellFocused,
  handleColumnMoved,
  handleColumnPinned,
  handleColumnResized,
  handleColumnVisible,
  handleGridReady,
  handleGridSizeChanged,
  handleRowClicked,
  handleSelectionChanged,
  handleSortChanged,
  handleToolPanelVisibleChanged,
  resolveRowSelection,
  selectViewportUnpinColumns
} from './DataGrid.handlers'
import { DataGridFilters } from './DataGridFilters'
import {
  DataGridFocusTooltipOverlay,
  useDataGridFocusTooltip
} from './DataGridFocusTooltip'
import { DataGridNoRowsOverlay } from './DataGridNoRowsOverlay'
import type { DataGridProps } from './DataGridProps'
import { DataGridSkeleton } from './DataGridSkeleton'
import { DataGridUrlState } from './DataGridUrlState'
import {
  resolveFirstVisibleRowIndex,
  resolveScrollRestoreAction
} from './dataGridScrollRestoration'

// Module scope so the enterprise modules are registered before any grid in
// this chunk can mount.
ensureAgGridRegistered()

// Below this grid-wrapper height the rows switch to the compact density —
// roughly the room a 36px header + six comfortable 56px rows + scrollbar
// need. Matches the min-height clamp's 24rem floor so clamped grids on
// short viewports always render compact.
const COMPACT_ROWS_HEIGHT_THRESHOLD = 400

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
  return {
    store,
    columnDefs
  }
}

/**
 * Generic AG Grid component with common configuration supporting both server-side and client-side row models
 *
 * This component wraps AG Grid with standard configuration for:
 * - Server-side row model with datasource OR client-side row model with rowData
 * - Client-side sorting (when using clientSide row model)
 * - Dark mode theme support
 * - Column tool panel sidebar
 * - Error handling (all fetch errors propagate to the nearest React error boundary)
 * - Standard grid styling and behavior
 * - Filter management via store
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
  showToolbar = true,
  toolbarPortalTarget,
  onRowClicked,
  rowSelection,
  onSelectionChanged,
  onFirstDataRendered,
  getRowClass,
  testIdKey,
  urlSync,
  clearCacheOnMount = true
}: DataGridProps<TData, TColumnId, TSortableColumnId, TFilterKey, TUrlState>) {
  const darkMode = useDarkMode()
  // Technical error details are only shown to admins
  const isAdmin = useIsAdmin()
  const { t, i18n } = useTypedI18n()
  const internalRef = useRef<AgGridReact<TData>>(null)
  const gridRef = ref || internalRef
  const { focusTooltip, handleCellFocusedTooltip, clearFocusTooltip } =
    useDataGridFocusTooltip<TData>()

  // Component-level loading state to cover AG Grid's native skeleton during initial mount
  // This is separate from store.gridLoader because the store persists across navigation
  // and may already have data loaded, but AG Grid still shows its skeleton on mount
  const [isComponentLoading, setIsComponentLoading] = useState(true)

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

  // The store persists across navigation, so reset any stale selection data on
  // mount and unmount. Plain data only — no grid reference is held.
  useEffect(() => {
    store.setSelectedRows([])
    return () => store.setSelectedRows([])
  }, [])

  // Let the store clear the grid's native selection without holding a grid
  // reference: register a callback (mirrors the filter-refresh callback pattern).
  useEffect(() => {
    const clearGridSelection = () => gridRef.current?.api.deselectAll()
    return store.addClearSelectionCallback(clearGridSelection)
  }, [store, gridRef])

  // The view whose restore has already been dealt with — and therefore the
  // only view whose scroll events count as the user's.
  //
  // A grid emits its own bodyScroll events at the top of the list while it
  // builds — verified in a browser: returning to a grid fires `bodyScroll`
  // with top 0 before the api is even reachable from here. Those are not the
  // user scrolling, and treating them as such overwrites the position we came
  // back to restore, which made this feature look like it did nothing at all.
  //
  // Keyed by view rather than just by mount because the view can change
  // mid-mount: arriving on a URL with no filter params clears retained
  // filters (applyUrlState, AI-14339), so the grid briefly reports a
  // different view than the one the user left. Each view therefore gets its
  // own restore, and capture switches back off the moment the view changes —
  // which is what stops the load that follows from overwriting the position
  // the new view is about to restore.
  const settledViewRef = useRef<{
    store: unknown
    viewSignature: string
  } | null>(null)

  const hasSettledView = useCallback(
    (viewSignature: string) =>
      settledViewRef.current?.store === store &&
      settledViewRef.current?.viewSignature === viewSignature,
    [store]
  )

  // Remember where the user scrolled to, stamped with the data it was
  // captured against. Runs per scroll frame, so it stays cheap: one row-index
  // resolution and a plain (non-observable) assignment on the store.
  const handleBodyScroll = useCallback(() => {
    clearFocusTooltip()

    const api = gridRef.current?.api
    if (!hasSettledView(store.viewSignature) || !api || api.isDestroyed()) {
      return
    }

    const rowIndex = resolveFirstVisibleRowIndex(api)
    if (rowIndex !== null) {
      store.rememberScrollPosition(rowIndex)
    }
  }, [store, gridRef, clearFocusTooltip, hasSettledView])

  // Put the grid back where the user left it — once per view, using the row
  // remembered for exactly the data now on screen (store.rememberedScrollRowIndex
  // looks up by view signature, so a different view simply finds nothing).
  //
  // Waits for totalRowCount to cover the target index: ensureIndexVisible
  // warns and bails when the index is past the current row count, which is
  // exactly the state a server-side grid is in before its first block
  // resolves. Once the count is known, ensureIndexVisible handles the rest —
  // it sets the scroll position directly (no animation) and re-runs itself on
  // modelUpdated if the target row is still an unloaded stub.
  useEffect(() => {
    const viewSignature = store.viewSignature
    const api = gridRef.current?.api
    if (hasSettledView(viewSignature) || !api || api.isDestroyed()) {
      return
    }

    const action = resolveScrollRestoreAction(
      store.rememberedScrollRowIndex,
      store.totalRowCount
    )

    // Rows haven't caught up yet. Leave capture off and let the effect run
    // again as totalRowCount climbs.
    if (action.type === 'wait') {
      return
    }

    if (action.type === 'restore') {
      api.ensureIndexVisible(action.rowIndex, 'top')
    }

    settledViewRef.current = { store, viewSignature }
  }, [store, store.totalRowCount, store.viewSignature, gridRef, hasSettledView])

  // Optional companion to the scroll restore: mark the row the user last
  // clicked. Wired here rather than per route so every grid gets it, and via
  // rowClassRules because only that takes the class back off a row when the
  // highlight moves — getRowClass output is add-only once a row is rendered.
  const lastClickedRowClassRules = useMemo(
    () => ({ [LAST_CLICKED_ROW_CLASS]: store.isLastClickedRow }),
    [store.isLastClickedRow]
  )

  const handleRowClickedInternal = useCallback(
    (event: RowClickedEvent<TData>) => {
      if (event.data) {
        store.setLastClickedRow(event.data)
      }
      onRowClicked?.(event)
    },
    [store, onRowClicked]
  )

  // Clear component loading state after grid is ready
  // We do this on a microtask to ensure AG Grid has mounted
  useEffect(() => {
    Promise.resolve().then(() => {
      setIsComponentLoading(false)
    })
  }, [])

  // Create the locale text callback for AG Grid
  const getLocaleText = useMemo(
    () => createAgGridGetLocaleText(store.rootStore.i18nHelpers),
    [store.rootStore.i18nHelpers]
  )

  const handleFirstDataRenderedInternal = (
    event: FirstDataRenderedEvent<TData>
  ) => {
    onFirstDataRendered?.(event)
  }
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
   * Expand the row-selection shorthand into AG Grid's configuration
   */
  const resolvedRowSelection = useMemo(
    () => (rowSelection ? resolveRowSelection<TData>(rowSelection) : undefined),
    [rowSelection]
  )

  /**
   * Compact row density when the grid area itself is short (~< header +
   * 6 comfortable rows) — measured off the grid's own wrapper rather than
   * the viewport, so it reacts to whatever actually squeezes the table
   * (short screens, rotation, tall toolbars). A state flip is required
   * because AG Grid measures row height once per theme application; the
   * new theme identity forces the re-measure. No feedback loop: the
   * wrapper's height is flex/min-h driven, not row-height driven.
   * Callback ref (not effect + ref) because the Loader remounts the
   * wrapper when loading finishes — observation must follow the node.
   */
  const [compactRows, setCompactRows] = useState(false)
  const gridViewportObserverRef = useRef<ResizeObserver | null>(null)
  const gridViewportRef = useCallback((element: HTMLDivElement | null) => {
    gridViewportObserverRef.current?.disconnect()
    gridViewportObserverRef.current = null
    if (!element) {
      return
    }
    const observer = new ResizeObserver(entries => {
      const height = entries[0]?.contentRect.height ?? 0
      setCompactRows(height > 0 && height < COMPACT_ROWS_HEIGHT_THRESHOLD)
    })
    observer.observe(element)
    gridViewportObserverRef.current = observer
  }, [])

  // AG Grid measures row height from the theme once and won't re-measure
  // existing rows when the theme object is swapped mid-session (verified:
  // --ag-row-height updates but rendered rows keep the old height), so
  // nudge it after each density flip. The nudge is deferred a tick
  // because the grid applies the updated theme prop asynchronously —
  // resetting synchronously re-measures the outgoing theme's CSS.
  useEffect(() => {
    const timeout = setTimeout(() => {
      gridRef.current?.api?.resetRowHeights()
    }, 0)
    return () => clearTimeout(timeout)
  }, [compactRows, gridRef])

  /**
   * Create AG Grid theme based on dark mode with custom cell padding
   */
  const theme = useMemo(
    () => createAgGridTheme(darkMode, compactRows),
    [darkMode, compactRows]
  )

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
        {showToolbar &&
          (toolbarPortalTarget ? (
            createPortal(
              <DataGridFilters
                store={store}
                filterUIOverrides={filterUIOverrides}
                customActions={customActions}
              />,
              toolbarPortalTarget
            )
          ) : (
            <DataGridFilters
              store={store}
              filterUIOverrides={filterUIOverrides}
              customActions={customActions}
            />
          ))}

        {/* Grid with Loader */}
        <Loader
          stores={[store.gridLoader, store.filterLoader]}
          minLoadTime={store.minLoadingTimeMs}
          loadingComponent={<DataGridSkeleton />}
          // Render grid while loading so that AG Grid can initialize properly - we rely on onGridReady to call the store's init method
          renderChildrenWhileLoading={true}
          forceLoading={
            // isInitialMountComplete keeps the skeleton up until saved column
            // state (pinning, widths, order) has been applied in onGridReady.
            // For client-side grids the row data is often ready before the
            // preferences fetch resolves, and revealing the grid in between
            // paints the default column layout and then visibly reflows it
            // (a ~0.2 CLS on the EHR-connection grid).
            (isComponentLoading || !store.isInitialMountComplete) &&
            !store.gridLoader.isError &&
            !store.filterLoader.isError
          }
          errorComponent={(error: Error) => (
            <DefaultError
              error={error}
              title={
                store.fetchErrorTitle ??
                t('components.dataGrid.fetchError.title')
              }
              description={store.fetchErrorDescription}
              showDetails={isAdmin}
            />
          )}
        >
          {/* min-h floor keeps ~6 rows (36px header + 6×56px rows +
              scrollbar) visible when the content above the grid eats most
              of the viewport; the excess spills into PageContent's
              overflow-auto so the page scrolls instead of the grid
              collapsing to nothing. The floor is clamped to the content
              area's height (100cqh from <main>'s container-type:size, minus
              slack) so the grid is never taller than one screen — a grid
              that can't be fully seen at any scroll position is worse than
              showing fewer rows. pb-2 travels with the spilling element
              because PageContent's own bottom padding can't wrap overflowed
              content. Print keeps min-h-0 so grids shrink to their rows. */}
          <div
            ref={gridViewportRef}
            className="flex flex-col h-full flex-1 min-h-0 screen:min-h-[min(24rem,100cqh_-_2rem)] screen:pb-2 data-grid"
          >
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
              // Keep the column menu (kebab) button hidden until the header
              // is hovered/focused instead of AG Grid's default always-on
              // button (see .ag-header-cell-menu-button opacity rules).
              suppressMenuHide={false}
              sideBar={sideBar}
              getLocaleText={getLocaleText}
              // Let the pointer enter custom tooltips so long, scrollable
              // tooltip content (e.g. multiTagColumn's full tag list) can be
              // read and scrolled instead of vanishing on mouse-out.
              tooltipInteraction={true}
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
              onGridSizeChanged={handleGridSizeChanged(
                createHandlerParams(store, columnDefs)
              )}
              // Evict pinned columns from the center boundary outward when
              // the viewport is too narrow (AG Grid's default evicts the
              // left-most, most important column first)
              processUnpinnedColumns={selectViewportUnpinColumns}
              // Defer state saves while a column is being dragged so one
              // gesture produces one PUT (crossing the pinned boundary
              // fires columnPinned mid-drag)
              onDragStarted={() => store.setColumnDragInProgress(true)}
              onDragStopped={() => store.setColumnDragInProgress(false)}
              onDragCancelled={() => store.setColumnDragInProgress(false)}
              onToolPanelVisibleChanged={handleToolPanelVisibleChanged(store)}
              rowSelection={resolvedRowSelection}
              onSelectionChanged={handleSelectionChanged(
                store,
                onSelectionChanged
              )}
              onCellFocused={event => {
                handleCellFocused()(event)
                handleCellFocusedTooltip(event)
              }}
              onBodyScroll={handleBodyScroll}
              onRowClicked={handleRowClicked(handleRowClickedInternal)}
              onFirstDataRendered={handleFirstDataRenderedInternal}
              getRowId={store.getRowId}
              getRowClass={getRowClass}
              rowClassRules={lastClickedRowClassRules}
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
            <DataGridFocusTooltipOverlay focusTooltip={focusTooltip} />
          </div>
        </Loader>
      </div>
    </>
  )
})
