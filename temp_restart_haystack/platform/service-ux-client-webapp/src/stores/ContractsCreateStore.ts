import type { CalendarDate } from '@internationalized/date'
import axios from 'axios'
import { action, computed, makeObservable, observable, when } from 'mobx'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ROUTES } from '@/src/config/routeConstants'
import { ContractDetailsEntity } from '@/src/entities/ContractDetailsEntity'
import {
  dateStringToCalendarDate,
  dateValueToISODateTime
} from '@/src/libs/helpers/dates'
import { SSEProgressTracker } from '@/src/libs/helpers/SSEProgressTracker'
import { UnsavedChangesTrackerStore } from '@/src/libs/helpers/UnsavedChangesTrackerStore'
import { downloadBlob } from '@/src/libs/utils'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { ValidationError } from '@/src/types/validation'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'

/**
 * State shape for tracking unsaved changes in contract creation
 */
export type ContractsCreateState = {
  contractName: string
  payer: string
  organizationIds: string[]
  effectiveDate: string | null
  endDate: string | null
  selectedFiles: File[]
}

/**
 * Contract form field names
 */
export type ContractFormField =
  | 'contractName'
  | 'payer'
  | 'organization'
  | 'effectiveDate'
  | 'endDate'
  | 'fileUpload'

/**
 * Validation error codes for contract form
 */
export enum ContractValidationErrorCode {
  REQUIRED = 'REQUIRED',
  INVALID_DATE_RANGE = 'INVALID_DATE_RANGE',
  NOT_FOUND = 'NOT_FOUND'
}

/**
 * Validation error for a contract form field
 */
export type ContractValidationError = ValidationError<
  ContractFormField,
  ContractValidationErrorCode
>

/**
 * Store for managing contract creation via AI agent
 */
export class ContractsCreateStore extends BaseStore {
  @observable private $contractName = ''
  @observable private $payer = ''
  @observable private $organizationIds: string[] = []
  @observable private $effectiveDate: CalendarDate | null = null
  @observable private $endDate: CalendarDate | null = null
  @observable private $contractNameError = ''
  @observable private $payerError = ''
  @observable private $organizationError = ''
  @observable private $effectiveDateError = ''
  @observable private $endDateError = ''
  @observable private $fileUploadError = ''
  @observable private $selectedFiles: File[] = []
  @observable private $isDownloadingCSVTemplate = false
  @observable private $isUploading = false
  @observable private $uploadProgress = 0
  @observable private $uploadedContractId: string | null = null
  @observable private $uploadError: Error | null = null
  @observable private $contractIdFromRoute: string | null = null
  @observable private $isLoadingExistingContract = false
  @observable private $loadedContractData: ContractDomain.Contract | null = null
  private sseTracker: SSEProgressTracker | null = null

