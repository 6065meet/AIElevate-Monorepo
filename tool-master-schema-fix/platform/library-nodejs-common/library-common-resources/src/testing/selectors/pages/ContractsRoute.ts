/**
 * Contracts Route Selectors
 * Selectors for the contracts list page (DataGrid view)
 */
export const ContractsRouteSelectors = {
  /** Root container for Contracts route testid-key */
  containerKey: 'contracts-route',

  /** Toolbar Section */
  toolbar: {
    /** Create contract button testid-key */
    createButtonKey: 'contracts-route--create-button'
  },

  /** Row Actions Menu */
  rowActions: {
    /** Actions menu datatest-id (category/group) */
    datatestId: 'contracts-row-action',

    /** View related claims action testid-key */
    viewRelatedClaimsKey: 'view-related-claims',

    /** Edit contract action testid-key */
    editKey: 'edit',

    /** Deactivate contract action testid-key */
    deactivateKey: 'deactivate',

    /** Delete contract action testid-key */
    deleteKey: 'delete'
  },

  /** Contract Status Badge */
  status: {
    /** Status badge datatest-id (category/group) */
    datatestId: 'contract-status',

    /** Status badge testid-key format (use contract ID or status value) */
    testIdKeyFormat: 'contract-status-key'
  }
} as const
