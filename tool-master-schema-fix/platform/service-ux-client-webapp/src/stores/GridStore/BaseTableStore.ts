import type { ColDef, GridApi } from 'ag-grid-community'
import { action, computed, makeObservable, observable } from 'mobx'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  safeGetLocalStorageItem,
  safeSetLocalStorageItem
} from '../../libs/helpers/localStorage'
import type { ColumnConfig, TableStore } from './types'

type NonSortableFields =
  | 'actions'
  | 'has837'
  | 'ediFile'
  | 'lastUpdatedDisplay'
  | 'totals'

/**
 * AG Grid initial state interface for sort model persistence
 *
 * Note: The sort model structure (colId + sort: 'asc'|'desc') is now standardized
 * in DataGridState from @/library-common-resources/types/dataGridState
 */
interface GridInitialState {
  sorting?: {
    sortModel: Array<{
      colId: string
      sort: 'asc' | 'desc'
    }>
  }
}

/**
 * Serializable table state for localStorage persistence
 *
 * @deprecated This interface is part of the deprecated BaseTableStore.
 * For new code, use DataGridState from @/library-common-resources/types/dataGridState
 * with BaseDataGridStore instead.
 */
export interface TableState<TEntity> {
  columnVisibility: Record<string, boolean>
  allColumnOrder: string[]
  sortModel?: {
    field: Exclude<keyof TEntity, NonSortableFields>
    direction: 'asc' | 'desc'
  }
  pageSize?: number
}

/**
 * Base configuration for a table store
 */
export interface BaseTableStoreConfig<TEntity extends object = object> {
  /** Name of the table to help traceability */
  tableName: string
  /** Unique key for localStorage storage */
  storageKey: string
  /** Master column configuration */
  columnsConfig: ColumnConfig<keyof TEntity & string>[]
  /** Default column visibility */
  defaultColumnVisibility: Record<keyof TEntity, boolean>
  /** Default column order */
  defaultColumnOrder: Array<keyof TEntity>
  /** Default page size */
  defaultPageSize?: number
}

/**
 * Base class for table stores with localStorage persistence
 *
 * @deprecated This class is deprecated and should not be used for new implementations.
 * Use BaseDataGridStore instead, which provides a more modern and flexible approach with:
 * - Integrated filter management with visibility controls
 * - Server-side and client-side row model support
 * - Built-in search functionality
 * - Type-safe URL state synchronization
 * - Standardized filter configuration via DataGridFilterConfig
 * - Better separation of concerns between data management and UI
 *
 * Migration guide:
 * 1. Extend BaseDataGridStore instead of BaseTableStore
 * 2. Implement abstract methods: createFilterConfigs(), createServerSideDatasource()
 * 3. Use DataGrid component instead of FancyDataTable
 * 4. Remove custom toolbar and filter components (now handled by DataGrid)
 * 5. Define filter configs using DataGridFilterConfig pattern
 *
 * See ContractChargesStore and ContractStandardChargesRoute for reference implementation.
 */
