import type { ColumnStatePreference } from '../validators/domains/UserPreferences/entities'

// Re-export for external consumers
export type { ColumnStatePreference }

/**
 * Serializable data grid state for grid persistence
 * This is the TypeScript source of truth that Zod schemas validate against
 *
 * Note: Common fields (those not specific to enum types) are defined in the baseSchema
 * of createGridFilterValueSchema() in validators/domains/UserPreferences/entities.ts
 * When adding new common fields, add them to baseSchema to avoid duplication.
 *
 * @template TSortableColumnId - Union type of sortable column IDs
 * @template TFilterKey - Union type of filter keys
 * @template TColumnId - Union type of all column IDs (default: string)
 */
export interface DataGridState<
  TSortableColumnId extends string = string,
  TFilterKey extends string = string,
  TColumnId extends string = string
> {
  visibleFilters?: Record<TFilterKey, boolean>
  selectedFilters?: Partial<Record<TFilterKey, string[]>>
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
