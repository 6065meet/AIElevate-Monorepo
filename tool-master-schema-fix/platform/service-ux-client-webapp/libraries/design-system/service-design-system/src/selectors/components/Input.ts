/**
 * Input/TextField Component Selectors
 */
export const InputSelectors = {
  wrapper: 'textfield--wrapper',
  container: 'textfield--container',
  input: 'textfield--input',
  label: 'textfield--label',
  description: 'textfield--description',
  errorMessage: 'textfield--error-message',
  clearButton: 'textfield--clear-button',
  iconBefore: 'textfield--icon-before',
  iconAfter: 'textfield--icon-after',
  types: {
    text: 'textfield--type-text',
    email: 'textfield--type-email',
    password: 'textfield--type-password',
    number: 'textfield--type-number',
    tel: 'textfield--type-tel',
    url: 'textfield--type-url',
    search: 'textfield--type-search'
  }
} as const
