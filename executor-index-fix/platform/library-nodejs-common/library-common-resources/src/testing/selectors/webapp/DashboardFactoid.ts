/**
 * DashboardFactoid Component Selectors
 * Webapp-specific component for displaying factoid information on dashboards.
 */

export const DashboardFactoidSelectors = {
  /** Root container element */
  container: 'dashboard-factoid--container',
  /** Label text for the factoid */
  label: 'dashboard-factoid-label',
  /** Skeleton loader for the fact value */
  factSkeleton: 'dashboard-factoid-fact-skeleton',
  /** Main fact/metric value */
  fact: 'dashboard-factoid-fact',
  /** Tooltip for the fact value */
  factTooltip: 'dashboard-factoid-fact-tooltip',
  /** Suffix text for the fact value */
  factSuffix: 'dashboard-factoid-fact-suffix',
  /** Details/description text */
  details: 'dashboard-factoid-details'
} as const
