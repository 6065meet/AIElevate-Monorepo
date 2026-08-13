/**
 * Column Visibility and Order Menu Component Selectors
 * Webapp-specific component for managing column visibility and order in data tables.
 */

export const ColumnVisibilityAndOrderMenuSelectors = {
  /** Root container for the column settings menu */
  containerKey: 'column-visibility-and-order-menu--container',

  /** Item key format with columnId token */
  itemKeyFormat: '{columnId}'
} as const
