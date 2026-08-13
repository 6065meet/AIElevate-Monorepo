/**
 * DataGrid Component Selectors
 * Webapp-specific component for AG Grid wrapper.
 */

export const DataGridSelectors = {
  /** Root container element for the data grid */
  container: 'data-grid--container',

  /** Filter-related selectors */
  filters: {
    /** Payer filter option renderer */
    payerOption: {
      /** Container key for payer filter option */
      containerKey: 'payer-filter-option'
    },
    /** Contract filter option renderer */
    contractOption: {
      /** Container key for contract filter option */
      containerKey: 'contract-filter-option'
    }
  }
} as const
