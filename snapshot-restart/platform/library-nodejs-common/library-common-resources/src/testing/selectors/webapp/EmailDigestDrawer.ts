/**
 * Email Digest Drawer Component Selectors
 * Webapp-specific component for creating and editing email digest schedules.
 */

export const EmailDigestDrawerSelectors = {
  /** Main drawer container */
  container: 'email-digest-drawer--container',
  /** Header section */
  header: 'email-digest-drawer--header',
  /** Title heading in header (testIdKey) */
  titleKey: 'email-digest-drawer--title',
  /** Description text in header (testIdKey) */
  descriptionKey: 'email-digest-drawer--description',
  /** Actions menu kebab button (testIdKey) */
  actionsMenuKey: 'email-digest-drawer--actions-menu',
  /** Actions menu - Edit option */
  actionsMenuEditKey: 'email-digest-drawer--actions-menu-edit',
  /** Actions menu - Delete option */
  actionsMenuDeleteKey: 'email-digest-drawer--actions-menu-delete',
  /** Content section (scrollable area) */
  content: 'email-digest-drawer--content',
  /** Error alert container - displayed when scheduler has error status */
  errorAlertContainer: 'email-digest-drawer--error-alert',
  /** Title field wrapper */
  titleFieldWrapper: 'email-digest-drawer--title-field-wrapper',
  /** Title text field (testIdKey) */
  titleFieldKey: 'email-digest-drawer--title-field',
  /** Email subject field wrapper */
  emailSubjectFieldWrapper: 'email-digest-drawer--email-subject-field-wrapper',
  /** Email subject text field (testIdKey) */
  emailSubjectFieldKey: 'email-digest-drawer--email-subject-field',
  /** Recipients field wrapper */
  recipientsFieldWrapper: 'email-digest-drawer--recipients-field-wrapper',
  /** Recipients text area (testIdKey) */
  recipientsFieldKey: 'email-digest-drawer--recipients-field',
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
  /** Delete button (edit mode only) */
  deleteButtonKey: 'email-digest-drawer--delete-button',
  /** Save/Create button */
  saveButtonKey: 'email-digest-drawer--save-button'
} as const
