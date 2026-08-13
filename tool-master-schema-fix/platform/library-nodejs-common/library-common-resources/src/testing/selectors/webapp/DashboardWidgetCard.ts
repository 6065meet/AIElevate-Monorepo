/**
 * Dashboard Widget Card Component Selectors
 * Webapp-specific component for dashboard widget cards.
 */

export const DashboardWidgetCardSelectors = {
  /** Widget card container */
  container: 'dashboard-widget-card',
  /** Widget card title */
  title: 'dashboard-widget-card--title',
  /** Widget card info tooltip button */
  infoButton: 'dashboard-widget-card--info-button',
  /** Widget info tooltip overlay */
  infoTooltip: 'dashboard-widget-card--info-tooltip',
  /** Widget card default action button (arrow right) */
  defaultActionButton: 'dashboard-widget-card--default-action-button',
  /** Widget card subtitle */
  subtitle: 'dashboard-widget-card--subtitle',
  /** Widget card content area */
  content: 'dashboard-widget-card--content',
  /** Widget card footer */
  footer: 'dashboard-widget-card--footer'
} as const
