import type { ColDef } from 'ag-grid-community'
import type { GridPreferenceName } from './BaseDataGridUserPreferenceStore'
import type { DataGridFilterConfig } from './dataGridFilterConfig'
import type { EmptyStateMessage } from './types'
import type { UrlFilterPersistenceConfig } from './urlFilterPersistenceConfig'

/**
 * Discriminated union that enforces empty-state message requirements.
 *
 * - When a custom `noRowsOverlayComponent` is provided it owns the empty-state
 *   UI entirely, so `customEmptyMessage` is optional.
 * - When the standard DataGridNoRowsOverlay is used (no custom component),
 *   `customEmptyMessage` is **required** so every table has meaningful copy.
 */
type EmptyStateConfig =
  | {
      /**
       * Custom no-rows overlay component.
       * When supplied, the component is responsible for all empty-state text and
       * `customEmptyMessage` is no longer required.
       */
      noRowsOverlayComponent: React.ComponentType
      customEmptyMessage?: EmptyStateMessage
    }
  | {
      noRowsOverlayComponent?: never
      /**
       * Message displayed when the table has no data and no filters are active.
       * Provide context-specific copy (e.g. "No contracts found") instead of the
       * generic fallback. Required when using the standard DataGridNoRowsOverlay.
       */
      customEmptyMessage: EmptyStateMessage
    }

/**
 * Base configuration for a DataGrid store
 * @template TEntity - The entity type for grid rows
 * @template TFilterKey - Union type of filter keys (default: string)
 * @template TUrlState - Type of URL state object (default: Record<string, unknown>)
 */
export type BaseDataGridStoreConfig<
  TEntity extends object = object,
  TFilterKey extends string = string,
  TUrlState extends Record<string, unknown> = Record<string, unknown>
> = {
  /**
   * Name of the grid to help traceability
   */
  gridName: string
  /**
   * Unique key for localStorage storage of column state
   */
  columnStorageKey?: string
  /**
   * User preference name for storing filter state
   * Must be one of the valid grid preference names from the schema
   * Not used when urlFilterPersistence is provided
   * Optional - only required when using user preference persistence
   */
  filterPreferenceName?: GridPreferenceName
  /**
   * Default filter visibility configuration
   */
  defaultFilterVisibility: Record<TFilterKey, boolean>
  /**
   * Optional URL-based filter persistence configuration
   * When provided, filters will be synced with URL search params instead of localStorage
   * The component must call applyUrlState() and provide a callback to update URL
   *
   * Type-safe: Filter keys must match TFilterKey and URL keys must match keys in TUrlState
   */
  urlFilterPersistence?: UrlFilterPersistenceConfig<TFilterKey, TUrlState>
  /**
   * Column definitions factory function
   */
  createColumnDefinitions: () => ColDef<TEntity>[]
  /**
   * Filter configurations for the grid
   */
  filterConfigs: DataGridFilterConfig<TFilterKey>[]
  /**
   * Search placeholder text (pre-translated)
   */
  searchPlaceholder: string
  /**
   * Search aria label text (pre-translated)
   */
  searchAriaLabel: string
  /**
   * Row model type for AG Grid
   */
  rowModelType?: 'clientSide' | 'serverSide'
  /**
   * Function to get row ID for AG Grid
   * Required for efficient row rendering and updates
   */
  getRowId: (params: { data: TEntity }) => string
  /**
   * Title for fetch error toast (optional, defaults to translation key)
   */
  fetchErrorTitle?: string
  /**
   * Description for fetch error toast (optional, defaults to translation key)
   */
  fetchErrorDescription?: string
  /**
   * Label for columns tool panel (optional, defaults to 'Columns')
   */
  columnsToolPanelLabel?: string
  /**
   * CSS class name for the grid container
   */
  className?: string
  /**
   * Initial row count for server-side row model
   */
  serverSideInitialRowCount?: number
  /**
   * Cache block size for server-side row model
   */
  cacheBlockSize?: number
  /**
   * Whether to cache fetched pages (defaults to true)
   */
  enablePageCache?: boolean
  /**
   * Header height in pixels
   */
  headerHeight?: number
  /**
   * Row height in pixels
   */
  rowHeight?: number
  /**
   * Default column definition overrides
   */
  defaultColDef?: Partial<ColDef<TEntity>>
  /**
   * Whether to show filters
   */
  showFilters?: boolean
  /**
   * Whether to show the search input (defaults to true)
   */
  showSearch?: boolean
  /**
   * Loading overlay component
   */
  loadingOverlayComponent?: React.ComponentType
  /**
   * Function to get row class
   */
  getRowClass?: (params: unknown) => string | string[] | undefined
  /**
   * Callback when grid needs to refresh (e.g., filters changed)
   * Used by DataGrid component to trigger server-side refresh
   */
  onRefreshGrid?: () => void
} & EmptyStateConfig
