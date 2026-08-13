/**
 * ClaimFlow Route Selectors
 * Selectors for the Claim Flow route and its components
 */

export const ClaimFlowRouteSelectors = {
  /** Universal menu for claim flow actions */
  universalMenu: 'claimflow-universal-menu',
  /** Filter popover trigger and container */
  filterPopover: 'filter-popover',
  /** Thumbs up feedback button */
  thumbsUpButton: 'thumbs-up-button',
  /** Thumbs down feedback button */
  thumbsDownButton: 'thumbs-down-button',

  // Main Route
  /** Main content container for claim flow */
  content: 'claim-flow-content',
  /** Header section of claim flow */
  header: 'claim-flow-header',
  /** Menu item in claim flow universal menu */
  menuItem: 'claim-flow-menu-item',

  // Filters
  /** Filters container */
  filters: 'claim-flow-filters',
  /** Filter button */
  filterButton: 'claim-flow-filter-button',
  /** Search input field */
  input: 'claim-flow-input',

  // Table
  /** Main claim summary table */
  table: 'claim-flow-table',
  /** Row actions menu in table */
  rowActionsMenu: 'claim-flow-row-actions-menu',
  /** Row action menu item */
  rowActionsMenuItem: 'claim-flow-row-actions-menu-item',

  // Breadcrumbs
  /** ID portion of a Claim Flow breadcrumb label */
  breadcrumbId: 'claim-flow-breadcrumb-id',
  /** Key identifying which breadcrumb ID is being rendered */
  breadcrumbIdKeyFormat: '{kind}',

  // Claim Details Modal
  /** Claim details modal container */
  modal: 'claim-details-modal',
  /** Header section of claim details modal */
  modalHeader: 'claim-details-header',
  /** Title in claim details modal */
  modalTitle: 'claim-details-title',
  /** Potential revenue pill/button in modal header */
  modalPotentialRevenue: 'claim-details-potential-revenue',
  /** Subheader section of claim details modal */
  modalSubheader: 'claim-details-subheader',
  /** Tabs container in claim details modal */
  modalTabs: 'claim-details-tabs',
  /** Individual tab in claim details modal */
  modalTab: 'claim-details-tab',
  /** Content area of claim details modal */
  modalContent: 'claim-details-content',
  /** Footer section of claim details modal */
  modalFooter: 'claim-details-footer',
  /** Generic button in claim details modal (navigation, actions, etc.) */
  modalButton: 'claim-details-button',

  // Overview Tab
  /** Info card container (Claim Information, Encounter Information, etc.) */
  infoCard: 'claim-details-info-card',
  /** Info card field label */
  infoCardLabel: 'claim-details-info-card-label',
  /** Info card field value */
  infoCardValue: 'claim-details-info-card-value',
  /** Copy button for info card fields */
  infoCardCopyButton: 'claim-details-info-card-copy-button',
  /** View Services link/button */
  viewServicesButton: 'claim-details-view-services-button',
  /** Service overview metric value */
  serviceMetricValue: 'claim-details-service-metric-value',
  /** Metric amount label */
  metricAmountLabel: 'claim-details-metric-amount-label',
  /** Metric amount value */
  metricAmountValue: 'claim-details-metric-amount-value',

  // Services Tab
  /** View Denied Services Only toggle/switch */
  viewDeniedServicesToggle: 'claim-details-view-denied-services-toggle',
  /** Expand all services button */
  expandAllServicesButton: 'claim-details-expand-all-services-button',
  /** Collapse all services button */
  collapseAllServicesButton: 'claim-details-collapse-all-services-button',
  /** Service count label */
  serviceCountLabel: 'claim-details-service-count-label',
  /** Service accordion item */
  serviceAccordionItem: 'claim-details-service-accordion-item',
  /** Service accordion trigger/header */
  serviceAccordionTrigger: 'claim-details-service-accordion-trigger',
  /** Potential revenue pill for individual service */
  servicePotentialRevenue: 'claim-details-service-potential-revenue',
  /** Feedback text input field */
  feedbackInput: 'claim-details-feedback-input',
  /** Send feedback button */
  sendFeedbackButton: 'claim-details-send-feedback-button',
  /** Cancel feedback button */
  cancelFeedbackButton: 'claim-details-cancel-feedback-button',
  /** Appeal details table */
  appealDetailsTable: 'claim-details-appeal-details-table',
  /** Appeal details table cell */
  appealTableCell: 'claim-details-appeal-table-cell',

  // Recommendation Tab
  /** Confidence score label */
  recommendationConfidenceLabel:
    'claim-details-recommendation-confidence-label',
  /** Confidence score metric tag/value */
  recommendationConfidenceScore:
    'claim-details-recommendation-confidence-score',
  /** Copy recommendation button */
  recommendationCopyButton: 'claim-details-recommendation-copy-button',
  /** Download recommendation as PDF button */
  recommendationDownloadButton: 'claim-details-recommendation-download-button',
  /** Service recommendation item container */
  serviceRecommendationItem: 'claim-details-service-recommendation-item',
  /** Service status tag (Denied, Paid, Adjusted) for a recommendation item */
  serviceRecommendationStatus: 'claim-details-service-recommendation-status',
  /** Service recommendation summary/message */
  serviceRecommendationSummary: 'claim-details-service-recommendation-summary',

  // AI Agent Log Tab
  /** AI Agent log table header */
  agentLogTableHeader: 'claim-details-agent-log-table-header',
  /** AI Agent log table header cell */
  agentLogTableHeaderCell: 'claim-details-agent-log-table-header-cell',
  /** AI Agent log table row */
  agentLogTableRow: 'claim-details-agent-log-table-row',
  /** AI Agent log table cell */
  agentLogTableCell: 'claim-details-agent-log-table-cell',
  /** AI Agent log status badge/pill */
  agentLogStatusBadge: 'claim-details-agent-log-status-badge',
  /** AI Agent log view event button */
  agentLogViewEventButton: 'claim-details-agent-log-view-event-button',

  // Files Tab
  /** File list item/card */
  fileListItem: 'claim-details-file-list-item',
  /** File icon */
  fileIcon: 'claim-details-file-icon',
  /** File name/title */
  fileName: 'claim-details-file-name',
  /** File type badge/pill */
  fileTypeBadge: 'claim-details-file-type-badge',
  /** File description */
  fileDescription: 'claim-details-file-description',
  /** Download file button */
  fileDownloadButton: 'claim-details-file-download-button',
  /** Empty state container (no files) */
  filesEmptyState: 'claim-details-files-empty-state',

  // Report source hint
  /** Info button shown when navigating from an email digest report */
  reportSourceInfoKey: 'claim-flow-report-source-info'
} as const
