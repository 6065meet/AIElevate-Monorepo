import { useSearch } from '@tanstack/react-router'
import type {
  CellFocusedEvent,
  ColDef,
  ColumnVisibleEvent,
  GridApi,
  GridReadyEvent,
  IOverlayParams,
  RowClickedEvent,
  SortChangedEvent
} from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import {
  type ComponentProps,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useState
} from 'react'
import { FancyDataTableSelectors } from '@/library-common-resources/testing/selectors/webapp/FancyDataTable'
import { isDefined } from '@/library-common-resources/utils/predicates'
import {
  BasicSelect,
  Button,
  createAgGridTheme,
  DisplayValue,
  type DisplayValueProps,
  FilterAwareNoRowsOverlay,
  ListBoxItem,
  Tooltip,
  TooltipTrigger,
  useDarkMode
} from '@/service-design-system'
import TableDataLoadingOverlay from '@/src/components/ui/TableDataLoadingOverlay'
import TableNoRowsOverlay from '@/src/components/ui/TableNoRowsOverlay'
import { usePrintMedia } from '@/src/hooks/usePrintMedia'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ensureAgGridRegistered } from '@/src/lib/agGridSetup'
import type {
  PluralTranslationKey,
  TranslationKeysWithoutInterpolations
} from '@/src/libs/i18n/types'
import type { ColumnStore } from '@/src/stores/GridStore'
import { createAgGridGetLocaleText } from '@/src/utils/agGridLocale'

// Module scope so the enterprise modules are registered before any grid in
// this chunk can mount.
ensureAgGridRegistered()

const TOOLTIP_CLASSES = 'max-w-[400px]'
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100]
const DEFAULT_PAGE_SIZE = PAGE_SIZE_OPTIONS[0] // Default page size

// Create a type for the restricted defaultColDef
// biome-ignore lint/suspicious/noExplicitAny: Generic type parameter that matches AG Grid's ColDef
type RestrictedColDef<TData = any> = Omit<
  ColDef<TData>,
  'suppressMovable' | 'suppressHeaderMenuButton'
>

// Cell renderer that wraps DisplayValue for AG Grid
const DisplayValueCellRenderer = (
  // biome-ignore lint/suspicious/noExplicitAny: AG Grid's cell renderer params can have any value type
  params: { value?: any } | null | undefined,
  options: DisplayValueProps
) => {
  if (!isDefined(params) || !isDefined(params.value)) {
    return <DisplayValue {...options} />
  }

  return params.value
}

// Interface for undefined value handling options
export interface UndefinedHandlingOptions {
  /** If true, automatically formats undefined/null/empty values with a fallback. Default: true */
  enabled?: boolean
  /**
   * Options to pass to DisplayValue component.
   * If not provided, uses default fallback behavior with "--".
   */
  options?: DisplayValueProps
}

// Extend the base props to include pagination controls
// biome-ignore lint/suspicious/noExplicitAny: Generic type parameter that matches AG Grid's row data type
export type FancyDataTableProps<TData = any> = Omit<
  ComponentProps<typeof AgGridReact<TData>>,
  'theme' | 'defaultColDef' | 'ref'