  private _changesTracker =
    new UnsavedChangesTrackerStore<ContractsCreateState>()
  private _downloadPromise: Promise<boolean> | null = null
  private _loadExistingContractPromise: Promise<void> | null = null
  private _uploadContractPromise: Promise<string | null> | null = null

  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
    this._saveCurrentState()
  }

  /**
   * Computed Properties
   */

  @computed
  get contractName(): string {
    return this.$contractName
  }

  @computed
  get payer(): string {
    return this.$payer
  }

  @computed
  get organizationIds(): string[] {
    return this.$organizationIds
  }

  @computed
  get effectiveDate(): CalendarDate | null {
    return this.$effectiveDate
  }

  @computed
  get endDate(): CalendarDate | null {
    return this.$endDate
  }

  /**
   * Get effective date as ISO datetime string (YYYY-MM-DDTHH:mm:ss.sssZ) for API calls
   */
  @computed
  get effectiveDateISO(): string | null {
    return this.$effectiveDate
      ? dateValueToISODateTime(this.$effectiveDate)
      : null
  }

  /**
   * Get end date as ISO datetime string (YYYY-MM-DDTHH:mm:ss.sssZ) for API calls
   */
  @computed
  get endDateISO(): string | null {
    return this.$endDate ? dateValueToISODateTime(this.$endDate) : null
  }

  /**
   * Validation error messages and disabled state
   */
  @computed
  get isDataLoading(): boolean {
    return !this.rootStore.stores.organizationsStore
      .hasOrganizationLoadCompleted
  }

  @computed
  get hasOrganizationsAvailable(): boolean {
    return (
      this.rootStore.stores.organizationsStore.hasOrganizationLoadCompleted &&
      (this.rootStore.stores.organizationsStore.allOrganizations?.length ?? 0) >
        0
    )
  }

  @computed
  get hasRequiredDataAvailable(): boolean {
    return this.hasOrganizationsAvailable
  }

  @computed
  get hasListDataLoaded(): boolean {
    return this.rootStore.stores.organizationsStore.hasOrganizationLoadCompleted
  }

  @computed
  get isFormDisabled(): boolean {
    return (
      this.isUploading ||
      this.isDataLoading ||
      !this.hasRequiredDataAvailable ||
      this.isLoadingExistingContract
    )
  }

  @computed
  get contractNameError(): string {
    return this.$contractNameError
  }

  @computed
  get contractNameDisabled(): boolean {
    return this.isFormDisabled
  }

  @computed
  get payerError(): string {
    return this.$payerError
  }

  @computed
  get payerDisabled(): boolean {
    return this.isFormDisabled
  }

  @computed
  get organizationError(): string {
    return this.$organizationError
  }

  @computed
  get organizationDisabled(): boolean {
    return this.isFormDisabled || !this.hasOrganizationsAvailable
  }

  @computed
  get effectiveDateError(): string {
    return this.$effectiveDateError
  }

  @computed
  get effectiveDateDisabled(): boolean {
    return this.isFormDisabled
  }

  @computed
  get endDateError(): string {
    return this.$endDateError
  }

  @computed
  get endDateDisabled(): boolean {
    return this.isFormDisabled
  }

  /**
   * Get selected files for contract upload
   */
  @computed
  get selectedFiles(): File[] {
    return this.$selectedFiles
  }

  @computed
  get fileUploadError(): string {
    return this.$fileUploadError
  }

  @computed
  get fileUploadDisabled(): boolean {
    // isUploading check may be redundant due to isFormDisabled, but kept for clarity and future-proofing
    return this.$isUploading || this.isFormDisabled
  }

  /**
   * Check if a contract is currently being uploaded
   */
  @computed
  get isUploading(): boolean {
    return this.$isUploading
  }

  /**
   * Get upload progress (0-1)
   */
  @computed
  get uploadProgress(): number {
    return this.$uploadProgress
  }

  /**
   * Check if upload is complete
   */
  @computed
  get isUploadComplete(): boolean {
    return this.$uploadProgress >= 1
  }

  /**
   * Get the uploaded contract ID
   */
  @computed
  get uploadedContractId(): string | null {
    return this.$uploadedContractId
  }

  /**
   * Get the contract ID from route params (for edit mode)
   */
  @computed
  get contractIdFromRoute(): string | null {
    return this.$contractIdFromRoute
  }

  /**
   * Check if we're loading an existing contract
   */
  @computed
  get isLoadingExistingContract(): boolean {
    return this.$isLoadingExistingContract
  }

  /**
   * Get the loaded contract data (if any)
   */
  @computed
  get loadedContract(): ContractDomain.Contract | null {
    return this.$loadedContractData
  }

  /**
   * Check if contract should be redirected to details page
   * Returns true if contract exists but status is not editable in create route
   * Only contracts that need upload (created, uploading-error, processing-error) can be edited
   */
  @computed
  get shouldRedirectToDetails(): boolean {
    if (!this.$loadedContractData) {
      return false
    }

    const entity = new ContractDetailsEntity(this.$loadedContractData)
    return !entity.needsUpload
  }

  /**
   * Get the effective contract ID (from route or uploaded)
   */
  @computed
  get effectiveContractId(): string | null {
    return this.$contractIdFromRoute ?? this.$uploadedContractId
  }

  /**
   * Check if CSV template is currently being downloaded
   */
  @computed
  get isDownloadingCSVTemplate(): boolean {
    return this.$isDownloadingCSVTemplate
  }

  /**
   * Get upload error if any
   */
  @computed
  get uploadError(): Error | null {
    return this.$uploadError
  }

  /**
   * Check if all required fields are valid
   */
  @computed
  get isValid(): boolean {
    return this._getValidationErrors(true).length === 0
  }

  /**
   * Check if the submit button should be disabled
   */
  @computed
  get isSubmitDisabled(): boolean {
    return this.isDataLoading || !this.hasRequiredDataAvailable
  }

  /**
   * Get the appropriate modal title based on upload state
   */
  @computed
  get uploadModalTitle(): string {
    return this.isUploadComplete
      ? this.t('routes.truePay.createContract.uploadingModal.titleComplete')
      : this.t('routes.truePay.createContract.uploadingModal.titleInProgress')
  }

  /**
   * Actions
   */

  @action
  setContractName(contractName: string): void {
    this.$contractName = contractName
    // Clear error when user starts typing
    if (contractName.trim() !== '') {
      this.$contractNameError = ''
    }
  }

  @action
  setPayer(payer: string): void {
    this.$payer = payer
    // Clear error when user makes a selection
    if (payer.trim() !== '') {
      this.$payerError = ''
    }
  }

  @action
  setOrganization(organization: string[]): void {
    this.$organizationIds = organization
    // Clear error when user makes a selection
    if (organization.length > 0) {
      this.$organizationError = ''
    }
  }

  @action
  setEffectiveDate(effectiveDate: CalendarDate | null): void {
    this.$effectiveDate = effectiveDate
    // Clear error when user selects a date
    if (effectiveDate !== null) {
      this.$effectiveDateError = ''
    }
  }

  @action
  setEndDate(endDate: CalendarDate | null): void {
    this.$endDate = endDate
    // Clear error when user selects a date
    if (endDate !== null) {
      this.$endDateError = ''
    }
  }

  @action
  setSelectedFiles(files: File[]): void {
    this.$selectedFiles = files
    // Clear error when user selects files
    if (files.length > 0) {
      this.$fileUploadError = ''
    }
  }

  @action
  setIsUploading(isUploading: boolean): void {
    this.$isUploading = isUploading
  }

  @action
  setUploadProgress(progress: number): void {
    this.$uploadProgress = Math.min(1, Math.max(0, progress))
  }

  @action
  setUploadError(error: Error | null): void {
    this.$uploadError = error
  }

  @action
  setUploadedContractId(contractId: string | null): void {
    this.$uploadedContractId = contractId
  }

  @action
  setContractIdFromRoute(contractId: string | null): void {
    this.$contractIdFromRoute = contractId
  }

  @action
  setIsLoadingExistingContract(isLoading: boolean): void {
    this.$isLoadingExistingContract = isLoading
  }

  @action
  setIsDownloadingCSVTemplate(isDownloading: boolean): void {
    this.$isDownloadingCSVTemplate = isDownloading
  }

  /**
   * Show error toast notification if the loaded contract has an error status
   * This should be called after loading a contract to notify the user of any errors
   */
  @action
  showErrorToastIfNeeded(): void {
    // Don't show a stale historical error while a new upload is already in progress
    if (this.$isUploading) {
      return
    }

    const contract = this.$loadedContractData
    if (!contract) {
      return
    }

    if (contract.status === 'uploading-error') {
      this.ui.toast({
        title: this.t('common.error'),
        description: this.t(
          'routes.truePay.createContract.errors.uploadingError'
        ),
        variant: 'destructive'
      })
    } else if (contract.status === 'processing-error') {
      this.ui.toast({
        title: this.t('common.error'),
        description: this.t(
          'routes.truePay.createContract.errors.processingError'
        ),
        variant: 'destructive'
      })
    }
  }

  /**
   * Helper action to populate form data from a contract response
   * Used by loadExistingContract to set observables in an action context
   */
  @action
  private populateFormFromContract(contract: {
    contract_name: string
    payer_id: string
    organization_ids?: string[]
    effective_date_start?: string
    effective_date_end?: string
  }): void {
    this.$contractName = contract.contract_name
    this.$payer = contract.payer_id
    this.$organizationIds = contract.organization_ids ?? []

    if (contract.effective_date_start) {
      this.$effectiveDate = dateStringToCalendarDate(
        contract.effective_date_start
      )
    }
    if (contract.effective_date_end) {
      this.$endDate = dateStringToCalendarDate(contract.effective_date_end)
    }
  }

  @action
  clearUploadState(): void {
    this.$isUploading = false
    this.$uploadProgress = 0
    this.$uploadedContractId = null
    this.$uploadError = null
    // Note: We intentionally don't clear $contractIdFromRoute here
    // as it represents the route state and should persist
    if (this.sseTracker) {
      this.sseTracker.close()
      this.sseTracker = null
    }
  }

  /**
   * Action helper to clear invalid payer and set error message
   */
  @action
  private _setPayerNotFoundError(): void {
    this.$payer = ''
    this.$payerError = this.t(
      'routes.truePay.createContract.contractDetails.payerNotFoundError'
    )
  }

  /**
   * Action helper to clear invalid organizations and set error message
   */
  @action
  private _setOrganizationNotFoundError(): void {
    this.$organizationIds = []
    this.$organizationError = this.t(
      'routes.truePay.createContract.contractDetails.organizationNotFoundError'
    )
  }

  /**
   * Validate all form fields
   * @returns Array of validation errors (empty if all valid)
   */
  @action
  validate(): ContractValidationError[] {
    // Clear all errors first
    this.clearErrors()

    // Get validation errors
    const errors = this._getValidationErrors()

    // Apply errors to corresponding fields
    for (const error of errors) {
      switch (error.field) {
        case 'contractName':
          this.$contractNameError = error.message
          break
        case 'payer':
          this.$payerError = error.message
          break
        case 'organization':
          this.$organizationError = error.message
          break
        case 'effectiveDate':
          this.$effectiveDateError = error.message
          break
        case 'endDate':
          this.$endDateError = error.message
          break
        case 'fileUpload':
          this.$fileUploadError = error.message
          break
      }
    }

    return errors
  }

  /**
   * Clear all validation errors
   */
  @action
  clearErrors(): void {
    this.$contractNameError = ''
    this.$payerError = ''
    this.$organizationError = ''
    this.$effectiveDateError = ''
    this.$endDateError = ''
    this.$fileUploadError = ''
  }

  /**
   * Reset only the form fields and loaded contract data, leaving upload state
   * (isUploading, uploadedContractId, uploadProgress, uploadError, SSE tracker) intact.
   *
   * Use this when you need to clear the form while an upload is in progress or has
   * just completed — for example, when navigating away mid-upload where the upload
   * modal is still visible and owns the upload state lifecycle.
   *
   * If you want a full teardown (e.g. navigating away from the create route entirely),
   * use reset() instead so stale uploadedContractId cannot leak into the next upload.
   */
  @action
  resetForm(): void {
    this.$contractName = ''
    this.$payer = ''
    this.$organizationIds = []
    this.$effectiveDate = null
    this.$endDate = null
    this.$selectedFiles = []
    this.$contractIdFromRoute = null
    this.$loadedContractData = null
    this.clearErrors()
    this._saveCurrentState()
  }

  /**
   * Full reset: clears both form fields and all upload state (including uploadedContractId,
   * progress, error, and the SSE tracker).
   *
   * Use this whenever the user is done with the current contract flow entirely — e.g.
   * navigating away from the create route without a contractId, or after successfully
   * uploading and navigating to the contract details page.
   *
   * Do NOT call this while an upload is actively in progress; use cancelUpload() first,
   * or let the upload modal handle its own teardown via resetForm() + clearUploadState().
   */
  reset(): void {
    this.resetForm()
    this.clearUploadState()
  }

  /**
   * Load an existing contract by ID and populate the form
   * Used when the page is loaded with a contractId in the URL
   * @param contractId - The ID of the contract to load
   */
  async loadExistingContract(contractId: string): Promise<void> {
    // Return cached promise if load is already in progress
    if (this._loadExistingContractPromise) {
      this.logger.warn('Load already in progress, returning existing promise', {
        contractId
      })
      return this._loadExistingContractPromise
    }

    // Create and cache the promise
    this._loadExistingContractPromise = (async () => {
      try {
        this.setIsLoadingExistingContract(true)

        const contract =
          await this.environment.contractsRestService.getContractById(
            contractId
          )

        // Store the loaded contract data
        this.$loadedContractData = contract

        // Populate form fields from the loaded contract using action helper
        this.populateFormFromContract(contract)

        // Set the contractId from route
        this.setContractIdFromRoute(contractId)

        // Also set uploadedContractId so retry logic works
        this.setUploadedContractId(contractId)

        // Validate that payer and organizations exist in the loaded lists
        // This is critical for edit mode to detect stale/invalid references
        // Wait for data to load before validating
        await this._validateLoadedValues()

        // Save current state after loading
        this._saveCurrentState()

        // If contract is in 'uploading' status, automatically trigger uploading modal
        if (contract.status === 'uploading') {
          // Set isUploading to true to show the modal automatically
          this.setIsUploading(true)
        }
      } catch (error) {
        this.logger.error('Failed to load existing contract', {
          contractId,
          error
        })
        throw error
      } finally {
        this.setIsLoadingExistingContract(false)
        this._loadExistingContractPromise = null
      }
    })()

    return this._loadExistingContractPromise
  }

  /**
   * Upload contract file via AI agent with contract metadata
   * Uses a two-step process:
   * 1. Create the contract record first (POST /contracts) if not already created
   * 2. Upload the file using the contract ID (POST /contracts/upload/agent)
   *
   * Handles partial failures: If a contract was already created (stored in $uploadedContractId)
   * but the upload failed, it will update the existing contract and retry the upload instead
   * of creating a duplicate contract.
   *
   * @returns uploaded contract ID on success, null on failure
   */
  async uploadContract(): Promise<string | null> {
    // Return cached promise if upload is already in progress
    if (this._uploadContractPromise) {
      this.logger.warn('Upload already in progress, returning existing promise')
      return this._uploadContractPromise
    }

    // Create and cache the promise
    this._uploadContractPromise = (async () => {
      if (this.$selectedFiles.length === 0) {
        this.logger.warn('Cannot upload: no files selected')
        return null
      }

      const file = this.$selectedFiles[0]

      // Build contract data from form state
      const contractData: ContractDomain.ContractsPostRequest = {
        contract_name: this.$contractName,
        payer_id: this.$payer,
        organization_ids: this.$organizationIds,
        effective_date_start: this.effectiveDateISO ?? '',
        effective_date_end: this.endDateISO ?? ''
      }

      // Validate contract data against schema before sending
      try {
        ContractDomain.validators.ContractsPostRequestSchema.parse(contractData)
      } catch (error) {
        this.logger.error('Contract data validation failed', { error })
        const message = error instanceof Error ? error.message : 'Unknown error'
        this.setUploadError(new Error(`Invalid contract data: ${message}`))
        return null
      }

      try {
        this.setIsUploading(true)
        this.setUploadProgress(0)
        this.setUploadError(null)

        // Check if we already have a contract ID from route params or a previous failed upload attempt
        // Priority: route param > previously uploaded contract
        let contractId = this.$contractIdFromRoute ?? this.$uploadedContractId

        if (contractId) {
          // Contract was already created, update it instead of creating a new one

          await this.environment.contractsRestService.updateContract(
            contractId,
            contractData
          )
        } else {
          // No existing contract, create a new one

          const createdContract =
            await this.environment.contractsRestService.createContract(
              contractData
            )

          // Store the contract ID immediately after creation
          contractId = createdContract.id
          this.setUploadedContractId(contractId)

          // Update URL to include contractId so future refreshes maintain state
          // Only update if we don't already have a contractId in the route
          // Use history.replaceState to avoid triggering navigation/unsaved changes prompt
          if (!this.$contractIdFromRoute) {
            const newUrl = this.router.buildLocation({
              to: ROUTES.TRUE_PAY_CREATE_CONTRACT_WITH_ID,
              params: { contractId }
            }).href
            window.history.replaceState(window.history.state, '', newUrl)
            this.setContractIdFromRoute(contractId)
          }
        }

        // Step 2: Set up SSE progress tracker BEFORE uploading
        // Backend derives a deterministic fileId (UUID v5) from contractId; SSE progress/complete
        // messages reference this fileId, but we pass contractId here and the API handles the mapping
        this.sseTracker = new SSEProgressTracker({
          url: this.environment.contractsRestService.getContractUploadProgressUrl(
            contractId
          ),
          callbacks: {
            onConnected: () => {
              this.logger.info('SSE connection established for upload progress')
            },
            onProgress: (progress, data) => {
              this.setUploadProgress(progress)
              // Type guard: only progress messages have receivedBytes and totalBytes
              if ('receivedBytes' in data && 'totalBytes' in data) {
                this.logger.debug('Upload progress', {
                  progress: Math.round(progress * 100),
                  receivedBytes: data.receivedBytes,
                  totalBytes: data.totalBytes
                })
              }
            },
            onComplete: data => {
              this.setUploadProgress(1)
              // Save current state since the full contract creation is complete
              this._saveCurrentState()
            },
            onError: error => {
              this.logger.error('SSE error during upload', { error })
              // these errors should be silent - the POST uploadContract SHOULD handle showing error to user,
              // if SSE fails we just log it, don't surface to user
            }
          },
          logger: this.logger,
          // 60 second timeout for upload progress tracking
          // This tracks only the file upload to storage, not the full contract processing
          // Most uploads should complete in seconds; if it takes longer than 1 minute,
          // likely indicates a network issue the user should be informed about
          timeoutMs: 60000
        })

        // Start SSE connection BEFORE uploading
        this.sseTracker.start()

        // Small delay to ensure SSE connection is established
        await new Promise(resolve => setTimeout(resolve, 100))

        // Step 3: Upload file
        // Backend uses contractId as the file identifier for tracking
        await this.environment.contractsRestService.uploadContractAgent(
          file,
          contractId
        )

        // Wait for upload completion via SSE
        const completed = await this.sseTracker
          .waitForCompletion()
          .catch(error => {
            // SSE cancellation error (from internal close() due to eventSource.onerror)
            // Don't treat as fatal - the upload REST call already completed
            if (
              error instanceof Error &&
              error.message === 'Progress tracking was cancelled'
            ) {
              this.logger.error(
                'SSE progress tracking was cancelled (likely due to connection error), but upload may have succeeded',
                { contractId }
              )
              return false
            }
            // Re-throw unexpected errors
            throw error
          })

        // Check if upload actually completed via SSE confirmation
        if (!completed) {
          // Timeout or SSE error occurred - log it but don't fail the upload
          // The upload REST call already completed, SSE is just for progress tracking
          this.logger.error(
            'Upload progress tracking timed out or failed, but upload may have succeeded',
            { contractId }
          )
        }

        // Upload complete (or timed out but likely succeeded)
        this.setUploadProgress(1)
        this._saveCurrentState()

        // Don't reset form or navigate - wait for user to click "Go to Contract"
        return contractId
      } catch (error) {
        this.logger.error('Failed to upload contract', { error })

        // Determine which phase failed to decide whether to clear contractId.
        // If no uploadedContractId was ever set, treat this as a contract creation failure.
        const isContractCreationError = !this.$uploadedContractId

        if (isContractCreationError) {
          // Contract creation failed, clear everything
          this.logger.warn('Contract creation failed, clearing all state')
          this.setUploadedContractId(null)
        } else {
          // Upload failed but contract was created, keep contractId for retry
          this.logger.warn(
            'Upload failed but contract exists, preserving contractId for retry'
          )
          // Don't clear uploadedContractId - we'll use it for retry
        }

        const uploadErrorMessage =
          axios.isAxiosError(error) && error.response?.data?.error
            ? error.response.data.error
            : error instanceof Error
              ? error.message
              : 'Unknown error'

        this.setUploadError(new Error(uploadErrorMessage))
        // Keep modal open on error so user can see the error message and retry
        // Return null to indicate failure while preserving error state for UI
        return null
      } finally {
        // Clean up SSE tracker but keep modal open on success
        if (this.sseTracker) {
          this.sseTracker.close()
          this.sseTracker = null
        }
        this._uploadContractPromise = null
      }
    })()

    return this._uploadContractPromise
  }

  /**
   * Cancel ongoing upload
   */
  cancelUpload(): void {
    this.setIsUploading(false)
    this.setUploadProgress(0)
    // Don't clear uploadedContractId or contractIdFromRoute on cancel
    // Keep them so the user stays in edit mode if they cancel and retry
    this.setUploadError(null)
    if (this.sseTracker) {
      this.sseTracker.close()
      this.sseTracker = null
    }
  }

  /**
   * Retry failed upload by clearing error state
   */
  async retryUpload(): Promise<void> {
    this.setUploadError(null)
    this.setUploadProgress(0)
    await this.uploadContract()
  }

  /**
   * Focuses the first invalid field using the global helper
   * Scoped to the create contract route to avoid affecting other parts of the page
   */
  focusFirstInvalidField(): void {
    // Use setTimeout to ensure DOM has updated with error states
    setTimeout(() => {
      focusOnFirstInvalidControl('#create-contract-route')
    }, 0)
  }

  /**
   * Download contract template CSV
   * If a download is already in progress, returns the existing promise
   */
  async downloadContractTemplate(): Promise<boolean> {
    // If already downloading, return the existing promise
    if (this._downloadPromise) {
      return this._downloadPromise
    }

    this.setIsDownloadingCSVTemplate(true)

    // Create and store the download promise
    this._downloadPromise = (async () => {
      try {
        // Fetch the template from the API
        const response =
          await this.environment.contractsRestService.getContractTemplate()

        // Convert the CSV string to a blob
        const blob = new Blob([response.template], {
          type: 'text/csv;charset=utf-8;'
        })

        // Generate filename with current date
        const date = new Date().toISOString().split('T')[0]
        const fileName = `contract_template_${date}.csv`

        // Download the file using the utility function
        downloadBlob(blob, fileName)

        return true
      } catch (error) {
        this.logger.error('Failed to download contract template', { error })
        return false
      } finally {
        this.setIsDownloadingCSVTemplate(false)
        this._downloadPromise = null
      }
    })()

    return this._downloadPromise
  }

  /**
   * Private helper methods
   */

  /**
   * Validate that the currently loaded payer and organization values exist in the available lists.
   * If values don't exist, clear them and set appropriate error messages.
   * This is used when loading an existing contract to detect stale/invalid references.
   * Payer validation is done via a direct API fetch (fetchPayerById) so no bulk payer
   * load is required. Organization validation waits for the org list to finish loading.
   */
  private async _validateLoadedValues(): Promise<void> {
    // Wait for organizations to finish loading using MobX when.
    // This is event-driven and more efficient than polling.
    try {
      await when(
        () => this.hasListDataLoaded,
        { timeout: 10000 } // 10 second timeout
      )
    } catch (error) {
      this.logger.error('Timeout waiting for organizations data to load', {
        error
      })
      return
    }

    // Validate payer exists by fetching it directly from the API.
    // We avoid relying on payersStore.payers (bulk list) since fetchAllPayers
    // is no longer called eagerly — BasicPicker manages its own search cache.
    if (this.$payer) {
      const payerEntity =
        await this.rootStore.stores.payersStore.fetchPayerById(this.$payer)

      if (!payerEntity) {
        this.logger.warn('Loaded payer not found in available payers list', {
          payerId: this.$payer
        })
        // Clear the invalid payer and set error using action helper
        this._setPayerNotFoundError()
      }
    }

    // Validate organizations exist in loaded organizations list
    if (this.$organizationIds.length > 0) {
      const allOrgs =
        this.rootStore.stores.organizationsStore.allOrganizations ?? []
      const invalidOrgIds = this.$organizationIds.filter(
        orgId => !allOrgs.some((org: { id: string }) => org.id === orgId)
      )
      if (invalidOrgIds.length > 0) {
        this.logger.warn(
          'Some loaded organizations not found in available organizations list',
          {
            invalidOrgIds,
            totalLoaded: this.$organizationIds.length
          }
        )
        // Clear the invalid organizations and set error using action helper
        this._setOrganizationNotFoundError()
      }
    }
  }

  /**
   * Perform validation checks for all form fields
   * @param firstOnly If true, returns after finding the first error (optimization for isValid check)
   * @returns Array of validation errors (empty if all fields are valid)
   */
  private _getValidationErrors(firstOnly = false): ContractValidationError[] {
    const errors: ContractValidationError[] = []

    if (this.$contractName.trim() === '') {
      errors.push({
        field: 'contractName',
        code: ContractValidationErrorCode.REQUIRED,
        message: this.t(
          'routes.truePay.createContract.contractDetails.contractNameError'
        )
      })
      if (firstOnly) return errors
    }

    if (this.$payer.trim() === '') {
      errors.push({
        field: 'payer',
        code: ContractValidationErrorCode.REQUIRED,
        message: this.t(
          'routes.truePay.createContract.contractDetails.payerError'
        )
      })
      if (firstOnly) return errors
    }

    if (this.$organizationIds.length === 0) {
      errors.push({
        field: 'organization',
        code: ContractValidationErrorCode.REQUIRED,
        message: this.t(
          'routes.truePay.createContract.contractDetails.organizationError'
        )
      })
      if (firstOnly) return errors
    }

    if (this.$effectiveDate === null) {
      errors.push({
        field: 'effectiveDate',
        code: ContractValidationErrorCode.REQUIRED,
        message: this.t(
          'routes.truePay.createContract.contractDetails.effectiveDateError'
        )
      })
      if (firstOnly) return errors
    }

    if (this.$endDate === null) {
      errors.push({
        field: 'endDate',
        code: ContractValidationErrorCode.REQUIRED,
        message: this.t(
          'routes.truePay.createContract.contractDetails.endDateError'
        )
      })
      if (firstOnly) return errors
    }

    // Validate that end date is after effective date
    if (this.$effectiveDate !== null && this.$endDate !== null) {
      if (this.$endDate.compare(this.$effectiveDate) <= 0) {
        errors.push({
          field: 'endDate',
          code: ContractValidationErrorCode.INVALID_DATE_RANGE,
          message: this.t(
            'routes.truePay.createContract.contractDetails.endDateMustBeAfterEffectiveDateError'
          )
        })
        if (firstOnly) return errors
      }
    }

    // Validate that at least one file is selected
    if (this.$selectedFiles.length === 0) {
      errors.push({
        field: 'fileUpload',
        code: ContractValidationErrorCode.REQUIRED,
        message: this.t(
          'routes.truePay.createContract.uploadStandardCharges.fileUploadError'
        )
      })
      if (firstOnly) return errors
    }

    return errors
  }

  /**
   * Get the current state for tracking unsaved changes
   */
  private _getCurrentState(): ContractsCreateState {
    return {
      contractName: this.$contractName,
      payer: this.$payer,
      organizationIds: this.$organizationIds,
      effectiveDate: this.effectiveDateISO,
      endDate: this.endDateISO,
      selectedFiles: this.$selectedFiles
    }
  }

  /**
   * Save the current state for change tracking
   */
  private _saveCurrentState(): void {
    this._changesTracker.saveCurrentState(this._getCurrentState())
  }

  /**
   * Computed property to check if there are unsaved changes
   */
  @computed
  get hasUnsavedChanges(): boolean {
    return (
      (this.isUploading && !this.isUploadComplete) ||
      this._changesTracker.hasUnsavedChanges(this._getCurrentState())
    )
  }

  /**
   * Discard unsaved changes and reset form
   */
  discardUnsavedChanges(): void {
    this.reset()
  }
}
