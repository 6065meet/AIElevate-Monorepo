/**
 * Denial Codes Table Component Selectors
 * Webapp-specific component for displaying denial codes data in table format.
 */

export const DenialCodesTableSelectors = {
  /** Table container */
  container: 'denial-codes-table--container',
  /** Table element */
  table: 'denial-codes-table--table',
  /** Table header */
  header: 'denial-codes-table--header',
  /** Table body */
  body: 'denial-codes-table--body',
  /** Header row */
  headerRow: 'denial-codes-table--header-row',
  /** Number header cell */
  numberHeader: 'denial-codes-table--number-header',
  /** Code header cell */
  codeHeader: 'denial-codes-table--code-header',
  /** Amount header cell */
  amountHeader: 'denial-codes-table--amount-header',
  /** Denied claims header cell */
  deniedClaimsHeader: 'denial-codes-table--denied-claims-header',
  /** Data row */
  dataRow: 'denial-codes-table--data-row',
  /** Row number cell */
  numberCell: 'denial-codes-table--number-cell',
  /** Denial code cell */
  codeCell: 'denial-codes-table--code-cell',
  /** Amount cell */
  amountCell: 'denial-codes-table--amount-cell',
  /** Count cell */
  countCell: 'denial-codes-table--count-cell',
  /** Totals row */
  totalsRow: 'denial-codes-table--totals-row',
  /** Totals label cell */
  totalsLabelCell: 'denial-codes-table--totals-label-cell',
  /** Total amount cell */
  totalAmountCell: 'denial-codes-table--total-amount-cell',
  /** Total count cell */
  totalCountCell: 'denial-codes-table--total-count-cell'
} as const
