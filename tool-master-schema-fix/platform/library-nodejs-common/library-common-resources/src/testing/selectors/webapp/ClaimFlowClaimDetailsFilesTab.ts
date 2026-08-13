/**
 * Claim Flow claim-details Files tab selectors.
 */

const CLAIM_DETAILS_FILES_TAB_BASE = 'claim-details-files' as const

export const ClaimFlowClaimDetailsFilesTabSelectors = {
  /** File count label above the table */
  countLabel: `${CLAIM_DETAILS_FILES_TAB_BASE}-count-label`,
  /** Files table root */
  table: `${CLAIM_DETAILS_FILES_TAB_BASE}-table`,
  /** Files table row */
  row: `${CLAIM_DETAILS_FILES_TAB_BASE}-row`,
  /** File-name download trigger */
  fileNameButton: `${CLAIM_DETAILS_FILES_TAB_BASE}-name-button`,
  /** File-type cell */
  fileType: `${CLAIM_DETAILS_FILES_TAB_BASE}-type`,
  /** Uploaded-at cell */
  uploadedAt: `${CLAIM_DETAILS_FILES_TAB_BASE}-uploaded-at`,
  /** Download icon button */
  downloadButton: `${CLAIM_DETAILS_FILES_TAB_BASE}-download-button`,
  /** Empty state container */
  emptyState: `${CLAIM_DETAILS_FILES_TAB_BASE}-empty-state`,
  /** DataGrid container key */
  dataGridKey: `${CLAIM_DETAILS_FILES_TAB_BASE}-data-grid`,
  /** File-name filter key */
  fileNameFilterKey: `${CLAIM_DETAILS_FILES_TAB_BASE}-file-name-filter`,
  /** File-type filter key */
  fileTypeFilterKey: `${CLAIM_DETAILS_FILES_TAB_BASE}-file-type-filter`,
  /** Uploaded-at date-range filter key */
  dateUploadedFilterKey: `${CLAIM_DETAILS_FILES_TAB_BASE}-date-uploaded-filter`,
  /** Row actions menu key */
  rowActionsMenuKey: `${CLAIM_DETAILS_FILES_TAB_BASE}-row-actions-menu`,
  /** Open-in-new-tab row action */
  rowActionsOpenInNewTab: `${CLAIM_DETAILS_FILES_TAB_BASE}-row-actions-open-in-new-tab`,
  /** Download row action */
  rowActionsDownload: `${CLAIM_DETAILS_FILES_TAB_BASE}-row-actions-download`
} as const
