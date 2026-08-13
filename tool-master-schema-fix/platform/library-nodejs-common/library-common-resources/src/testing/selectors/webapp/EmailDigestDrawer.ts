/**
 * Email Digest Drawer Component Selectors
 * Webapp-specific component for creating and editing email digest schedules.
 */

const GENERATED_REPORTS_FILTER_BASE = 'email-digest-drawer--generated-reports'

export const EmailDigestDrawerSelectors = {
  /** Main drawer container */
  container: 'email-digest-drawer--container',
  /** Header section */
  header: 'email-digest-drawer--header',
  /** Title heading in header (testIdKey) */
  titleKey: 'email-digest-drawer--title',
  /** Description text in header (testIdKey) */
  descriptionKey: 'email-digest-drawer--description',
  /** Tab list for edit mode sections (testIdKey) */
  tabsListKey: 'email-digest-drawer--tabs-list',
  /** Details tab trigger (testIdKey) */
  detailsTabKey: 'email-digest-drawer--details-tab',
  /** Generated reports tab trigger (testIdKey) */
  generatedReportsTabKey: 'email-digest-drawer--generated-reports-tab',
  /** Content wrapper shown in generated reports tab */
  generatedReportsContent: 'email-digest-drawer--generated-reports-content',
  /** Generated reports status filter trigger (testIdKey) */
  generatedReportsStatusFilterKey: `${GENERATED_REPORTS_FILTER_BASE}-status-filter`,
  /** Generated reports send date filter trigger (testIdKey) */
  generatedReportsSendDateFilterKey: `${GENERATED_REPORTS_FILTER_BASE}-send-date-filter`,
  /** Generated reports recipients filter trigger (testIdKey) */
  generatedReportsRecipientsFilterKey: `${GENERATED_REPORTS_FILTER_BASE}-recipients-filter`,
  /** Actions menu kebab button (testIdKey) */
  actionsMenuKey: 'email-digest-drawer--actions-menu',
  /** Actions menu - View option (switches back to view/read-only mode) */
  actionsMenuViewKey: 'email-digest-drawer--actions-menu-view',
  /** Actions menu - Edit option */
  actionsMenuEditKey: 'email-digest-drawer--actions-menu-edit',
  /** Actions menu - Delete option */
  actionsMenuDeleteKey: 'email-digest-drawer--actions-menu-delete',
  /** Content section (scrollable area) */
  content: 'email-digest-drawer--content',
  /** Error alert container - displayed when scheduler has error status */
  errorAlertContainer: 'email-digest-drawer--error-alert',
  /** Title field wrapper (testIdKey) */
  titleFieldWrapperKey: 'email-digest-drawer--title-field-wrapper',
  /** Title text field (testIdKey) */
  titleFieldKey: 'email-digest-drawer--title-field',
  /** Description field info button (testIdKey) */
  descriptionInfoButtonKey: 'email-digest-drawer--description-info-button',
  /** Email subject field wrapper (testIdKey) */
  emailSubjectFieldWrapperKey:
    'email-digest-drawer--email-subject-field-wrapper',
  /** Email subject text field (testIdKey) */
  emailSubjectFieldKey: 'email-digest-drawer--email-subject-field',
  /** Email subject field info button (testIdKey) */
  emailSubjectInfoButtonKey: 'email-digest-drawer--email-subject-info-button',
  /** Recipients field wrapper (testIdKey) */
  recipientsFieldWrapperKey: 'email-digest-drawer--recipients-field-wrapper',
  /** Recipients text area (testIdKey) */
  recipientsFieldKey: 'email-digest-drawer--recipients-field',
  /** Recipients field info button (testIdKey) */
  recipientsInfoButtonKey: 'email-digest-drawer--recipients-info-button',
  /** Recipients counter (testIdKey) */
  recipientsCounterKey: 'email-digest-drawer--recipients-counter',
  /** Status field wrapper */
  statusFieldWrapper: 'email-digest-drawer--status-field-wrapper',
  /** Status tag group (testIdKey) */
  statusFieldKey: 'email-digest-drawer--status-field',
  /** Start on date field wrapper */
  startOnDateFieldWrapper: 'email-digest-drawer--start-on-date-field-wrapper',
  /** Start on date field (testIdKey) */
  startOnDateFieldKey: 'email-digest-drawer--start-on-date-field',
  /** Time field wrapper */
  timeFieldWrapper: 'email-digest-drawer--time-field-wrapper',
  /** Time field (testIdKey) */
  timeFieldKey: 'email-digest-drawer--time-field',
  /** Timezone field wrapper */
  timezoneFieldWrapper: 'email-digest-drawer--timezone-field-wrapper',
  /** Timezone select (testIdKey) */
  timezoneSelectKey: 'email-digest-drawer--timezone-select',
  /** Frequency field wrapper */
  frequencyFieldWrapper: 'email-digest-drawer--frequency-field-wrapper',
  /** Frequency select (testIdKey) */
  frequencySelectKey: 'email-digest-drawer--frequency-select',
  /** Organizations field wrapper (testIdKey) */
  organizationsFieldWrapperKey:
    'email-digest-drawer--organizations-field-wrapper',
  /** Organizations picker (testIdKey) */
  organizationsPickerKey: 'email-digest-drawer--organizations-picker',
  /** Custom days wrapper */
  customDaysWrapper: 'email-digest-drawer--custom-days-wrapper',
  /** Custom repeats every label (testIdKey) */
  customRepeatsEveryLabelKey: 'email-digest-drawer--custom-repeats-every-label',
  /** Custom on label (testIdKey) */
  customOnLabelKey: 'email-digest-drawer--custom-on-label',
  /** Custom interval select (testIdKey) */
  customIntervalSelectKey: 'email-digest-drawer--custom-interval-select',
  /** Custom unit select (testIdKey) */
  customUnitSelectKey: 'email-digest-drawer--custom-unit-select',
  /** Custom days buttons container */
  customDaysButtons: 'email-digest-drawer--custom-days-buttons',
  /** Custom day button (testIdKey) */
  customDayButtonKey: 'email-digest-drawer--custom-day-button',
  /** Custom monthly pattern select (testIdKey) */
  customMonthlyPatternSelectKey:
    'email-digest-drawer--custom-monthly-pattern-select',
  /** Custom days error message (testIdKey) */
  customDaysErrorKey: 'email-digest-drawer--custom-days-error',
  /** Schedule summary wrapper */
  scheduleSummaryWrapper: 'email-digest-drawer--schedule-summary-wrapper',
  /** Schedule summary section */
  scheduleSummary: 'email-digest-drawer--schedule-summary',
  /** Schedule text (testIdKey) */
  scheduleTextKey: 'email-digest-drawer--schedule-text',
  /** Next send text (testIdKey) */
  nextSendTextKey: 'email-digest-drawer--next-send-text',
  /** Footer section with action buttons */
  footer: 'email-digest-drawer--footer',
  /** Close button (X icon) */
  closeButtonKey: 'email-digest-drawer--close-button',
  /** Cancel button */
  cancelButtonKey: 'email-digest-drawer--cancel-button',
  /** Footer edit button (read-only mode only) */
  editButtonKey: 'email-digest-drawer--edit-button',
  /** Delete button (read-only mode only) */
  deleteButtonKey: 'email-digest-drawer--delete-button',
  /** Save/Create button */
  saveButtonKey: 'email-digest-drawer--save-button',
  /** Preview Report button (create and edit modes) */
  previewReportButtonKey: 'email-digest-drawer--preview-report-button',
  /** Report row actions menu (testIdKey) */
  reportActionsMenuKey: 'email-digest-drawer--report-actions-menu',
  /** Report row actions - View Report option */
  reportActionsViewKey: 'email-digest-drawer--report-actions-view',
  /** Report row actions - Download Report option */
  reportActionsDownloadKey: 'email-digest-drawer--report-actions-download',
  /** Checkbox for selecting a single report row for bulk export */
  reportSelectionCheckbox: 'email-digest-drawer--report-selection-checkbox',
  /** Selected report count label shown alongside the export button */
  reportSelectedCountLabel: 'email-digest-drawer--report-selected-count-label',
  /** Export selected reports button (testIdKey) */
  exportSelectedReportsKey: 'email-digest-drawer--export-selected-reports'
} as const
