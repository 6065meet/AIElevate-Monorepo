/**
 * Payers Route Selectors
 * Selectors for the payers list page (DataGrid view)
 */
export const PayersRouteSelectors = {
  /** Root container for Payers route testid-key */
  containerKey: 'payers-route'

  // DataGrid selectors are inherited from DataGrid component selectors
  // Row-level testids would use payer ID as datatest-key
} as const
