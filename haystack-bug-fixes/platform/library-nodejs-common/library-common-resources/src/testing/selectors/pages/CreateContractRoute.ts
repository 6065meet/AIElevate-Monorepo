/**
 * Create Contract Route Selectors
 * Selectors for the create contract wizard with two steps
 */
export const CreateContractRouteSelectors = {
  /** Root container for Create Contract route testid-key */
  containerKey: 'create-contract-route',

  /** Page Header */
  header: {
    /** Title testid-key */
    titleKey: 'create-contract-route--title',

    /** Description/Instructions testid-key */
    descriptionKey: 'create-contract-route--description'
  },

  /** Action Buttons */
  actions: {
    /** Cancel button testid-key */
    cancelButtonKey: 'create-contract-route--cancel-button',

    /** Upload button testid-key */
    uploadButtonKey: 'create-contract-route--upload-button'
  },

  /** Contract Details Step (Step 1) */
  contractDetailsStep: {
    /** Step container testid-key */
    containerKey: 'create-contract-route--contract-details-step',

    /** Step title testid-key */
    titleKey: 'create-contract-route--contract-details-title',

    /** Step description testid-key */
    descriptionKey: 'create-contract-route--contract-details-description',

    /** Contract name field testid-key */
    contractNameFieldKey: 'create-contract-route--contract-name-field',

    /** Payer select field testid-key */
    payerFieldKey: 'create-contract-route--payer-field',

    /** Organization picker field testid-key */
    organizationFieldKey: 'create-contract-route--organization-field',

    /** Effective date picker testid-key */
    effectiveDateFieldKey: 'create-contract-route--effective-date-field',

    /** End date picker testid-key */
    endDateFieldKey: 'create-contract-route--end-date-field'
  },

  /** Upload Standard Charges Step (Step 2) */
  uploadStandardChargesStep: {
    /** Step container testid-key */
    containerKey: 'create-contract-route--upload-standard-charges-step',

    /** Step title testid-key */
    titleKey: 'create-contract-route--upload-standard-charges-title',

    /** Step description testid-key */
    descriptionKey:
      'create-contract-route--upload-standard-charges-description',

    /** Instructions paragraph testid-key */
    instructionsKey:
      'create-contract-route--upload-standard-charges-instructions',

    /** Download template button testid-key */
    downloadTemplateButtonKey:
      'create-contract-route--download-template-button',

    /** File uploader component testid-key */
    fileUploaderKey: 'create-contract-route--file-uploader',

    /** Instructions note paragraph testid-key */
    instructionsNoteKey:
      'create-contract-route--upload-standard-charges-instructions-note'
  },

  /** Uploading Modal */
  uploadingModal: {
    /** Modal container testid-key */
    containerKey: 'create-contract-route--uploading-modal',

    /** Modal title testid-key */
    titleKey: 'create-contract-route--uploading-modal-title',

    /** Progress indicator testid-key */
    progressKey: 'create-contract-route--uploading-modal-progress',

    /** Error message testid-key */
    errorMessageKey: 'create-contract-route--uploading-modal-error',

    /** Close button testid-key */
    closeButtonKey: 'create-contract-route--uploading-modal-close-button',

    /** Retry button testid-key */
    retryButtonKey: 'create-contract-route--uploading-modal-retry-button',

    /** Go to contract button testid-key */
    goToContractButtonKey:
      'create-contract-route--uploading-modal-go-to-contract-button',

    /** Cancel button testid-key */
    cancelButtonKey: 'create-contract-route--uploading-modal-cancel-button'
  },

  /** Unsaved Changes Prompt */
  unsavedChanges: {
    /** Prompt container testid-key */
    containerKey: 'create-contract-route--unsaved-changes',

    /** Prompt title testid-key */
    titleKey: 'create-contract-route--unsaved-changes-title',

    /** Prompt message testid-key */
    messageKey: 'create-contract-route--unsaved-changes-message',

    /** Leave button testid-key */
    leaveButtonKey: 'create-contract-route--unsaved-changes-leave-button',

    /** Stay button testid-key */
    stayButtonKey: 'create-contract-route--unsaved-changes-stay-button'
  },

  /** No Data Available Alert */
  noDataAvailable: {
    /** Alert container testid-key */
    containerKey: 'create-contract-route--no-data-available',

    /** Alert message testid-key */
    messageKey: 'create-contract-route--no-data-available-message'
  }
} as const
