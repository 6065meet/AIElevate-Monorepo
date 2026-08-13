/**
 * ErrorCard Component Selectors
 * Webapp-specific component for displaying error states in card-based UI components.
 */

export const ErrorCardSelectors = {
  /** Root container element */
  container: 'error-card--container',
  /** Content wrapper */
  content: 'error-card--content',
  /** Copy button that triggers error details copy */
  copyButton: 'error-card--copy-button',
  /** Error icon */
  icon: 'error-card--icon',
  /** Error title text */
  title: 'error-card--title',
  /** Error message/description text */
  message: 'error-card--message'
} as const
