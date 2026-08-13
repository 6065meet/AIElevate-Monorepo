/**
 * All Standard Charges Route Selectors
 * Selectors for the all standard charges list page (DataGrid view with drawer)
 */
export const AllStandardChargesRouteSelectors = {
  /** Root container for All Standard Charges route testid-key */
  containerKey: 'all-standard-charges-route',

  /** Column definitions for AG Grid */
  columns: {
    methodologyIcon: 'methodologyIcon',
    payerId: 'payerId',
    codeType: 'codeType',
    code: 'code',
    contractedRate: 'contractedRate',
    estimatedAmount: 'estimatedAmount',
    plan: 'plan',
    description: 'description',
    methodology: 'methodology',
    grossCharge: 'grossCharge',
    discountedCash: 'discountedCash',
    minimumCharge: 'minimumCharge',
    maximumCharge: 'maximumCharge',
    contractId: 'contractId',
    setting: 'setting',
    standardChargePercentage: 'standardChargePercentage',
    standardChargeAlgorithm: 'standardChargeAlgorithm',
    drugUnitOfMeasurement: 'drugUnitOfMeasurement',
    drugTypeOfMeasurement: 'drugTypeOfMeasurement',
    additionalGenericNotes: 'additionalGenericNotes',
    additionalPayerNotes: 'additionalPayerNotes',
    modifiers: 'modifiers',
    actions: 'actions'
  } as const,

  /** Contract Name Cell Renderer */
  contractNameCell: {
    /** Cell container data-testid */
    containerKey: 'contract-name-cell',
    /** Loading state data-testid */
    loadingKey: 'contract-name-cell-loading',
    /** No contract data-testid */
    noContractKey: 'contract-name-cell-no-contract'
  },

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

export type AllStandardChargesRouteColumnField =
  (typeof AllStandardChargesRouteSelectors.columns)[keyof typeof AllStandardChargesRouteSelectors.columns]
