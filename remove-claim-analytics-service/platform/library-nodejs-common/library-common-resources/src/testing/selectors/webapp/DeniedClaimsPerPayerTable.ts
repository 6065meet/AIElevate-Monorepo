/**
 * Denied Claims Per Payer Table Component Selectors
 * Webapp-specific component for displaying denied claims per payer data in table format.
 */

export const DeniedClaimsPerPayerTableSelectors = {
  /** Table container */
  container: 'denied-claims-per-payer-table--container',
  /** Table element */
  table: 'denied-claims-per-payer-table--table',
  /** Table header */
  header: 'denied-claims-per-payer-table--header',
  /** Table body */
  body: 'denied-claims-per-payer-table--body',
  /** Payer header cell */
  payerHeader: 'denied-claims-per-payer-table--payer-header',
  /** Totals header cell */
  totalsHeader: 'denied-claims-per-payer-table--totals-header',
  /** Amount row */
  amountRow: 'denied-claims-per-payer-table--amount-row',
  /** Count row */
  countRow: 'denied-claims-per-payer-table--count-row',
  /** Grand totals row */
  grandTotalsRow: 'denied-claims-per-payer-table--grand-totals-row',
  /** Bucket label cell in amount row */
  bucketLabelCell: 'denied-claims-per-payer-table--bucket-label-cell',
  /** Payer amount cell */
  payerAmountCell: 'denied-claims-per-payer-table--payer-amount-cell',
  /** Row total amount cell */
  rowTotalAmountCell: 'denied-claims-per-payer-table--row-total-amount-cell',
  /** Count label cell */
  countLabelCell: 'denied-claims-per-payer-table--count-label-cell',
  /** Payer count cell */
  payerCountCell: 'denied-claims-per-payer-table--payer-count-cell',
  /** Row total count cell */
  rowTotalCountCell: 'denied-claims-per-payer-table--row-total-count-cell',
  /** Grand total label cell */
  grandTotalLabelCell: 'denied-claims-per-payer-table--grand-total-label-cell',
  /** Grand total payer amount cell */
  grandTotalPayerAmountCell:
    'denied-claims-per-payer-table--grand-total-payer-amount-cell',
  /** Grand total amount cell */
  grandTotalAmountCell:
    'denied-claims-per-payer-table--grand-total-amount-cell',
  /** Grand total count label cell */
  grandTotalCountLabelCell:
    'denied-claims-per-payer-table--grand-total-count-label-cell',
  /** Grand total payer count cell */
  grandTotalPayerCountCell:
    'denied-claims-per-payer-table--grand-total-payer-count-cell',
  /** Grand total count cell */
  grandTotalCountCell: 'denied-claims-per-payer-table--grand-total-count-cell'
} as const
