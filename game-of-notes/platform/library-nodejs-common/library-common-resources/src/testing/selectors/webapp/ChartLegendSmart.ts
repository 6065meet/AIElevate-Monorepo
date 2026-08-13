/**
 * Chart Legend Smart Component Selectors
 * Webapp-specific component for smart chart legends that hide when they don't fit.
 */

export const ChartLegendSmartSelectors = {
  /** Legend container */
  container: 'chart-legend-smart--container',
  /** Hidden container (when legend doesn't fit) */
  hiddenContainer: 'chart-legend-smart--hidden-container'
} as const