export abstract class BaseTableStore<TEntity extends object>
  extends BaseStore<BaseTableStoreConfig<TEntity>>
  implements TableStore<TEntity>
{
  @observable private $colDefs: ColDef<TEntity>[] = []
  @observable private $columnVisibility: Record<keyof TEntity, boolean>
  @observable private $allColumnOrder: Array<keyof TEntity>
  @observable private $sortModel?: {
    field: Exclude<keyof TEntity, NonSortableFields>
    direction: 'asc' | 'desc'
  }
  @observable private $pageSize: number
  @observable private $currentPage: number = 1
  @observable private $columnMenuOpen: boolean = false

  constructor(rootStore: RootStore, config: BaseTableStoreConfig<TEntity>) {
    super(rootStore, config)

    // Load persisted state or use defaults
    const persistedState = this._loadTableState()

    makeObservable(this)

    // Convert string-based state to typed state
    if (persistedState) {
      // Persistence boundary: TableState stores stringly-typed keys (JSON has no
      // knowledge of TEntity). _migrateColumnState has already reconciled the
      // stored keys against columnsConfig, so narrowing back to keyof TEntity is
      // safe and a runtime re-validation would duplicate that work.
      this.$columnVisibility = persistedState.columnVisibility as Record<
        keyof TEntity,
        boolean
      >
      this.$allColumnOrder = persistedState.allColumnOrder as Array<
        keyof TEntity
      >
      this.$sortModel = persistedState.sortModel
      this.$pageSize = persistedState.pageSize ?? config.defaultPageSize ?? 25
    } else {
      this.$columnVisibility = config.defaultColumnVisibility
      this.$allColumnOrder = config.defaultColumnOrder.filter(
        (id: keyof TEntity) => id !== 'actions'
      )
      this.$sortModel = undefined
      this.$pageSize = config.defaultPageSize ?? 25
      this.$currentPage = 1
    }
  }

  /**
   * Public Methods
   */

  /**
   * Check if a column can be hidden based on the master configuration
   */
  canHideColumn(columnId: keyof TEntity): boolean {
    const columnConfig = this._options.columnsConfig.find(
      (config: ColumnConfig<keyof TEntity & string>) => config.id === columnId
    )
    return columnConfig?.canHide ?? false
  }

  /**
   * Apply persisted sort state to grid via AG Grid API
   */
  applyPersistedSortToGrid(gridApi: GridApi<TEntity> | null | undefined) {
    if (!this.$sortModel || !gridApi) return

    // Clear any existing sort first to ensure single-column sorting
    gridApi.applyColumnState({
      defaultState: { sort: null }
    })

    // Apply the persisted sort state
    gridApi.applyColumnState({
      state: [
        {
          colId: String(this.$sortModel.field),
          sort: this.$sortModel.direction
        }
      ],
      defaultState: { sort: null }
    })
  }

  /**
   * Get initial state for AG Grid including persisted sort state
   */
  getInitialState(): GridInitialState {
    const initialState: GridInitialState = {}

    if (this.$sortModel) {
      initialState.sorting = {
        sortModel: [
          {
            colId: String(this.$sortModel.field),
            sort: this.$sortModel.direction
          }
        ]
      }
    }

    return initialState
  }

  /**
   * Get a sortable field from a given field
   */
  getSortableField(
    field: keyof TEntity
  ): Exclude<keyof TEntity, NonSortableFields> {
    // TypeScript cannot narrow a bare keyof TEntity against the NonSortableFields
    // string union without a runtime check, and callers only pass sortable grid
    // columns. A runtime guard would need a fallback value and change behavior.
    return field as Exclude<keyof TEntity, NonSortableFields>
  }

  /**
   * Get visible columns in their current order (excluding actions column)
   */
  getVisibleColumnOrder(): string[] {
    if (!this.$colDefs.length) {
      return this._options.defaultColumnOrder
        .filter((id: keyof TEntity) => id !== 'actions')
        .map(id => String(id))
    }

    return this.$colDefs
      .filter(col => (col.field || col.colId) !== 'actions')
      .map(col => col.field || col.colId || '')
  }

  /**
   * Get column configuration by column ID
   */
  getColumnConfig(columnId: string): ColumnConfig<string> | undefined {
    return this._options.columnsConfig.find(
      (config: ColumnConfig<keyof TEntity & string>) => config.id === columnId
    )
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the column definitions for AG Grid
   */
  @computed
  get colDefs(): ColDef<TEntity>[] {
    return this.$colDefs
  }

  /**
   * Gets the column visibility settings
   */
  @computed
  get columnVisibility(): Record<keyof TEntity, boolean> {
    return this.$columnVisibility
  }

  /**
   * Gets the complete column order
   */
  @computed
  get allColumnOrder(): Array<keyof TEntity> {
    return this.$allColumnOrder
  }

  /**
   * Gets the sort model
   */
  @computed
  get sortModel():
    | {
        field: Exclude<keyof TEntity, NonSortableFields>
        direction: 'asc' | 'desc'
      }
    | undefined {
    return this.$sortModel
  }

  /**
   * Gets the page size
   */
  @computed
  get pageSize(): number {
    return this.$pageSize
  }

  /**
   * Gets the current page
   */
  @computed
  get currentPage(): number {
    return this.$currentPage
  }

  /**
   * Gets the column menu open state
   */
  @computed
  get columnMenuOpen(): boolean {
    return this.$columnMenuOpen
  }

  /**
   * Get the visible column order (derived from allColumnOrder and columnVisibility)
   */
  @computed
  get visibleColumnOrder(): Array<keyof TEntity> {
    return this.$allColumnOrder.filter(
      columnId => this.$columnVisibility[columnId]
    )
  }

  /**
   * Get column definitions excluding the actions column and columns with hide: true (for use with ColumnVisibilityAndOrderMenu)
   */
  @computed
  get colDefsForMenu(): ColDef<TEntity>[] {
    return this.$colDefs.filter(colDef => {
      const columnId = colDef.field || colDef.colId
      return columnId && columnId !== 'actions' && !colDef.hide
    })
  }

  /**
   * Actions
   */

  /**
   * Update current page (in-memory only, not persisted)
   */
  @action
  updateCurrentPage(newPage: number): void {
    this.$currentPage = newPage
  }

  /**
   * Reset current page to first page
   */
  @action
  resetCurrentPage(): void {
    this.$currentPage = 1
  }

  /**
   * Reset current page when data changes (useful for filters, sorting changes)
   */
  @action
  resetCurrentPageOnDataChange(): void {
    this.$currentPage = 1
  }

  /**
   * Update page size and persist state
   */
  @action
  updatePageSize(newPageSize: number): void {
    this.$pageSize = newPageSize
    this.$currentPage = 1
    this._saveTableState()
  }

  /**
   * Update page size without persisting (for URL-driven state)
   */
  @action
  protected _updatePageSizeTransient(newPageSize: number): void {
    this.$pageSize = newPageSize
  }

  /**
   * Update column visibility without persisting (for URL-driven state)
   */
  @action
  protected _updateColumnVisibilityTransient(
    column: keyof TEntity,
    isVisible: boolean
  ): void {
    this.$columnVisibility = {
      ...this.$columnVisibility,
      [column]: isVisible
    }
  }

  /**
   * Apply current column visibility state to column definitions
   * This is useful after updating visibility programmatically (e.g., from URL state)
   */
  @action
  protected _applyColumnVisibilityToColDefs(): void {
    // Update colDefs to reflect current visibility state
    this.$colDefs = this.$colDefs.map(colDef => {
      const columnId = colDef.field || colDef.colId

      if (
        columnId &&
        columnId !== 'actions' &&
        this._isVisibilityKey(columnId)
      ) {
        return {
          ...colDef,
          hide: !this.$columnVisibility[columnId]
        }
      }

      return colDef
    })
  }

  /**
   * Update sort model without persisting (for URL-driven state)
   */
  @action
  protected _updateSortModelTransient(
    field: keyof TEntity,
    direction: 'asc' | 'desc'
  ): void {
    this.$sortModel = {
      field: this.getSortableField(field),
      direction
    }
  }

  /**
   * Clear sort model without persisting (for URL-driven state)
   */
  @action
  protected _clearSortModelTransient(): void {
    this.$sortModel = undefined
  }

  /**
   * Set column definitions and apply persisted column order
   */
  @action
  setColDefs(colDefs: ColDef<TEntity>[]): void {
    this.$colDefs = colDefs
    this._applyPersistedColumnOrder()
    this._applyPersistedSortToColDefs()
  }

  /**
   * Update column order and rearrange column definitions
   */
  @action
  updateColumnOrder(order: Array<keyof TEntity>): void {
    this.$allColumnOrder = order
    this._applyPersistedColumnOrder()
    this._saveTableState()
  }

  /**
   * Toggle visibility of a column
   */
  @action
  setColumnVisibility(column: keyof TEntity, isVisible: boolean): void {
    if (!this.canHideColumn(column)) return

    this.$columnVisibility = {
      ...this.$columnVisibility,
      [column]: isVisible
    }
    this._saveTableState()
  }

  /**
   * Update sort model and persist state
   */
  @action
  updateSortModel(field: keyof TEntity, direction: 'asc' | 'desc'): void {
    this.$sortModel = {
      field: this.getSortableField(field),
      direction
    }
    this._applyPersistedSortToColDefs()
    this._saveTableState()
  }

  /**
   * Clear sort model and persist state
   */
  @action
  clearSortModel(): void {
    this.$sortModel = undefined
    this._applyPersistedSortToColDefs()
    this._saveTableState()
  }

  /**
   * Set column menu open state
   */
  @action
  setColumnMenuOpen(isOpen: boolean): void {
    this.$columnMenuOpen = isOpen
  }

  /**
   * Reset table to default order, visibility, and page size
   */
  @action
  resetToDefaultColumns(): void {
    this.$columnVisibility = this._createDefaultColumnVisibility()
    this.$allColumnOrder = this._createDefaultColumnOrder()
    this.$sortModel = undefined
    this.$pageSize = this._options.defaultPageSize ?? 25
    this.$currentPage = 1

    this._clearTableState()

    // Immediately apply the reset column order to colDefs if they exist
    // This ensures the column definitions reflect the default state right away
    if (this.$colDefs.length > 0) {
      this._applyPersistedColumnOrder()
      this._applyPersistedSortToColDefs()
    }
  }

  /**
   * Private Methods
   */

  /**
   * Type guard narrowing an AG Grid string colId to a known visibility key
   */
  private _isVisibilityKey(
    columnId: string
  ): columnId is keyof TEntity & string {
    return columnId in this.$columnVisibility
  }

  /**
   * Create a defensive copy of the default column visibility
   */
  private _createDefaultColumnVisibility(): Record<keyof TEntity, boolean> {
    return { ...this._options.defaultColumnVisibility }
  }

  /**
   * Create a defensive copy of the default column order (excluding actions)
   */
  private _createDefaultColumnOrder(): Array<keyof TEntity> {
    return [...this._options.defaultColumnOrder].filter(
      (col: keyof TEntity) => col !== 'actions'
    )
  }

  /**
   * Apply persisted sort state directly to column definitions
   */
  private _applyPersistedSortToColDefs(): void {
    // Clear any existing sort from all columns first
    this.$colDefs = this.$colDefs.map(col => ({
      ...col,
      sort: undefined
    }))

    // If no sort model, we're done (all columns now have no sort)
    if (!this.$sortModel) return

    // Find the column that should be sorted
    const targetColumnIndex = this.$colDefs.findIndex(
      col => (col.field || col.colId) === this.$sortModel?.field
    )

    if (targetColumnIndex >= 0) {
      // Add sort to the target column
      this.$colDefs[targetColumnIndex] = {
        ...this.$colDefs[targetColumnIndex],
        sort: this.$sortModel.direction
      }
    }
  }

  /**
   * Apply persisted column order to column definitions
   */
  private _applyPersistedColumnOrder(): void {
    // Rearrange the column definitions based on the persisted order
    const reorderedColDefs = this.$allColumnOrder
      .map(colId =>
        this.$colDefs.find(col => (col.field || col.colId) === colId)
      )
      .filter(isDefined)

    // Find and append the actions column to keep it last
    const actionsColDef = this.$colDefs.find(
      col => (col.field || col.colId) === 'actions'
    )

    if (actionsColDef) {
      reorderedColDefs.push(actionsColDef)
    }

    // Update the column definitions state
    this.$colDefs = reorderedColDefs
  }

  /**
   * Load table state from localStorage
   */
  private _loadTableState(): TableState<TEntity> | null {
    const stored = safeGetLocalStorageItem<TableState<TEntity>>(
      this.environment.localStorage,
      this._options.storageKey,
      {
        parseJson: true
      }
    )

    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
      return null
    }

    // The object/array guards above have already narrowed stored to TableState
    const tableState = stored

    // Migrate: Check for missing columns and add them with default visibility
    const migratedState = this._migrateColumnState(tableState)

    // If migration occurred, save the updated state
    if (migratedState !== tableState) {
      safeSetLocalStorageItem(
        this.environment.localStorage,
        this._options.storageKey,
        migratedState
      )
    }

    return migratedState
  }

  /**
   * Migrate column state to include any new columns that were added
   * Returns the migrated state (which may be the same as input if no migration needed)
   */
  private _migrateColumnState(
    storedState: TableState<TEntity>
  ): TableState<TEntity> {
    let needsMigration = false
    const migratedVisibility = { ...storedState.columnVisibility }
    const migratedOrder = [...storedState.allColumnOrder]

    // Check each column in the config to see if it's missing from stored state
    for (const columnConfig of this._options.columnsConfig) {
      const columnId = columnConfig.id

      // Skip the actions column as it's handled separately
      if (columnId === 'actions') {
        continue
      }

      // If column is missing from visibility, add it with default visibility
      if (!(columnId in migratedVisibility)) {
        migratedVisibility[columnId] = columnConfig.defaultVisible
        needsMigration = true
      }

      // If column is missing from order, insert it at its default position
      if (!migratedOrder.includes(columnId)) {
        // Find the correct position based on defaultOrder.
        // The logic below counts how many columns (excluding 'actions') with a defaultOrder
        // less than or equal to the current column's defaultOrder are already present in migratedOrder.
        // This ensures the new column is inserted in the correct order relative to existing columns.
        const insertIndex = this._options.columnsConfig.filter(
          c =>
            c.id !== 'actions' &&
            c.defaultOrder <= columnConfig.defaultOrder &&
            migratedOrder.includes(c.id)
        ).length

        migratedOrder.splice(insertIndex, 0, columnId)
        needsMigration = true
      }
    }

    // Return migrated state if changes were made, otherwise return original
    return needsMigration
      ? {
          ...storedState,
          columnVisibility: migratedVisibility,
          allColumnOrder: migratedOrder
        }
      : storedState
  }

  /**
   * Save current table state to localStorage
   */
  private _saveTableState(): void {
    const state: TableState<TEntity> = {
      columnVisibility: Object.fromEntries(
        Object.entries(this.$columnVisibility).map(
          ([key, value]): [string, boolean] => [String(key), Boolean(value)]
        )
      ),
      allColumnOrder: this.$allColumnOrder.map(col => String(col)),
      sortModel: this.$sortModel,
      pageSize: this.$pageSize
    }

    safeSetLocalStorageItem(
      this.environment.localStorage,
      this._options.storageKey,
      state
    )
  }

  /**
   * Clear table state from localStorage
   */
  private _clearTableState(): void {
    const defaultVisibility = Object.fromEntries(
      Object.entries(this._options.defaultColumnVisibility).map(
        ([key, value]): [string, boolean] => [String(key), Boolean(value)]
      )
    )

    const defaultOrder = this._options.defaultColumnOrder
      .filter((col: keyof TEntity) => col !== 'actions')
      .map(col => String(col))

    safeSetLocalStorageItem(
      this.environment.localStorage,
      this._options.storageKey,
      {
        columnVisibility: defaultVisibility,
        allColumnOrder: defaultOrder,
        sortModel: undefined,
        pageSize: this._options.defaultPageSize ?? 25
      }
    )
  }

  /**
   * Static Methods
   */
}
