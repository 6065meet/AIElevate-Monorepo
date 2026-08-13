/**
 * DatePicker Component Selectors
 */
export const DatePickerSelectors = {
  basicDatePicker: {
    container: 'date-picker--basic-container',
    label: 'date-picker--basic-label',
    dateInput: 'date-picker--basic-date-input',
    fieldGroup: 'date-picker--basic-field-group',
    clearButton: 'date-picker--basic-clear-button',
    calendarButton: 'date-picker--basic-calendar-button',
    pickerContent: 'date-picker--basic-picker-content',
    calendar: 'date-picker--basic-calendar',
    description: 'date-picker--basic-description',
    errorMessage: 'date-picker--basic-error-message'
  },
  basicDateRangePicker: {
    container: 'date-range-picker--basic-container',
    label: 'date-range-picker--basic-label',
    description: 'date-range-picker--basic-description',
    errorMessage: 'date-range-picker--basic-error-message',
    rangeSelector: 'date-range-picker--basic-range-selector',
    customRangeSelector: 'date-range-picker--basic-custom-range-selector',
    simpleDateRangePicker: 'date-range-picker--basic-simple'
  },
  calendarTriggerButton: {
    button: 'calendar-trigger-button'
  },
  clearButton: {
    button: 'clear-button'
  },
  customRangeSelector: {
    container: 'custom-range-selector-container',
    select: 'custom-range-selector-select',
    selectTrigger: 'custom-range-selector-select-trigger',
    dateRangePicker: 'custom-range-selector-date-range-picker',
    pickerContent: 'custom-range-selector-picker-content',
    rangeCalendar: 'custom-range-selector-range-calendar',
    description: 'custom-range-selector-description',
    errorMessage: 'custom-range-selector-error-message',
    selectPopover: 'custom-range-selector-select-popover',
    selectListBox: 'custom-range-selector-select-listbox'
  },
  rangeSelector: {
    container: 'range-selector-container',
    select: 'range-selector-select',
    selectTrigger: 'range-selector-select-trigger',
    description: 'range-selector-description',
    errorMessage: 'range-selector-error-message',
    selectPopover: 'range-selector-select-popover',
    selectListBox: 'range-selector-select-listbox'
  },
  simpleDateRangePicker: {
    dateRangePicker: 'simple-date-range-picker-date-range-picker',
    container: 'simple-date-range-picker-container',
    inputWrapper: 'simple-date-range-picker-input-wrapper',
    dateInputStart: 'simple-date-range-picker-date-input-start',
    separator: 'simple-date-range-picker-separator',
    dateInputEnd: 'simple-date-range-picker-date-input-end',
    description: 'simple-date-range-picker-description',
    errorMessage: 'simple-date-range-picker-error-message',
    pickerContent: 'simple-date-range-picker-picker-content',
    rangeCalendar: 'simple-date-range-picker-range-calendar'
  },
  datePickerContent: {
    popover: 'date-picker-content-popover',
    dialog: 'date-picker-content-dialog'
  },
  jollyDatePicker: {
    datePicker: 'jolly-date-picker',
    label: 'jolly-date-picker-label',
    fieldGroup: 'jolly-date-picker-field-group',
    dateInput: 'jolly-date-picker-date-input',
    calendarButton: 'jolly-date-picker-calendar-button',
    description: 'jolly-date-picker-description',
    errorMessage: 'jolly-date-picker-error-message',
    pickerContent: 'jolly-date-picker-picker-content',
    calendar: 'jolly-date-picker-calendar'
  },
  jollyDateRangePicker: {
    dateRangePicker: 'jolly-date-range-picker',
    label: 'jolly-date-range-picker-label',
    fieldGroup: 'jolly-date-range-picker-field-group',
    dateInputStart: 'jolly-date-range-picker-date-input-start',
    separator: 'jolly-date-range-picker-separator',
    dateInputEnd: 'jolly-date-range-picker-date-input-end',
    calendarButton: 'jolly-date-range-picker-calendar-button',
    description: 'jolly-date-range-picker-description',
    errorMessage: 'jolly-date-range-picker-error-message',
    pickerContent: 'jolly-date-range-picker-picker-content',
    rangeCalendar: 'jolly-date-range-picker-range-calendar'
  }
} as const
