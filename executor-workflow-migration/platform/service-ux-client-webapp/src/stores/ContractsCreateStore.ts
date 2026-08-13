import type { CalendarDate } from '@internationalized/date'
import { action, computed, makeObservable, observable } from 'mobx'
import type { Toast } from '@/src/hooks/useToast'
import { dateValueDateToISODateString } from '@/src/libs/helpers/dates'
import { SSEProgressTracker } from '@/src/libs/helpers/SSEProgressTracker'
import { UnsavedChangesTrackerStore } from '@/src/libs/helpers/UnsavedChangesTrackerStore'
import { downloadBlob } from '@/src/libs/utils'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Represents a file being uploaded with its progress
 */
export type FileUploadProgress = {
  file: File
  progress: number // 0-1 decimal
}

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
 * Delay in milliseconds to allow SSE connection to establish before starting file upload.
 * This brief delay ensures the SSE event stream is ready to receive progress updates
 * before the upload begins, preventing potential race conditions where upload progress
 * events might be missed if sent before the connection is fully established.
 */
const SSE_CONNECTION_ESTABLISHMENT_DELAY_MS = 100

/**
 * Store for managing contract creation state
 * This is a top-level store focused on the contract creation workflow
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
  @observable private $selectedFiles: File[] = []
  @observable private $isDownloadingCSVTemplate = false
  @observable private $uploadingFiles: FileUploadProgress[] = []
  @observable private $isCreating = false

  private _changesTracker =
    new UnsavedChangesTrackerStore<ContractsCreateState>()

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
   * Get effective date as ISO string (YYYY-MM-DD) for API calls
   */
  @computed
  get effectiveDateISO(): string | null {
    return this.$effectiveDate
      ? dateValueDateToISODateString(this.$effectiveDate)
      : null
  }

  /**
   * Get end date as ISO string (YYYY-MM-DD) for API calls
   */
  @computed
  get endDateISO(): string | null {
    return this.$endDate ? dateValueDateToISODateString(this.$endDate) : null
  }

  /**
   * Validation error messages and disabled state
   */
  @computed
  get isFormDisabled(): boolean {
    return this.isUploading || this.isCreating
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
    return this.isFormDisabled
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
  get isUploadDisabled(): boolean {
    return this.isFormDisabled
  }

  /**
   * Check if a contract is currently being created (API call in progress)
   */
  @computed
  get isCreating(): boolean {
    return this.$isCreating
  }

  /**
   * Check if the submit/save button should be disabled
   */
  @computed
  get isSubmitDisabled(): boolean {
    return this.isCreating || this.isUploading
  }

  /**
   * Check if CSV template is currently being downloaded
   */
  @computed
  get isDownloadingCSVTemplate(): boolean {
    return this.$isDownloadingCSVTemplate
  }

  /**
   * Check if a contract is currently being uploaded
   */
  @computed
  get isUploading(): boolean {
    return this.$uploadingFiles.length > 0
  }

  /**
   * Check if all files have completed uploading (all at 100%)
   */
  @computed
  get isUploadingComplete(): boolean {
    if (this.$uploadingFiles.length === 0) return false
    return this.$uploadingFiles.every(file => file.progress >= 1)
  }

  /**
   * Get the array of files being uploaded with their progress
   */
  @computed
  get uploadingFiles(): FileUploadProgress[] {
    return this.$uploadingFiles
  }

  /**
   * Get the total upload progress (0-1) as average of all files
   */
  @computed
  get uploadProgress(): number {
    if (this.$uploadingFiles.length === 0) return 0
    return (
      this.$uploadingFiles.reduce((sum, file) => sum + file.progress, 0) /
      this.$uploadingFiles.length
    )
  }

  /**
   * Check if all required fields are valid
   */
  @computed
  get isValid(): boolean {
    return (
      this.$contractName.trim() !== '' &&
      this.$payer.trim() !== '' &&
      this.$organizationIds.length > 0 &&
      this.$effectiveDate !== null &&
      this.$endDate !== null
    )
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
  }

  @action
  setIsCreating(isCreating: boolean): void {
    this.$isCreating = isCreating
  }

  /**
   * Start the upload process for multiple files
   */
  @action
  startUpload(files: File[]): void {
    this.$uploadingFiles = files.map(file => ({
      file,
      progress: 0
    }))
  }

  /**
   * Update progress for a specific file by index
   */
  @action
  setFileProgress(fileIndex: number, progress: number): void {
    if (fileIndex >= 0 && fileIndex < this.$uploadingFiles.length) {
      this.$uploadingFiles[fileIndex].progress = Math.min(
        1,
        Math.max(0, progress)
      )
    }
  }

  /**
   * Update progress for a specific file by file name
   */
  @action
  setFileProgressByName(fileName: string, progress: number): void {
    const fileIndex = this.$uploadingFiles.findIndex(
      f => f.file.name === fileName
    )
    if (fileIndex !== -1) {
      this.$uploadingFiles[fileIndex].progress = Math.min(
        1,
        Math.max(0, progress)
      )
    }
  }

  /**
   * Set progress for all files (useful for testing or batch updates)
   */
  @action
  setAllFilesProgress(progress: number): void {
    const normalizedProgress = Math.min(1, Math.max(0, progress))
    this.$uploadingFiles.forEach(file => {
      file.progress = normalizedProgress
    })
  }

  /**
   * Cancel the upload process
   */
  @action
  cancelUpload(): void {
    this.$uploadingFiles = []
  }

  /**
   * Complete the upload process
   */
  @action
  completeUpload(): void {
    this.setAllFilesProgress(1)
  }

  /**
   * Validate all required fields and set error messages
   * Returns true if all fields are valid
   */
  @action
  validate(): boolean {
    let isValid = true

    if (this.$contractName.trim() === '') {
      this.$contractNameError = this.t(
        'routes.truePay.createContract.contractDetails.contractNameError'
      )
      isValid = false
    } else {
      this.$contractNameError = ''
    }

    if (this.$payer.trim() === '') {
      this.$payerError = this.t(
        'routes.truePay.createContract.contractDetails.payerError'
      )
      isValid = false
    } else {
      this.$payerError = ''
    }

    if (this.$organizationIds.length === 0) {
      this.$organizationError = this.t(
        'routes.truePay.createContract.contractDetails.organizationError'
      )
      isValid = false
    } else {
      this.$organizationError = ''
    }

    if (this.$effectiveDate === null) {
      this.$effectiveDateError = this.t(
        'routes.truePay.createContract.contractDetails.effectiveDateError'
      )
      isValid = false
    } else {
      this.$effectiveDateError = ''
    }

    if (this.$endDate === null) {
      this.$endDateError = this.t(
        'routes.truePay.createContract.contractDetails.endDateError'
      )
      isValid = false
    } else {
      this.$endDateError = ''
    }

    return isValid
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
  }

  /**
   * Reset form fields (but preserve upload state)
   */
  @action
  resetForm(): void {
    this.$contractName = ''
    this.$payer = ''
    this.$organizationIds = []
    this.$effectiveDate = null
    this.$endDate = null
    this.$selectedFiles = []
    this.clearErrors()
    this._saveCurrentState()
  }

  /**
   * Clear upload state (call when closing upload modal)
   */
  @action
  clearUploadState(): void {
    this.$uploadingFiles = []
  }

  /**
   * Reset all form fields and upload state to initial state
   */
  @action
  reset(): void {
    this.resetForm()
    this.clearUploadState()
  }

  /**
   * Save contract as draft
   * Validates all required fields before saving
   * @returns boolean indicating whether files were uploaded (true if files were uploaded, false otherwise)
   */
  async saveDraft(): Promise<boolean> {
    // Validate required fields
    if (!this.validate()) {
      this.logger.warn('Cannot save draft: validation failed')
      return false
    }

    const hasFilesToUpload = this.$selectedFiles.length > 0

    try {
      this.logger.info('Saving draft contract', {
        contractName: this.$contractName,
        payer: this.$payer,
        organization: this.$organizationIds,
        effectiveDate: this.effectiveDateISO,
        endDate: this.endDateISO,
        fileCount: this.$selectedFiles.length
      })

      // Step 1: Create the contract
      const createResponse = await this._createContract()

      // Capture files before resetting form
      const filesToUpload = [...this.$selectedFiles]

      // Reset form fields after successful contract creation
      this.resetForm()

      // Step 2: Upload files if any are selected
      if (hasFilesToUpload) {
        await this._uploadFiles(
          createResponse.id,
          createResponse.uploadUrl,
          filesToUpload
        )
      }

      return hasFilesToUpload
    } catch (error) {
      this.logger.error('Failed to save draft contract', { error })
      this.cancelUpload()
      throw error
    }
  }

  /**
   * Create a contract via API
   * @private
   */
  private async _createContract(): Promise<{
    id: string
    uploadUrl: string
  }> {
    // These values are guaranteed to be non-null due to validation in saveDraft()
    if (!this.effectiveDateISO || !this.endDateISO) {
      throw new Error('Contract dates must be set before creating contract')
    }

    this.setIsCreating(true)
    try {
      const createResponse =
        await this.rootStore.environment.contractsRestService.createContract({
          name: this.$contractName,
          payer: this.$payer,
          organizationIds: this.$organizationIds,
          effectiveDate: this.effectiveDateISO,
          endDate: this.endDateISO
        })

      this.logger.info('Contract created successfully', {
        contractId: createResponse.id,
        uploadUrl: createResponse.uploadUrl
      })
      return createResponse
    } catch (error) {
      this.logger.error('Failed to create contract', { error })
      throw error
    } finally {
      this.setIsCreating(false)
    }
  }

  /**
   * Upload multiple files with progress tracking
   * @private
   */
  private async _uploadFiles(
    contractId: string,
    uploadUrl: string,
    files: File[]
  ): Promise<void> {
    this.logger.info('Starting file uploads', {
      fileCount: files.length,
      uploadUrl
    })

    // Initialize upload progress tracking
    this.startUpload(files)

    // Upload each file
    for (let i = 0; i < files.length; i++) {
      const file = files[i]

      this.logger.info('Uploading file', {
        fileName: file.name,
        fileSize: file.size,
        fileIndex: i
      })

      await this._uploadFileWithProgress(contractId, uploadUrl, file, i)

      this.logger.info('File upload confirmed', {
        fileName: file.name
      })
    }

    // Mark upload as complete
    this.completeUpload()
    this.logger.info('All files uploaded successfully')
  }

  /**
   * Calculate timeout for file upload based on file size
   * @param fileSize - Size of the file in bytes
   * @returns Timeout in milliseconds
   * @private
   */
  private _calculateUploadTimeout(fileSize: number): number {
    // Base timeout: 30 seconds
    const baseTimeout = 30000

    // Add 10 seconds per MB
    const timeoutPerMB = 10000
    const fileSizeMB = fileSize / (1024 * 1024)
    const sizeBasedTimeout = Math.ceil(fileSizeMB) * timeoutPerMB

    // Return the sum, with a minimum of base timeout
    const totalTimeout = baseTimeout + sizeBasedTimeout

    this.logger.debug('Calculated upload timeout', {
      fileSizeMB: fileSizeMB.toFixed(2),
      timeoutMs: totalTimeout,
      timeoutSeconds: (totalTimeout / 1000).toFixed(1)
    })

    return totalTimeout
  }

  /**
   * Upload a single file with SSE progress tracking
   * @private
   */
  private async _uploadFileWithProgress(
    contractId: string,
    uploadUrl: string,
    file: File,
    fileIndex: number
  ): Promise<void> {
    // Calculate timeout based on file size
    const timeoutMs = this._calculateUploadTimeout(file.size)

    // Create progress tracker
    const tracker = new SSEProgressTracker({
      progressEndpoint: `/contracts/${contractId}/upload/progress`,
      callbacks: {
        onConnected: () => {
          this.logger.info('SSE connection established for progress tracking')
        },
        onProgress: (progress, data) => {
          this.setFileProgress(fileIndex, progress)

          this.logger.debug('Upload progress update', {
            fileName: file.name,
            receivedBytes: data.receivedBytes,
            totalBytes: data.totalBytes,
            progress: Math.round(progress * 100)
          })
        },
        onComplete: data => {
          this.setFileProgress(fileIndex, 1)

          this.logger.info('File uploaded successfully (from SSE)', {
            fileName: file.name,
            size: data.size
          })
        },
        onError: error => {
          this.logger.error('SSE connection error', { error })
        }
      },
      logger: this.logger,
      timeoutMs
    })

    // Start SSE tracking
    tracker.start()

    // Wait for SSE to establish connection
    await new Promise(resolve =>
      setTimeout(resolve, SSE_CONNECTION_ESTABLISHMENT_DELAY_MS)
    )

    // Start the actual upload
    await this.rootStore.environment.contractsRestService.uploadContract(
      uploadUrl,
      file
    )

    // Wait for SSE to confirm completion
    await tracker.waitForCompletion()

    // Cleanup
    tracker.close()
  }

  /**
   * Download contract template CSV with toast notifications
   */
  @action
  async downloadContractTemplate(
    toast: (options: Toast) => void
  ): Promise<void> {
    if (this.$isDownloadingCSVTemplate) {
      return
    }

    this.$isDownloadingCSVTemplate = true

    try {
      this.logger.info('Downloading contract template')
      // Fetch the template from the API
      const response =
        await this.rootStore.environment.contractsRestService.getContractTemplate()

      // Convert the CSV string to a blob
      const blob = new Blob([response.template], {
        type: 'text/csv;charset=utf-8;'
      })

      // Generate filename with current date
      const date = new Date().toISOString().split('T')[0]
      const fileName = `contract_template_${date}.csv`

      // Download the file using the utility function
      downloadBlob(blob, fileName)

      this.logger.info('Contract template downloaded successfully', {
        fileName
      })

      toast({
        title: this.t(
          'routes.truePay.createContract.downloadContractTemplate.downloadSuccess.title'
        ),
        description: this.t(
          'routes.truePay.createContract.downloadContractTemplate.downloadSuccess.description'
        ),
        variant: 'success'
      })
    } catch (error) {
      this.logger.error('Failed to download contract template', { error })

      toast({
        title: this.t(
          'routes.truePay.createContract.downloadContractTemplate.downloadFailure.title'
        ),
        description: this.t(
          'routes.truePay.createContract.downloadContractTemplate.downloadFailure.description'
        ),
        variant: 'destructive'
      })
    } finally {
      this.$isDownloadingCSVTemplate = false
    }
  }

  /**
   * Private helper methods
   */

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
      (this.isUploading && !this.isUploadingComplete) ||
      this._changesTracker.hasUnsavedChanges(this._getCurrentState())
    )
  }

  /**
   * Discard unsaved changes and reset form
   */
  @action
  discardUnsavedChanges(): void {
    this.reset()
  }
}
