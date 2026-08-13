import type { ColumnStatePreference } from '../validators/domains/UserPreferences/entities'

// Re-export for external consumers
export type { ColumnStatePreference }

/**
 * Serializable data grid state persisted to user preferences.
 *
 * This shape intentionally excludes all filter state so saved preferences retain
 * only sort and column settings. Filters are neither persisted nor per-user: the
 * selected values are URL-managed (see DataGridState below) and every configured
 * filter is always shown, so nothing about a filter belongs in a stored
 * preference. Adding filter state back here would make applying a filter issue a
 * preference write.
 *
 * Note: Common persisted fields are defined in the baseSchema of
 * createGridFilterValueSchema() in validators/domains/UserPreferences/entities.ts.
 * When adding new persisted fields, add them there to avoid duplication.
 *
 * @template TSortableColumnId - Union type of sortable column IDs
 * @template TColumnId - Union type of all column IDs (default: string)
 */
export interface PersistedDataGridState<
  TSortableColumnId extends string = string,
  TColumnId extends string = string
> {
  sortModel?: {
    colId: TSortableColumnId
    sort: 'asc' | 'desc'
  }
  /**
   * Column state preferences keyed by column ID
   * Stores user preferences for column visibility, pinned state, and width
   */
  columnState?: Partial<Record<TColumnId, ColumnStatePreference>>
  /**
   * Array of column IDs defining the column order
   * Used to restore the exact column order that the user had configured
   */
  columnOrder?: TColumnId[]
  /**
   * Whether the columns panel (tool panel) is open or closed
   * Used to restore the panel state when the grid loads
   */
  isColumnsPanelOpen?: boolean
}

/**
 * Serializable runtime data grid state.
 *
 * This extends the persisted preference shape with live filter state that is
 * used in-memory and for URL synchronization.
 *
 * @template TSortableColumnId - Union type of sortable column IDs
 * @template TFilterKey - Union type of filter keys
 * @template TColumnId - Union type of all column IDs (default: string)
 */
export interface DataGridState<
  TSortableColumnId extends string = string,
  TFilterKey extends string = string,
  TColumnId extends string = string
> extends PersistedDataGridState<TSortableColumnId, TColumnId> {
  selectedFilters?: Partial<Record<TFilterKey, string[]>>
}
