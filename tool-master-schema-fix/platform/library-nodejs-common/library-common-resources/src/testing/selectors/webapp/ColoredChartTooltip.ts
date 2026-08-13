/**
 * Colored Chart Tooltip Component Selectors
 * Webapp-specific component for chart tooltips with colored indicators.
 */

export const ColoredChartTooltipSelectors = {
  /** Tooltip container */
  container: 'colored-chart-tooltip--container',
  /** Color indicator bar */
  colorBar: 'colored-chart-tooltip--color-bar',
  /** Content container */
  content: 'colored-chart-tooltip--content',
  /** Label text */
  label: 'colored-chart-tooltip--label',
  /** Amount row */
  amountRow: 'colored-chart-tooltip--amount-row',
  /** Amount label */
  amountLabel: 'colored-chart-tooltip--amount-label',
  /** Amount value */
  amountValue: 'colored-chart-tooltip--amount-value',
  /** Count row */
  countRow: 'colored-chart-tooltip--count-row',
  /** Count label */
  countLabel: 'colored-chart-tooltip--count-label',
  /** Count value */
  countValue: 'colored-chart-tooltip--count-value',
  /** Explanatory note for unknown (no CARC code) entries */
  unknownNote: 'colored-chart-tooltip--unknown-note'
} as const
