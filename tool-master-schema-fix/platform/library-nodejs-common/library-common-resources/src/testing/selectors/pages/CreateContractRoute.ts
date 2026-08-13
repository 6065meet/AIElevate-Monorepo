/**
 * Create Contract Route Selectors
 * Selectors for the create contract wizard with two steps
 */
const CREATE_CONTRACT_ROUTE = 'create-contract-route'
const CONTRACT_DETAILS_STEP = `${CREATE_CONTRACT_ROUTE}--contract-details`
const UPLOAD_STANDARD_CHARGES_STEP = `${CREATE_CONTRACT_ROUTE}--upload-standard-charges`
const CREATE_CONTRACT_FILE_UPLOADER = `${CREATE_CONTRACT_ROUTE}--file-uploader`
const UPLOADING_MODAL = `${CREATE_CONTRACT_ROUTE}--uploading-modal`
const NO_DATA_AVAILABLE = `${CREATE_CONTRACT_ROUTE}--no-data-available`

export const CreateContractRouteSelectors = {
  /** Root container for Create Contract route testid-key */
  containerKey: CREATE_CONTRACT_ROUTE,

  /** Page Header */
  header: {
    /** Title testid-key */
    titleKey: `${CREATE_CONTRACT_ROUTE}--title`,

    /** Description/Instructions testid-key */
    descriptionKey: `${CREATE_CONTRACT_ROUTE}--description`
  },

  /** Action Buttons */
  actions: {
    /** Cancel button testid-key */
    cancelButtonKey: `${CREATE_CONTRACT_ROUTE}--cancel-button`,

    /** Upload button testid-key */
    uploadButtonKey: `${CREATE_CONTRACT_ROUTE}--upload-button`
  },

  /** Contract Details Step (Step 1) */
  contractDetailsStep: {
    /** Step container testid-key */
    containerKey: `${CONTRACT_DETAILS_STEP}-step`,

    /** Step title testid-key */
    titleKey: `${CONTRACT_DETAILS_STEP}-title`,

    /** Step description testid-key */
    descriptionKey: `${CONTRACT_DETAILS_STEP}-description`,

    /** Contract name field testid-key */
    contractNameFieldKey: `${CREATE_CONTRACT_ROUTE}--contract-name-field`,

    /** Payer select field testid-key */
    payerFieldKey: `${CREATE_CONTRACT_ROUTE}--payer-field`,

    /** Organization picker field testid-key */
    organizationFieldKey: `${CREATE_CONTRACT_ROUTE}--organization-field`,

    /** Effective date picker testid-key */
    effectiveDateFieldKey: `${CREATE_CONTRACT_ROUTE}--effective-date-field`,

    /** End date picker testid-key */
    endDateFieldKey: `${CREATE_CONTRACT_ROUTE}--end-date-field`
  },

  /** Upload Standard Charges Step (Step 2) */
  uploadStandardChargesStep: {
    /** Step container testid-key */
    containerKey: `${UPLOAD_STANDARD_CHARGES_STEP}-step`,

    /** Step title testid-key */
    titleKey: `${UPLOAD_STANDARD_CHARGES_STEP}-title`,

    /** Step description testid-key */
    descriptionKey: `${UPLOAD_STANDARD_CHARGES_STEP}-description`,

    /** Instructions paragraph testid-key */
    instructionsKey: `${UPLOAD_STANDARD_CHARGES_STEP}-instructions`,

    /** Download template button testid-key */
    downloadTemplateButtonKey: `${CREATE_CONTRACT_ROUTE}--download-template-button`,

    /** File uploader wrapper data-testid */
    fileUploader: 'file-uploader',

    /** File uploader component testid-key */
    fileUploaderKey: CREATE_CONTRACT_FILE_UPLOADER,

    /** Instructions note paragraph testid-key */
    instructionsNoteKey: `${UPLOAD_STANDARD_CHARGES_STEP}-instructions-note`
  },

  /** Uploading Modal */
  uploadingModal: {
    /** Modal container testid-key */
    containerKey: UPLOADING_MODAL,

    /** Modal title testid-key */
    titleKey: `${UPLOADING_MODAL}-title`,

    /** Modal description testid-key */
    descriptionKey: `${UPLOADING_MODAL}-description`,

    /** Progress wrapper data-testid */
    progress: 'file-upload-progress',

    /** Progress indicator testid-key */
    progressKey: `${UPLOADING_MODAL}-progress`,

    /** Error message wrapper data-testid */
    errorMessage: 'error-message',

    /** Error message testid-key */
    errorMessageKey: `${UPLOADING_MODAL}-error`,

    /** Close button testid-key */
    closeButtonKey: `${UPLOADING_MODAL}-close-button`,

    /** Retry button testid-key */
    retryButtonKey: `${UPLOADING_MODAL}-retry-button`,

    /** Go to contract button testid-key */
    goToContractButtonKey: `${UPLOADING_MODAL}-go-to-contract-button`,

    /** Cancel button testid-key */
    cancelButtonKey: `${UPLOADING_MODAL}-cancel-button`
  },

  /** No Data Available Alert */
  noDataAvailable: {
    /** Alert container testid-key */
    containerKey: NO_DATA_AVAILABLE,

    /** Alert message testid-key */
    messageKey: `${NO_DATA_AVAILABLE}-message`
  }
} as const
