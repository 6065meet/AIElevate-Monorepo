/**
 * FormDisplay Component Selectors
 */
export const FormDisplaySelectors = {
  container: 'form--container',
  field: {
    root: 'display-form-field--root',
    label: 'display-form-field--label',
    value: 'display-form-field--value',
    skeleton: 'display-form-field--skeleton'
  },
  row: {
    root: 'form-row--root'
  },
  buttonRow: {
    root: 'form-button-row--root'
  }
} as const
