/**
 * Contract Standard Charges Route Selectors
 * Selectors for the contract standard charges management page and edit drawer
 */
export const ContractStandardChargesRouteSelectors = {
  /** Root container for the Contract Standard Charges route testid-key */
  containerKey: 'contract-standard-charges-route',

  /** Standard Charge Drawer */
  drawer: {
    /** Drawer container testid-key */
    containerKey: 'contract-standard-charges-route--drawer',

    /** Drawer header testid-key */
    headerKey: 'contract-standard-charges-route--drawer-header',

    /** View mode header testid-key */
    viewModeHeaderKey: 'contract-standard-charges-route--drawer-view-header',

    /** Edit mode header testid-key */
    editModeHeaderKey: 'contract-standard-charges-route--drawer-edit-header',

    /** Create mode header testid-key */
    createModeHeaderKey:
      'contract-standard-charges-route--drawer-create-header',

    /** Duplicate mode header testid-key */
    duplicateModeHeaderKey:
      'contract-standard-charges-route--drawer-duplicate-header',

    /** Drawer close button testid-key */
    closeButtonKey: 'contract-standard-charges-route--drawer-close-button',

    /** Drawer loading state testid-key */
    loadingStateKey: 'contract-standard-charges-route--drawer-loading-state',

    /** Drawer error state testid-key */
    errorStateKey: 'contract-standard-charges-route--drawer-error-state',

    /** Drawer empty state testid-key */
    emptyStateKey: 'contract-standard-charges-route--drawer-empty-state',

    /** Drawer actions menu */
    actionsMenu: {
      /** Actions menu datatest-id (category/group) */
      datatestId: 'standard-charge-drawer-action',

      /** Go to Contract action testid-key */
      goToContractKey: 'go-to-contract',

      /** Share action testid-key */
      shareKey: 'share',

      /** Edit action testid-key */
      editKey: 'edit',

      /** Duplicate action testid-key */
      duplicateKey: 'duplicate',

      /** Delete action testid-key */
      deleteKey: 'delete'
    }
  },

  /** Summary Tab Section */
  summaryTab: {
    /** Summary tab container testid-key */
    containerKey: 'contract-standard-charges-route--summary-tab',

    /** Details section */
    details: {
      /** Details section container testid-key */
      sectionKey: 'contract-standard-charges-route--summary-details-section',

      /** Code Type field testid-key */
      codeTypeFieldKey:
        'contract-standard-charges-route--summary-code-type-field',

      /** Code field testid-key */
      codeFieldKey: 'contract-standard-charges-route--summary-code-field',

      /** Payer field testid-key */
      payerFieldKey: 'contract-standard-charges-route--summary-payer-field',

      /** Description field testid-key */
      descriptionFieldKey:
        'contract-standard-charges-route--summary-description-field',

      /** Contracted Rate field testid-key */
      contractedRateFieldKey:
        'contract-standard-charges-route--summary-contracted-rate-field',

      /** Plan field testid-key */
      planFieldKey: 'contract-standard-charges-route--summary-plan-field',

      /** Standard Charge Algorithm field testid-key (displays as "Negotiated Algorithm" in UI) */
      standardChargeAlgorithmFieldKey:
        'contract-standard-charges-route--summary-standard-charge-algorithm-field',

      /** Setting field testid-key */
      settingFieldKey: 'contract-standard-charges-route--summary-setting-field',

      /** Modifiers field testid-key */
      modifiersFieldKey:
        'contract-standard-charges-route--summary-modifiers-field'
    },

    /** Charges & Amounts section */
    chargesAndAmounts: {
      /** Charges section container testid-key */
      sectionKey: 'contract-standard-charges-route--summary-charges-section',

      /** Minimum Charge field testid-key */
      minimumChargeFieldKey:
        'contract-standard-charges-route--summary-minimum-charge-field',

      /** Maximum Charge field testid-key */
      maximumChargeFieldKey:
        'contract-standard-charges-route--summary-maximum-charge-field',

      /** Estimated Amount field testid-key */
      estimatedAmountFieldKey:
        'contract-standard-charges-route--summary-estimated-amount-field',

      /** Discounted Cash field testid-key */
      discountedCashFieldKey:
        'contract-standard-charges-route--summary-discounted-cash-field',

      /** Gross Charge field testid-key */
      grossChargeFieldKey:
        'contract-standard-charges-route--summary-gross-charge-field',

      /** Methodology field testid-key */
      methodologyFieldKey:
        'contract-standard-charges-route--summary-methodology-field',

      /** Standard Charge Percentage field testid-key */
      standardChargePercentageFieldKey:
        'contract-standard-charges-route--summary-standard-charge-percentage-field'
    },

    /** Drug Details section */
    drugDetails: {
      /** Drug Details section container testid-key */
      sectionKey:
        'contract-standard-charges-route--summary-drug-details-section',

      /** Drug Unit of Measurement field testid-key */
      drugUnitOfMeasurementFieldKey:
        'contract-standard-charges-route--summary-drug-unit-of-measurement-field',

      /** Drug Type of Measurement field testid-key */
      drugTypeOfMeasurementFieldKey:
        'contract-standard-charges-route--summary-drug-type-of-measurement-field'
    },

    /** Notes section */
    notes: {
      /** Notes section container testid-key */
      sectionKey: 'contract-standard-charges-route--summary-notes-section',

      /** Additional Generic Notes field testid-key */
      additionalGenericNotesFieldKey:
        'contract-standard-charges-route--summary-additional-generic-notes-field',

      /** Additional Payer Notes field testid-key */
      additionalPayerNotesFieldKey:
        'contract-standard-charges-route--summary-additional-payer-notes-field'
    }
  },

  /** Top Claims Tab Section */
  topClaimsTab: {
    /** Top Claims tab container testid-key */
    containerKey: 'contract-standard-charges-route--top-claims-tab',

    /** Go to Top Claims button testid-key */
    goToTopClaimsButton:
      'contract-standard-charges-route--top-claims-tab-go-to-top-claims-button'
  },

  /** Edit Tab Section */
  editTab: {
    /** Edit tab container testid-key */
    containerKey: 'contract-standard-charges-route--edit-tab',

    /** Details section */
    details: {
      /** Details section container testid-key */
      sectionKey: 'contract-standard-charges-route--details-section',

      /** Code Type field testid-key */
      codeTypeFieldKey: 'contract-standard-charges-route--code-type-field',

      /** Code field testid-key */
      codeFieldKey: 'contract-standard-charges-route--code-field',

      /** Payer field testid-key */
      payerFieldKey: 'contract-standard-charges-route--payer-field',

      /** Description field testid-key */
      descriptionFieldKey: 'contract-standard-charges-route--description-field',

      /** Contracted Rate field testid-key */
      contractedRateFieldKey:
        'contract-standard-charges-route--contracted-rate-field',

      /** Plan field testid-key */
      planFieldKey: 'contract-standard-charges-route--plan-field',

      /** Standard Charge Algorithm field testid-key (displays as "Negotiated Algorithm" in UI) */
      standardChargeAlgorithmFieldKey:
        'contract-standard-charges-route--standard-charge-algorithm-field',

      /** Setting field testid-key */
      settingFieldKey: 'contract-standard-charges-route--setting-field',

      /** Modifiers field testid-key */
      modifiersFieldKey: 'contract-standard-charges-route--modifiers-field'
    },

    /** Charges & Amounts section */
    chargesAndAmounts: {
      /** Charges section container testid-key */
      sectionKey: 'contract-standard-charges-route--charges-section',

      /** Minimum Charge field testid-key */
      minimumChargeFieldKey:
        'contract-standard-charges-route--minimum-charge-field',

      /** Maximum Charge field testid-key */
      maximumChargeFieldKey:
        'contract-standard-charges-route--maximum-charge-field',

      /** Estimated Amount field testid-key */
      estimatedAmountFieldKey:
        'contract-standard-charges-route--estimated-amount-field',

      /** Discounted Cash field testid-key */
      discountedCashFieldKey:
        'contract-standard-charges-route--discounted-cash-field',

      /** Gross Charge field testid-key */
      grossChargeFieldKey:
        'contract-standard-charges-route--gross-charge-field',

      /** Methodology field testid-key */
      methodologyFieldKey: 'contract-standard-charges-route--methodology-field',

      /** Standard Charge Percentage field testid-key */
      standardChargePercentageFieldKey:
        'contract-standard-charges-route--standard-charge-percentage-field'
    },

    /** Drug Details section */
    drugDetails: {
      /** Drug Details section container testid-key */
      sectionKey: 'contract-standard-charges-route--drug-details-section',

      /** Drug Unit of Measurement field testid-key */
      drugUnitOfMeasurementFieldKey:
        'contract-standard-charges-route--drug-unit-of-measurement-field',

      /** Drug Type of Measurement field testid-key */
      drugTypeOfMeasurementFieldKey:
        'contract-standard-charges-route--drug-type-of-measurement-field'
    },

    /** Notes section */
    notes: {
      /** Notes section container testid-key */
      sectionKey: 'contract-standard-charges-route--notes-section',

      /** Additional Generic Notes field testid-key */
      additionalGenericNotesFieldKey:
        'contract-standard-charges-route--additional-generic-notes-field',

      /** Additional Payer Notes field testid-key */
      additionalPayerNotesFieldKey:
        'contract-standard-charges-route--additional-payer-notes-field'
    },

    /** Action buttons */
    actions: {
      /** Cancel button testid-key */
      cancelButtonKey: 'contract-standard-charges-route--cancel-button',

      /** Save button testid-key */
      saveButtonKey: 'contract-standard-charges-route--save-button',

      /** Create button testid-key */
      createButtonKey: 'contract-standard-charges-route--create-button'
    }
  }
} as const
