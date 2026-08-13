/**
 * DateField Component Selectors
 */
export const DateFieldSelectors = {
  dateField: {
    field: 'date-field'
  },
  timeField: {
    field: 'time-field'
  },
  dateSegment: {
    segment: 'date-segment'
  },
  dateInput: {
    input: 'date-input'
  },
  jollyDateField: {
    field: 'jolly-date-field',
    label: 'jolly-date-field-label',
    dateInput: 'jolly-date-field-date-input',
    description: 'jolly-date-field-description',
    errorMessage: 'jolly-date-field-error-message'
  },
  jollyTimeField: {
    field: 'jolly-time-field',
    label: 'jolly-time-field-label',
    dateInput: 'jolly-time-field-date-input',
    description: 'jolly-time-field-description',
    errorMessage: 'jolly-time-field-error-message'
  }
} as const
