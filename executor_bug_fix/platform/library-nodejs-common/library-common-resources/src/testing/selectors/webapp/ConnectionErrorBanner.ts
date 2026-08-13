/**
 * Connection Error Banner Component Selectors
 * Webapp-specific component for displaying connection errors.
 */

export const ConnectionErrorBannerSelectors = {
  /** Root banner container */
  container: 'connection-error-banner',
  /** Error notice content area */
  errorNotice: 'connection-error-banner-notice',
  /** Icon within the banner */
  icon: 'connection-error-banner-icon',
  /** Title text */
  title: 'connection-error-banner-title',
  /** Description text */
  description: 'connection-error-banner-description',
  /** Go to Connections button */
  goToConnectionsButton: 'connection-error-banner-go-to-connections-button'
} as const
