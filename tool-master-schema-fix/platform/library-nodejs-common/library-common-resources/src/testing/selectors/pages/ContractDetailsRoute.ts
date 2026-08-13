/**
 * Contract Details Route Selectors
 * Selectors for the contract details page with tabs
 */
export const ContractDetailsRouteSelectors = {
  /** Root container for Contract Details route testid-key */
  containerKey: 'contract-details-route',

  /** General Information Card */
  generalInformation: {
    /** Card container testid-key */
    cardKey: 'contract-details-route--general-info-card',

    /** Card title testid-key */
    titleKey: 'contract-details-route--general-info-title',

    /** Contract name field testid-key */
    contractNameKey: 'contract-details-route--contract-name',

    /** Payer field testid-key */
    payerKey: 'contract-details-route--payer',

    /** Status field testid-key */
    statusKey: 'contract-details-route--status',

    /** Organization(s) field testid-key */
    organizationsKey: 'contract-details-route--organizations',

    /** Effective date field testid-key */
    effectiveDateKey: 'contract-details-route--effective-date',

    /** End date field testid-key */
    endDateKey: 'contract-details-route--end-date',

    /** Total standard charges field testid-key */
    totalStandardChargesKey: 'contract-details-route--total-standard-charges',

    /** Created by field testid-key */
    createdByKey: 'contract-details-route--created-by',

    /** Created at field testid-key */
    createdAtKey: 'contract-details-route--created-at',

    /** Last modified by field testid-key */
    lastModifiedByKey: 'contract-details-route--last-modified-by',

    /** Last modified at field testid-key */
    lastModifiedAtKey: 'contract-details-route--last-modified-at'
  },

  /** Processing Card (shown during processing) */
  processing: {
    /** Card container testid-key */
    cardKey: 'contract-details-route--processing-card'
  },

  /** Activate Contract Button */
  activateButton: {
    /** Activate button testid-key */
    buttonKey: 'contract-details-route--activate-button',

    /** Confirmation modal testid-key */
    confirmationModalKey: 'contract-details-route--activate-confirmation-modal',

    /** Confirm button in modal testid-key */
    confirmButtonKey: 'contract-details-route--activate-confirm-button',

    /** Cancel button in modal testid-key */
    cancelButtonKey: 'contract-details-route--activate-cancel-button'
  },

  /** Edit Contract Button */
  editContractButton: {
    /** Edit button testid-key */
    buttonKey: 'contract-details-route--edit-button'
  },

  /** Tabs Section */
  tabs: {
    /** Tab list container testid-key */
    tabListKey: 'contract-details-route--tab-list',

    /** Standard Charges tab testid-key */
    standardChargesTabKey: 'contract-details-route--standard-charges-tab',

    /** Modifiers tab testid-key */
    modifiersTabKey: 'contract-details-route--modifiers-tab',

    /** Contract Provisions tab testid-key */
    contractProvisionsTabKey: 'contract-details-route--contract-provisions-tab'
  },

  /** No Access Alert */
  noAccess: {
    /** No access alert container testid-key */
    containerKey: 'contract-details-route--no-access',

    /** Alert header testid-key */
    headerKey: 'contract-details-route--no-access-header',

    /** Alert message testid-key */
    messageKey: 'contract-details-route--no-access-message'
  }
} as const
