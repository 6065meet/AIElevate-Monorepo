import { action, computed, makeObservable, observable } from 'mobx'
import { UnsavedChangesTrackerStore } from '@/src/libs/helpers/UnsavedChangesTrackerStore'
import { downloadBlob } from '@/src/libs/utils'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * State shape for tracking unsaved changes in contract creation
 */
export type ContractsCreateState = {
  selectedFiles: File[]
}

/**
 * Store for managing contract creation via AI agent
 * Simplified to only handle file upload
 */
export class ContractsCreateStore extends BaseStore {
  @observable private $selectedFiles: File[] = []
  @observable private $isDownloadingCSVTemplate = false
  @observable private $isUploading = false
  @observable private $uploadProgress = 0
  @observable private $uploadedContractIds: string[] = []
  @observable private $uploadError: Error | null = null

  private _changesTracker =
    new UnsavedChangesTrackerStore<ContractsCreateState>()
  private _downloadPromise: Promise<boolean> | null = null

  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
    this._saveCurrentState()
  }

  /**
   * Computed Properties
   */

  /**
   * Get selected files for contract upload
   */
  @computed
  get selectedFiles(): File[] {
    return this.$selectedFiles
  }

  @computed
  get isUploadDisabled(): boolean {
    return this.$isUploading || this.$selectedFiles.length === 0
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
    return this.$uploadProgress >= 1 && !this.$isUploading
  }

  /**
   * Get the IDs of uploaded contracts
   */
  @computed
  get uploadedContractIds(): string[] {
    return this.$uploadedContractIds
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
   * Check if the submit button should be disabled
   */
  @computed
  get isSubmitDisabled(): boolean {
    return this.$isUploading || this.$selectedFiles.length === 0
  }

  /**
   * Actions
   */

  @action
  setSelectedFiles(files: File[]): void {
    this.$selectedFiles = files
    this._saveCurrentState()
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
  clearUploadState(): void {
    this.$isUploading = false
    this.$uploadProgress = 0
    this.$uploadedContractIds = []
    this.$uploadError = null
  }

  @action
  resetForm(): void {
    this.$selectedFiles = []
    this._saveCurrentState()
  }

  @action
  reset(): void {
    this.resetForm()
    this.clearUploadState()
  }

  /**
   * Upload contract file via AI agent
   * @returns array of created contract IDs
   */
  async uploadContract(): Promise<string[]> {
    if (this.$selectedFiles.length === 0) {
      this.logger.warn('Cannot upload: no files selected')
      return []
    }

    const file = this.$selectedFiles[0]
    let progressInterval: NodeJS.Timeout | null = null

    try {
      this.setIsUploading(true)
      this.setUploadProgress(0)
      this.setUploadError(null)

      this.logger.info('Starting contract upload via AI agent', {
        fileName: file.name,
        fileSize: file.size
      })

      // Simulate progress updates (since we don't have real progress from the API)
      progressInterval = setInterval(() => {
        if (this.$uploadProgress < 0.9) {
          this.setUploadProgress(this.$uploadProgress + 0.1)
        }
      }, 200)

      // Upload via AI agent
      const response =
        await this.environment.contractsRestService.uploadContractAgent(file)

      // Set progress to 100%
      this.setUploadProgress(1)

      this.logger.info('Contract upload successful', {
        contractIds: response.contractIds
      })

      this.$uploadedContractIds = response.contractIds

      // Reset form after successful upload
      this.resetForm()

      return response.contractIds
    } catch (error) {
      this.logger.error('Failed to upload contract', { error })
      this.setUploadError(
        error instanceof Error ? error : new Error('Unknown error')
      )
      throw error
    } finally {
      // Always clear the progress interval to prevent memory leaks
      if (progressInterval) {
        clearInterval(progressInterval)
      }
      this.setIsUploading(false)
    }
  }

  /**
   * Cancel ongoing upload
   */
  @action
  cancelUpload(): void {
    this.setIsUploading(false)
    this.setUploadProgress(0)
  }

  /**
   * Download contract template CSV
   * If a download is already in progress, returns the existing promise
   */
  @action
  async downloadContractTemplate(): Promise<boolean> {
    // If already downloading, return the existing promise
    if (this._downloadPromise) {
      return this._downloadPromise
    }

    this.$isDownloadingCSVTemplate = true

    // Create and store the download promise
    this._downloadPromise = (async () => {
      try {
        this.logger.info('Downloading contract template')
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

        this.logger.info('Contract template downloaded successfully', {
          fileName
        })

        return true
      } catch (error) {
        this.logger.error('Failed to download contract template', { error })
        return false
      } finally {
        this.$isDownloadingCSVTemplate = false
        this._downloadPromise = null
      }
    })()

    return this._downloadPromise
  }

  /**
   * Private helper methods
   */

  /**
   * Get the current state for tracking unsaved changes
   */
  private _getCurrentState(): ContractsCreateState {
    return {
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
  @action
  discardUnsavedChanges(): void {
    this.reset()
  }
}