> & {
  // Override defaultColDef to exclude suppressMovable and suppressHeaderMenuButton
  defaultColDef?: RestrictedColDef<TData>
  // AG Grid ref prop
  ref?: RefObject<AgGridReact<TData> | null>
  // If true, will render the built-in custom pager instead of AG Grid's default
  customPager?: boolean
  // Labels for the pager, used for translation
  pagerLabels?: {
    rowsPerPage?: TranslationKeysWithoutInterpolations
    pageDescription?: PluralTranslationKey
    previous?: TranslationKeysWithoutInterpolations
    next?: TranslationKeysWithoutInterpolations
    items?: TranslationKeysWithoutInterpolations
    item?: TranslationKeysWithoutInterpolations
  }
  // Server-side pagination support
  serverSidePagination?: {
    // Current page (1-based)
    currentPage: number
    // Total number of pages
    totalPages: number
    // Total number of rows
    totalRows: number
    // Callback when page changes
    onPageChange: (page: number) => void
    // Callback when page size changes
    onPageSizeChange: (pageSize: number) => void
  }
  // If true, disables row selection and removes checkboxes
  suppressRowSelection?: boolean
  // Custom component to display when there are no rows
  noRowsOverlayComponent?: React.FC
  loadingOverlayComponent?: React.FC
  // Convenience shorthand: renders the standard single-line empty state without needing a custom component
  noRowsMessage?: string
  // External filter state for React-state-based filtering (when rowData is pre-filtered outside AG Grid).
  // When true, forces the "Try adjusting your search or filters" subtitle to appear on the empty overlay.
  hasActiveFilters?: boolean
  // Configuration for handling undefined/null/empty values
  undefinedHandling?: UndefinedHandlingOptions
  // Optional store integration for automatic page size persistence and grid state management
  // biome-ignore lint/suspicious/noExplicitAny: Fallback for non-object TData types
  store?: ColumnStore<TData extends object ? TData : any>
  // Whether to automatically manage sort state via the store (default: true when store is provided)
  autoManageSort?: boolean
  // Whether to automatically manage column visibility via the store (default: true when store is provided)
  autoManageColumnVisibility?: boolean
  // Whether to automatically initialize column definitions from the store (default: true when store is provided)
  autoManageColumnDefs?: boolean
  // Optional test ID key for the root container
  testIdKey?: string
}

// Theme is created using the design system's centralized utility (lib/agGridTheme.ts)

// biome-ignore lint/suspicious/noExplicitAny: AG Grid's CellFocusedEvent uses any for row data and context
const handleCellFocused = (params: CellFocusedEvent<any, any>) => {
  // If the cell has a focusable element, focus on it
  // otherwise it will not be possible to access controls in a cell using a keyboard
  if (!params.column) return
  if (typeof params.column === 'string') return

  const focusable = document.activeElement?.querySelector(
    'button, [tabindex], [contenteditable], a, input, select, textarea'
  )

  // Narrow instead of casting: focus() is only available on HTMLElement
  if (focusable instanceof HTMLElement) {
    //remove 'ag-cell-focus' class from document.activeElement
    document.activeElement?.classList.remove('ag-cell-focus')
    focusable.focus()
  }
}

/**
 * Handle row clicked event to ignore clicks on interactive cells
 * This prevents opening modals or triggering row actions when clicking interactive elements
 * (e.g., action menus, buttons) within cells marked with .cell-interactive class
 */
// biome-ignore lint/suspicious/noExplicitAny: Generic type parameter that matches AG Grid's row data type
const handleRowClicked = <TData = any>(
  event: RowClickedEvent<TData>,
  userHandler?: (event: RowClickedEvent<TData>) => void
) => {
  // Ignore clicks on interactive cells to prevent opening modals/actions
  // when clicking interactive elements like action menus or buttons
  const target = event.event?.target
  if (target instanceof HTMLElement && target.closest('.cell-interactive')) {
    return
  }

  // Call the user's onRowClicked handler if provided
  if (userHandler) {
    userHandler(event)
  }
}
/**
 * FancyDataTable is a wrapper around AgGridReact that provides automatic theming
 * based on the current dark mode setting, includes an integrated pager, and automatically
 * handles undefined/null/empty values with a consistent fallback display.
 */
