/**
 * Email Digest Route Component Selectors
 */

export const EmailDigestRouteSelectors = {
  /** Data grid (testIdKey) */
  dataGridKey: 'email-digest-route--data-grid',
  /** Create button (testIdKey) */
  createButtonKey: 'email-digest-route--create-button',
  /** Row actions - View Details option */
  rowActionsViewDetailsKey: 'email-digest-route--row-actions-view-details',
  /** Row actions - View Generated Reports option */
  rowActionsViewGeneratedReportsKey:
    'email-digest-route--row-actions-view-generated-reports',
  /** Row actions - Edit (open in edit mode) option */
  rowActionsEditModeKey: 'email-digest-route--row-actions-edit-mode',
  /** Row actions - Download Report option */
  rowActionsDownloadReportKey:
    'email-digest-route--row-actions-download-report',
  /** Row actions - Delete option */
  rowActionsDeleteKey: 'email-digest-route--row-actions-delete',
  /** Status cell error detail tooltip trigger (testIdKey) */
  statusCellErrorTooltipKey: 'email-digest-route--status-cell-error-tooltip'
} as const
