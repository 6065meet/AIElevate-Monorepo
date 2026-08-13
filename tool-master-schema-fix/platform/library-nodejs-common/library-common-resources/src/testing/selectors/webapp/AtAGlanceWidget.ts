/**
 * AtAGlanceWidget Selectors
 */

export const AtAGlanceWidgetSelectors = {
  /** Root container */
  container: 'at-a-glance',

  /** Section title (testIdKey) */
  titleKey: 'at-a-glance--title',

  /** Revenue recovered heading (testIdKey) */
  revenueRecoveredKey: 'at-a-glance--revenue-recovered',

  /** Trend badge container (data-testid — shared across all trend badge instances) */
  trendBadge: 'at-a-glance--trend-badge',

  /** Revenue trend badge key (data-testid-key — disambiguates within trendBadge group) */
  revenueTrendKey: 'at-a-glance--revenue-trend',

  /** Area chart */
  chart: 'at-a-glance--chart',

  /** Claims resolved stat (testIdKey) */
  claimsResolvedKey: 'at-a-glance--claims-resolved',

  /** Claims resolved trend badge key (data-testid-key — disambiguates within trendBadge group) */
  claimsResolvedTrendKey: 'at-a-glance--claims-resolved-trend',

  /** Average denials per day stat (testIdKey) */
  averageDenialsKey: 'at-a-glance--average-denials',

  /** Average denials trend badge key (data-testid-key — disambiguates within trendBadge group) */
  averageDenialsTrendKey: 'at-a-glance--average-denials-trend',

  /** "Go to dashboard" link (data-testid) */
  goToDashboardLink: 'at-a-glance--go-to-dashboard',

  /** Empty state container shown when no at-a-glance data is available (data-testid) */
  emptyState: 'at-a-glance--empty-state',

  /** Empty state heading (testIdKey) */
  emptyStateTitleKey: 'at-a-glance--empty-state-title',

  /** Empty state message (data-testid) */
  emptyStateMessage: 'at-a-glance--empty-state-message',

  /** Empty state support label row (data-testid) */
  emptyStateSupportLabel: 'at-a-glance--empty-state-support-label',

  /** Empty state support email link (data-testid) */
  emptyStateSupportEmail: 'at-a-glance--empty-state-support-email'
} as const