// biome-ignore lint/suspicious/noExplicitAny: Generic type parameter that matches AG Grid's row data type
const FancyDataTable = <TData = any>({
  ref,
  customPager = true,
  pagerLabels,
  pagination = true,
  paginationPageSize = DEFAULT_PAGE_SIZE,
  paginationPageSizeSelector = PAGE_SIZE_OPTIONS,
  suppressScrollOnNewData = true,
  suppressPaginationPanel = true,
  suppressRowSelection = false,
  rowSelection = {
    mode: 'multiRow',
    checkboxes: true,
    headerCheckbox: true,
    selectAll: 'all',
    enableClickSelection: true,
    enableSelectionWithoutKeys: true
  },
  noRowsOverlayComponent = TableNoRowsOverlay,
  loadingOverlayComponent = TableDataLoadingOverlay,
  loading,
  suppressColumnMoveAnimation = true,
  serverSidePagination,
  undefinedHandling,
  store,
  autoManageSort = true,
  autoManageColumnVisibility = true,
  autoManageColumnDefs = true,
  testIdKey,
  noRowsMessage,
  hasActiveFilters,
  ...agGridProps
}: FancyDataTableProps<TData>) => {
  const { t, tPlural } = useTypedI18n()
  const { rootStore } = useStores()
  const darkMode = useDarkMode()
  const { print } = useSearch({ strict: false })
  const isPrintMedia = usePrintMedia()
  const isPrintMode = print === true || isPrintMedia
  const theme = createAgGridTheme(darkMode)

  // If noRowsMessage is provided, build a filter-aware overlay component from it.
  // The component receives `api` from AG Grid automatically and shows the standard
  // "Try adjusting your search or filters" hint whenever any filter is active.
  const resolvedNoRowsOverlay = useMemo((): React.FC => {
    if (!noRowsMessage) return noRowsOverlayComponent

    // biome-ignore lint/suspicious/noExplicitAny: overlay receives api from AG Grid
    return (params: { api?: GridApi<any> }) => (
      <FilterAwareNoRowsOverlay
        api={params.api}
        message={noRowsMessage}
        hasActiveFilters={hasActiveFilters}
      />
    )
  }, [noRowsMessage, noRowsOverlayComponent, hasActiveFilters])

  // Route both `noRows` (empty rowData) and `noMatchingRows` (AG Grid native quick/column filter)
  // overlay types through the same resolved overlay so our custom empty state always shows.
  const overlayComponentSelector = useMemo(
    () => (params: IOverlayParams) => {
      if (
        params.overlayType === 'noRows' ||
        params.overlayType === 'noMatchingRows'
      ) {
        return { component: resolvedNoRowsOverlay }
      }
      return undefined
    },
    [resolvedNoRowsOverlay]
  )

  // Create the locale text callback for AG Grid
  const getLocaleText = useMemo(
    () => createAgGridGetLocaleText(rootStore.i18nHelpers),
    [rootStore.i18nHelpers]
  )

  // Handle undefined value formatting options
  const shouldFormatUndefined = undefinedHandling?.enabled ?? true // Default to enabled
  const undefinedOptions = undefinedHandling?.options ?? {}

  // Function to enhance column definitions with undefined value handling
  const enhanceColumnDefs = useCallback(
    (colDefs: ColDef<TData>[]) => {
      if (!shouldFormatUndefined) return colDefs

      return colDefs.map(colDef => {
        // If column already has a cellRenderer, don't override it
        if (colDef.cellRenderer) {
          return colDef
        }

        // Add our undefined value cell renderer
        return {
          ...colDef,
          // biome-ignore lint/suspicious/noExplicitAny: AG Grid's cell renderer params can have any value type
          cellRenderer: (params: any) =>
            DisplayValueCellRenderer(params, undefinedOptions)
        }
      })
    },
    [shouldFormatUndefined, undefinedOptions]
  )

  // Destructure server-side pagination callbacks for proper dependency tracking
  const onServerPageChange = serverSidePagination?.onPageChange
  const onServerPageSizeChange = serverSidePagination?.onPageSizeChange

  // Use store's page size if available, otherwise fallback to prop
  const initialPageSize = store?.pageSize ?? paginationPageSize

  // Pagination state
  const [pageSize, setPageSize] = useState(initialPageSize)
  const [currentPage, setCurrentPage] = useState(
    store?.currentPage ? store.currentPage - 1 : 0
  ) // Convert from 1-based to 0-based
  const [totalPages, setTotalPages] = useState(0)
  const [totalRows, setTotalRows] = useState(0)

  // Use server-side pagination values if provided
  const isServerSide = !!serverSidePagination
  const effectiveCurrentPage = isServerSide
    ? serverSidePagination.currentPage - 1
    : currentPage
  const effectiveTotalPages = isServerSide
    ? serverSidePagination.totalPages
    : totalPages
  const effectiveTotalRows = isServerSide
    ? serverSidePagination.totalRows
    : totalRows

  // Initialize pagination with provided pageSize or store's pageSize
  useEffect(() => {
    const effectivePageSize = store?.pageSize ?? paginationPageSize
    setPageSize(effectivePageSize)
  }, [paginationPageSize, store?.pageSize])

  // Watch for store page size changes and sync local state
  useEffect(() => {
    if (store?.pageSize && store.pageSize !== pageSize) {
      setPageSize(store.pageSize)
    }
  }, [store?.pageSize, pageSize])

  // Watch for store current page changes and sync local state
  useEffect(() => {
    if (store?.currentPage !== undefined) {
      const storePageIndex = store.currentPage - 1 // Convert from 1-based to 0-based
      if (storePageIndex !== currentPage) {
        setCurrentPage(storePageIndex)

        // Also update the AG Grid to navigate to the correct page
        if (ref && 'current' in ref && ref.current?.api && !isServerSide) {
          ref.current.api.paginationGoToPage(storePageIndex)
        }
      }
    }
  }, [store?.currentPage, currentPage, ref, isServerSide])

  // Reset to first page when rowData changes (for client-side pagination)
  useEffect(() => {
    if (!isServerSide && ref && 'current' in ref && ref.current?.api) {
      // Only reset if we're not on the first page and the store currentPage is 1
      const currentGridPage = ref.current.api.paginationGetCurrentPage()
      if (store?.currentPage === 1 && currentGridPage !== 0) {
        ref.current.api.paginationGoToPage(0)
      }
    }
  }, [agGridProps.rowData, isServerSide, ref, store?.currentPage])

  // Use store's column definitions if auto-management is enabled and available
  const effectiveColumnDefs =
    autoManageColumnDefs && store?.colDefs?.length
      ? // Safe: store is ColumnStore<TData extends object ? TData : any>, so its
        // colDefs are for the same row type; TypeScript cannot relate the
        // unresolved conditional type back to ColDef<TData> inside the generic.
        (store.colDefs as ColDef<TData>[])
      : agGridProps.columnDefs || []

  // Automatically initialize store column definitions if auto-management is enabled
  useEffect(() => {
    if (
      autoManageColumnDefs &&
      store &&
      agGridProps.columnDefs &&
      !store.colDefs?.length
    ) {
      store.setColDefs(
        // Safe: the store manages the same row type as the grid; TypeScript
        // cannot prove ColDef<TData>[] matches the store's conditional generic
        // parameter, so a cast is required at this boundary.
        // biome-ignore lint/suspicious/noExplicitAny: Fallback for non-object TData types when casting column definitions
        agGridProps.columnDefs as ColDef<TData extends object ? TData : any>[]
      )
    }
  }, [autoManageColumnDefs, store, agGridProps.columnDefs])

  // Automatic sort change handler
  const handleAutoSortChanged = useCallback(
    (event: SortChangedEvent) => {
      if (
        !autoManageSort ||
        !store ||
        !ref ||
        !('current' in ref) ||
        !ref.current?.api
      )
        return

      const sortModel = ref.current.api
        .getColumnState()
        .filter(col => col.sort !== null)
        .sort((a, b) => (a.sortIndex || 0) - (b.sortIndex || 0))

      if (sortModel.length > 0) {
        const { colId, sort } = sortModel[0]
        if (colId && sort) {
          // Safe: AG Grid types colId as plain string, but column definitions
          // are built from TData fields, so the colId is a key of TData; there
          // is no way to recover that relationship from AG Grid's API.
          store.updateSortModel(colId as keyof TData, sort)
        }
      } else {
        // No sorting applied, clear sort model
        store.clearSortModel()
      }

      // Call the original onSortChanged handler if provided
      if (agGridProps.onSortChanged) {
        agGridProps.onSortChanged(event)
      }
    },
    [autoManageSort, store, ref, agGridProps.onSortChanged]
  )

  // Automatic grid ready handler
  const handleAutoGridReady = useCallback(
    (event: GridReadyEvent) => {
      if (!ref || !('current' in ref) || !ref.current?.api) return

      // Apply initial column visibility if auto-management is enabled
      // Use setTimeout to ensure this happens after AG Grid's initial flex calculation
      // This prevents issues where flex columns that are hidden on page load cause all columns to disappear
      if (autoManageColumnVisibility && store?.columnVisibility) {
        setTimeout(() => {
          if (ref.current?.api) {
            // Check if any column has flex property - if so, we need to be more careful
            const hasFlexColumns = (agGridProps.columnDefs || []).some(
              (colDef: ColDef<TData>) => colDef.flex !== undefined
            )

            if (hasFlexColumns) {
              // For grids with flex columns, apply column state using applyColumnState
              // which is more robust for handling flex layouts than setColumnsVisible

              const columnState = store.allColumnOrder.map(colId => ({
                colId: String(colId),
                hide: !store.columnVisibility[colId]
              }))

              ref.current.api.applyColumnState({
                state: columnState,
                applyOrder: true
              })
            } else {
              // For grids without flex columns, use the simpler method
              Object.entries(store.columnVisibility).forEach(
                ([column, isVisible]) => {
                  ref.current?.api.setColumnsVisible(
                    [column],
                    Boolean(isVisible)
                  )
                }
              )
            }
          }
        }, 0)
      }

      // Restore current page from store if available
      if (store?.currentPage !== undefined && store.currentPage > 1) {
        const pageIndex = store.currentPage - 1 // Convert from 1-based to 0-based
        ref.current.api.paginationGoToPage(pageIndex)
      }

      // Call the original onGridReady handler if provided
      if (agGridProps.onGridReady) {
        agGridProps.onGridReady(event)
      }
    },
    [
      autoManageColumnVisibility,
      store,
      ref,
      agGridProps.onGridReady,
      agGridProps.columnDefs
    ]
  )

  // Automatic column visibility handler
  const handleAutoColumnVisible = useCallback(
    (event: ColumnVisibleEvent) => {
      if (!autoManageColumnVisibility || !store) return

      const columnId = event.column?.getColId()
      const newVisibility = event.visible === undefined ? true : event.visible

      // Update the store's column visibility
      if (columnId) {
        // Safe: AG Grid types colId as plain string, but column definitions are
        // built from TData fields, so the colId is a key of TData; there is no
        // way to recover that relationship from AG Grid's API.
        store.setColumnVisibility(columnId as keyof TData, newVisibility)
      }

      // Call the original onColumnVisible handler if provided
      if (agGridProps.onColumnVisible) {
        agGridProps.onColumnVisible(event)
      }
    },
    [autoManageColumnVisibility, store, agGridProps.onColumnVisible]
  )

  // Update pagination values when they change
  const onPaginationChanged = useCallback(() => {
    if (!isServerSide && ref && 'current' in ref && ref.current?.api) {
      setPageSize(ref.current.api.paginationGetPageSize())

      const newCurrentPage = ref.current.api.paginationGetCurrentPage()
      setCurrentPage(newCurrentPage)

      // Update the store's current page (convert from 0-based to 1-based)
      if (store?.updateCurrentPage) {
        store.updateCurrentPage(newCurrentPage + 1)
      }

      setTotalPages(ref.current.api.paginationGetTotalPages())

      // Get total rows - use the API's row count if available (for server-side pagination)
      // or fall back to the length of rowData
      const rowCount = ref.current.api.paginationGetRowCount()
      setTotalRows(rowCount >= 0 ? rowCount : agGridProps.rowData?.length || 0)
    }
  }, [ref, agGridProps.rowData, store])

  const onBtNext = useCallback(() => {
    if (isServerSide && onServerPageChange) {
      // For server-side pagination, call the provided callback
      if (effectiveCurrentPage < effectiveTotalPages - 1) {
        onServerPageChange(effectiveCurrentPage + 2) // Convert back to 1-based
      }
    } else if (ref && 'current' in ref && ref.current?.api) {
      ref.current.api.paginationGoToNextPage()
    }
  }, [
    ref,
    isServerSide,
    onServerPageChange,
    effectiveCurrentPage,
    effectiveTotalPages
  ])

  const onBtPrevious = useCallback(() => {
    if (isServerSide && onServerPageChange) {
      // For server-side pagination, call the provided callback
      if (effectiveCurrentPage > 0) {
        // effectiveCurrentPage is current page (0-based)
        // To go to previous page: (effectiveCurrentPage - 1) in 0-based becomes effectiveCurrentPage in 1-based
        onServerPageChange(effectiveCurrentPage)
      }
    } else if (ref && 'current' in ref && ref.current?.api) {
      ref.current.api.paginationGoToPreviousPage()
    }
  }, [
    ref,
    isServerSide,
    onServerPageChange,
    effectiveCurrentPage,
    serverSidePagination
  ])

  // Handle page size change
  const handlePageSizeChange = useCallback(
    (key: string | number | null) => {
      if (key === null) return
      const newSize = Number(key)
      setPageSize(newSize)

      // Update the store if provided
      if (store?.updatePageSize) {
        store.updatePageSize(newSize)
        // updatePageSize already resets currentPage in the store
      }

      if (isServerSide && onServerPageSizeChange) {
        // For server-side pagination, call the provided callback
        onServerPageSizeChange(newSize)
      } else if (ref && 'current' in ref && ref.current?.api) {
        // We need to update the page size on the grid
        // Reset to first page to avoid issues with page size changes
        ref.current.api.paginationGoToPage(0)
      }
    },
    [ref, isServerSide, onServerPageSizeChange, store]
  )

  // Custom pager component
  const CustomPager = () => {
    // Get labels with fallback to default translations
    const labels = {
      rowsPerPage:
        pagerLabels?.rowsPerPage || ('common.pager.rowsPerPage' as const),
      pageDescription:
        pagerLabels?.pageDescription ||
        ('common.pager.pageDescription' as const),
      previous: pagerLabels?.previous || ('common.pager.previous' as const),
      next: pagerLabels?.next || ('common.pager.next' as const),
      items: pagerLabels?.items || ('common.labels.items' as const),
      item: pagerLabels?.item || ('common.labels.item' as const)
    }

    // Only show pager if we have pagination enabled
    if (isPrintMode || !pagination) return null

    // Ensure pageOptionSizes is always an array of numbers
    const pageOptionSizes = Array.isArray(paginationPageSizeSelector)
      ? paginationPageSizeSelector
      : PAGE_SIZE_OPTIONS
    return (
      <div
        data-testid={FancyDataTableSelectors.pager}
        className="flex justify-between items-center mt-4"
      >
        <div className="flex gap-2">
          <TooltipTrigger isDisabled>
            <BasicSelect
              placeholder=""
              selectedKey={String(pageSize)}
              onSelectionChange={handlePageSizeChange}
              testIdKey={FancyDataTableSelectors.sizeSelector}
              label={t(labels.rowsPerPage)}
              labelPosition="inline-before"
            >
              {pageOptionSizes.map((size: number) => (
                <ListBoxItem key={String(size)} id={String(size)}>
                  {size}
                </ListBoxItem>
              ))}
            </BasicSelect>
            <Tooltip className={TOOLTIP_CLASSES}>
              {t('common.pager.rowsPerPageTooltip')}
            </Tooltip>
          </TooltipTrigger>
        </div>
        <div>
          {effectiveTotalRows > 0 && (
            <span
              className="text-sm font-medium whitespace-nowrap"
              data-testid={FancyDataTableSelectors.pageDescription}
              data-testid-key={testIdKey}
            >
              {labels.pageDescription
                ? tPlural(labels.pageDescription, {
                    count: effectiveTotalRows,
                    start: effectiveCurrentPage * pageSize + 1,
                    end: Math.min(
                      (effectiveCurrentPage + 1) * pageSize,
                      effectiveTotalRows
                    ),
                    items: t(labels.items),
                    item: t(labels.item)
                  })
                : `${effectiveCurrentPage * pageSize + 1} - ${Math.min(
                    (effectiveCurrentPage + 1) * pageSize,
                    effectiveTotalRows
                  )} of ${effectiveTotalRows}`}
            </span>
          )}
        </div>
        <div className="print:hidden flex gap-2">
          <TooltipTrigger isDisabled>
            <Button
              variant="outline"
              isDisabled={effectiveCurrentPage === 0}
              onClick={onBtPrevious}
              testIdKey="fancy-data-table-page-previous-button"
            >
              {t(labels.previous)}
            </Button>
            <Tooltip>{t('common.pager.previousTooltip')}</Tooltip>
          </TooltipTrigger>
          <TooltipTrigger isDisabled>
            <Button
              variant="outline"
              isDisabled={
                effectiveCurrentPage >= effectiveTotalPages - 1 ||
                effectiveTotalRows === 0
              }
              onClick={onBtNext}
              testIdKey="fancy-data-table-page-next-button"
            >
              {t(labels.next)}
            </Button>
            <Tooltip>{t('common.pager.nextTooltip')}</Tooltip>
          </TooltipTrigger>
        </div>
      </div>
    )
  }
  return (
    <div
      className="screen:h-full screen:flex screen:flex-col"
      data-testid={FancyDataTableSelectors.container}
      data-testid-key={testIdKey}
    >
      <AgGridReact<TData>
        {...agGridProps}
        columnDefs={enhanceColumnDefs(effectiveColumnDefs)}
        className="screen:flex-1"
        theme={theme}
        ref={ref}
        pagination={isServerSide || isPrintMode ? false : pagination} // Disable AG Grid pagination for server-side
        paginationPageSize={pageSize}
        paginationPageSizeSelector={paginationPageSizeSelector}
        suppressScrollOnNewData={suppressScrollOnNewData}
        suppressPaginationPanel={suppressPaginationPanel}
        suppressContextMenu={true}
        rowSelection={suppressRowSelection ? undefined : rowSelection}
        overlayComponentSelector={overlayComponentSelector}
        loadingOverlayComponent={loadingOverlayComponent}
        loading={loading}
        suppressColumnMoveAnimation={suppressColumnMoveAnimation}
        domLayout={isPrintMode ? 'print' : undefined}
        getLocaleText={getLocaleText}
        onGridReady={handleAutoGridReady}
        onSortChanged={handleAutoSortChanged}
        onColumnVisible={handleAutoColumnVisible}
        onCellFocused={event => {
          handleCellFocused(event)
          // Call the original onCellFocused handler if provided
          if (agGridProps.onCellFocused) {
            agGridProps.onCellFocused(event)
          }
        }}
        onRowClicked={event => {
          handleRowClicked(event, agGridProps.onRowClicked)
        }}
        onPaginationChanged={event => {
          onPaginationChanged()
          // Call the original onPaginationChanged handler if provided
          if (agGridProps.onPaginationChanged) {
            agGridProps.onPaginationChanged(event)
          }
        }}
        // This is specifically for disabling the column menu dropdown and column movement
        defaultColDef={{
          ...{
            filter: false,
            sortable: true,
            resizable: true,
            unSortIcon: true,
            headerComponentParams: {
              menuIcon: 'none'
            },
            menuTabs: []
          },
          ...agGridProps.defaultColDef,
          suppressHeaderMenuButton: true,
          suppressMovable: true
        }}
      />
      {customPager && <CustomPager />}
    </div>
  )
}

FancyDataTable.displayName = 'FancyDataTable'

export default FancyDataTable
