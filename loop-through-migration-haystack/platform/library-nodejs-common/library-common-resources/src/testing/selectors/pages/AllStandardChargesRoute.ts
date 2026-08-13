/**
 * All Standard Charges Route Selectors
 * Selectors for the all standard charges list page (DataGrid view with drawer)
 */
export const AllStandardChargesRouteSelectors = {
  /** Root container for All Standard Charges route testid-key */
  containerKey: 'all-standard-charges-route',

  /** Row Actions Menu */
  rowActions: {
    /** Actions menu datatest-id (category/group) */
    datatestId: 'all-standard-charges-row-action',

    /** View action testid-key */
    viewKey: 'view',

    /** Go to contract action testid-key */
    goToContractKey: 'go-to-contract',

    /** Edit action testid-key */
    editKey: 'edit',

    /** Duplicate action testid-key */
    duplicateKey: 'duplicate',

    /** Delete action testid-key */
    deleteKey: 'delete'
  }

  // DataGrid selectors are inherited from DataGrid component selectors
  // Drawer selectors are inherited from ContractStandardChargesRouteSelectors
} as const
