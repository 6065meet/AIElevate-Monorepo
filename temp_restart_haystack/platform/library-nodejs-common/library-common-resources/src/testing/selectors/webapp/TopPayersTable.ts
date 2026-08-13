/**
 * Top Payers Table Component Selectors
 * Webapp-specific component for displaying top payers data in table format.
 */

export const TopPayersTableSelectors = {
  /** Table container */
  container: 'top-payers-table--container',
  /** Table element */
  table: 'top-payers-table--table',
  /** Table header */
  header: 'top-payers-table--header',
  /** Table body */
  body: 'top-payers-table--body',
  /** Header row */
  headerRow: 'top-payers-table--header-row',
  /** Payer header cell */
  payerHeader: 'top-payers-table--payer-header',
  /** Denied amount header cell */
  deniedAmountHeader: 'top-payers-table--denied-amount-header',
  /** Denied claims header cell */
  deniedClaimsHeader: 'top-payers-table--denied-claims-header',
  /** Data row */
  dataRow: 'top-payers-table--data-row',
  /** Payer name cell */
  payerCell: 'top-payers-table--payer-cell',
  /** Payer color indicator */
  payerColorIndicator: 'top-payers-table--payer-color-indicator',
  /** Payer name text */
  payerName: 'top-payers-table--payer-name',
  /** Amount cell */
  amountCell: 'top-payers-table--amount-cell',
  /** Count cell */
  countCell: 'top-payers-table--count-cell',
  /** Totals row */
  totalsRow: 'top-payers-table--totals-row',
  /** Totals label cell */
  totalsLabelCell: 'top-payers-table--totals-label-cell',
  /** Total amount cell */
  totalAmountCell: 'top-payers-table--total-amount-cell',
  /** Total count cell */
  totalCountCell: 'top-payers-table--total-count-cell'
} as const
