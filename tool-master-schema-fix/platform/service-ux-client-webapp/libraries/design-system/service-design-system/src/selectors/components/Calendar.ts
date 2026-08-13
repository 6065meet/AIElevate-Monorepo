/**
 * Calendar Component Selectors
 */
export const CalendarSelectors = {
  calendar: {
    calendar: 'calendar',
    heading: 'calendar-heading',
    previousButton: 'calendar-previous-button',
    nextButton: 'calendar-next-button',
    headingText: 'calendar-heading-text',
    monthSelect: 'calendar-month-select',
    yearSelect: 'calendar-year-select',
    grid: 'calendar-grid',
    gridHeader: 'calendar-grid-header',
    headerCell: 'calendar-header-cell',
    gridBody: 'calendar-grid-body',
    cell: 'calendar-cell'
  },
  rangeCalendar: {
    calendar: 'range-calendar',
    heading: 'range-calendar-heading',
    previousButton: 'range-calendar-previous-button',
    nextButton: 'range-calendar-next-button',
    headingText: 'range-calendar-heading-text',
    grid: 'range-calendar-grid',
    gridHeader: 'range-calendar-grid-header',
    headerCell: 'range-calendar-header-cell',
    gridBody: 'range-calendar-grid-body',
    cell: 'range-calendar-cell'
  },
  jollyCalendar: {
    calendar: 'jolly-calendar',
    errorMessage: 'jolly-calendar-error-message'
  },
  jollyRangeCalendar: {
    calendar: 'jolly-range-calendar',
    errorMessage: 'jolly-range-calendar-error-message'
  }
} as const
