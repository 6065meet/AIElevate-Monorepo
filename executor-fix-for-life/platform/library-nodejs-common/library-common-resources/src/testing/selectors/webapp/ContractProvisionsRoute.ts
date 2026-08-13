/**
 * Contract Provisions Route Component Selectors
 * Webapp-specific component for displaying and managing contract provisions.
 */

export const ContractProvisionsRouteSelectors = {
  /** DataGrid container for provisions list */
  dataGrid: 'contract-provisions-route--data-grid',
  /** Create new provision button in toolbar */
  createButtonKey: 'contract-provisions-route--create-button',
  /** Row actions menu testIdKey */
  rowActionsMenuKey: 'contract-provisions-route--row-actions-menu'
} as const
