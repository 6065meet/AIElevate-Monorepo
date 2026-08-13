/**
 * NoDataCard Component Selectors
 *
 * Values intentionally match the legacy webapp NoDataCard selectors
 * (library-common-resources testing/selectors/webapp/NoDataCard.ts) so existing
 * e2e tests keep working after the component moved into the design system.
 */
export const NoDataCardSelectors = {
  /** No data card container */
  container: 'no-data-card',
  /** No data card header */
  header: 'no-data-card-header',
  /** No data card icon */
  icon: 'no-data-card-icon',
  /** No data card title */
  title: 'no-data-card-title',
  /** No data card message */
  message: 'no-data-card-message',
  /** No data card content area */
  content: 'no-data-card-content'
} as const
