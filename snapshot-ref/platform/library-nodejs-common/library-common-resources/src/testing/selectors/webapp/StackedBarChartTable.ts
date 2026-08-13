/**
 * Stacked Bar Chart Table Component Selectors
 * Webapp-specific component for displaying denial codes by payer in table format.
 */

export const StackedBarChartTableSelectors = {
  /** Table container */
  container: 'stacked-bar-chart-table--container',
  /** Table element */
  table: 'stacked-bar-chart-table--table',
  /** Table body */
  body: 'stacked-bar-chart-table--body',
  /** Payer header row with denial codes */
  payerCodesRow: 'stacked-bar-chart-table--payer-codes-row',
  /** Payer header cell with name and color */
  payerHeaderCell: 'stacked-bar-chart-table--payer-header-cell',
  /** Denial code cell */
  denialCodeCell: 'stacked-bar-chart-table--denial-code-cell',
  /** Payer amount row */
  payerAmountRow: 'stacked-bar-chart-table--payer-amount-row',
  /** Amount label cell */
  amountLabelCell: 'stacked-bar-chart-table--amount-label-cell',
  /** Denial code amount cell */
  denialCodeAmountCell: 'stacked-bar-chart-table--denial-code-amount-cell',
  /** Payer total amount cell */
  payerTotalAmountCell: 'stacked-bar-chart-table--payer-total-amount-cell',
  /** Payer claims row */
  payerClaimsRow: 'stacked-bar-chart-table--payer-claims-row',
  /** Claims label cell */
  claimsLabelCell: 'stacked-bar-chart-table--claims-label-cell',
  /** Denial code claims cell */
  denialCodeClaimsCell: 'stacked-bar-chart-table--denial-code-claims-cell',
  /** Payer total claims cell */
  payerTotalClaimsCell: 'stacked-bar-chart-table--payer-total-claims-cell',
  /** Grand totals row */
  grandTotalsRow: 'stacked-bar-chart-table--grand-totals-row',
  /** Grand total label cell */
  grandTotalLabelCell: 'stacked-bar-chart-table--grand-total-label-cell',
  /** Position total cell (column totals) */
  positionTotalCell: 'stacked-bar-chart-table--position-total-cell',
  /** Grand total cell */
  grandTotalCell: 'stacked-bar-chart-table--grand-total-cell'
} as const
