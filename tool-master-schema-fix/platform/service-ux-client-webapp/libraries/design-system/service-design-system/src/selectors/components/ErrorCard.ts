/**
 * ErrorCard Component Selectors
 *
 * Values intentionally match the legacy webapp ErrorCard selectors
 * (library-common-resources testing/selectors/webapp/ErrorCard.ts) so existing
 * e2e tests keep working after the component moved into the design system.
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
