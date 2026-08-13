/**
 * ErrorPageTemplate Component Selectors
 *
 * The container value matches the legacy webapp default (`error-page`) so
 * existing e2e tests keep working after the component moved into the design
 * system.
 */
export const ErrorPageTemplateSelectors = {
  /** Root container element (legacy default testId) */
  container: 'error-page'
} as const
