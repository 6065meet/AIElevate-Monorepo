import { action, computed, makeObservable, observable } from 'mobx'
import { SSEProgressTracker } from '@/src/libs/helpers/SSEProgressTracker'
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
  @observable private $uploadedFileId: string | null = null
  @observable private $uploadError: Error | null = null
  private sseTracker: SSEProgressTracker | null = null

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
    return this.$uploadProgress >= 1
  }

  /**
   * Get the uploaded file ID
   */
  @computed
  get uploadedFileId(): string | null {
    return this.$uploadedFileId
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
  setUploadedFileId(fileId: string | null): void {
    this.$uploadedFileId = fileId
  }

  @action
  setIsDownloadingCSVTemplate(isDownloading: boolean): void {
    this.$isDownloadingCSVTemplate = isDownloading
  }

  @action
  clearUploadState(): void {
    this.$isUploading = false
    this.$uploadProgress = 0
    this.$uploadedFileId = null
    this.$uploadError = null
    if (this.sseTracker) {
      this.sseTracker.close()
      this.sseTracker = null
    }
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
   * @returns uploaded file ID (contracts will be created asynchronously by the workflow)
   *
   * IMPORTANT: This method returns a fileId, NOT contract IDs. The actual contract creation
   * happens asynchronously in the AI workflow after the upload completes. Currently there is
   * no mechanism to retrieve the created contract IDs after the workflow finishes.
   */
  async uploadContract(): Promise<string> {
    // Guard against concurrent calls to prevent multiple SSE trackers and race conditions
    if (this.$isUploading) {
      this.logger.warn('Upload already in progress, ignoring concurrent call')
      return this.$uploadedFileId ?? ''
    }

    if (this.$selectedFiles.length === 0) {
      this.logger.warn('Cannot upload: no files selected')
      return ''
    }

    const file = this.$selectedFiles[0]

    try {
      this.setIsUploading(true)
      this.setUploadProgress(0)
      this.setUploadError(null)

      this.logger.info('Starting contract upload via AI agent', {
        fileName: file.name,
        fileSize: file.size
      })

      // Upload via AI agent - this returns immediately with fileId
      const response =
        await this.environment.contractsRestService.uploadContractAgent(file)

      this.logger.info('Contract upload started', {
        fileId: response.fileId,
        status: response.status
      })

      // If status is already 'uploaded', we're done
      if (response.status === 'uploaded') {
        this.setUploadProgress(1)
        this.setUploadedFileId(response.fileId)

        this.logger.info('Contract upload completed immediately', {
          fileId: response.fileId,
          size: response.size
        })

        // Don't reset form or navigate - wait for user to click "Go to Contracts"
        return response.fileId
      }

      // If status is 'in_progress', connect to SSE for progress tracking
      if (response.status === 'in_progress') {
        // Set up SSE progress tracker
        this.sseTracker = new SSEProgressTracker({
          progressEndpoint: `/contracts/${response.fileId}/upload/progress`,
          callbacks: {
            onConnected: () => {
              this.logger.info('SSE connection established for upload progress')
            },
            onProgress: (progress, data) => {
              this.setUploadProgress(progress)
              this.logger.debug('Upload progress', {
                progress: Math.round(progress * 100),
                receivedBytes: data.receivedBytes,
                totalBytes: data.totalBytes
              })
            },
            onComplete: data => {
              this.setUploadProgress(1)
              this.setUploadedFileId(response.fileId)
              this.logger.info('Contract upload completed', {
                fileId: response.fileId,
                size: data.size
              })
            },
            onError: error => {
              this.logger.error('SSE error during upload', { error })
              // SSE error occurred - upload was accepted but final status unknown
              // Clear fileId since we can't confirm success
              this.setUploadedFileId(null)
              // Set error state so UI can inform the user
              this.setUploadError(
                error instanceof Error
                  ? error
                  : new Error('Failed to track upload progress')
              )
            }
          },
          logger: this.logger,
          // 60 second timeout for upload progress tracking
          // This tracks only the file upload to storage, not the full contract processing
          // Most uploads should complete in seconds; if it takes longer than 1 minute,
          // likely indicates a network issue the user should be informed about
          timeoutMs: 60000
        })

        // Start tracking progress
        this.sseTracker.start()

        // Wait for completion or timeout
        try {
          const completed = await this.sseTracker.waitForCompletion()

          if (!completed) {
            this.logger.warn(
              'Upload progress tracking timed out; upload status is unknown'
            )
            // Clear fileId since we can't confirm success
            this.setUploadedFileId(null)
            // Do not assume success when progress tracking times out
            throw new Error(
              'Upload progress tracking timed out before completion was confirmed'
            )
          }
        } catch (error) {
          // Check if this was a cancellation error (user closed modal/navigated away)
          if (
            error instanceof Error &&
            error.message === 'Progress tracking was cancelled'
          ) {
            this.logger.info('Upload progress tracking was cancelled by user')
            // Don't treat cancellation as an error - just return the fileId
            // The upload may still complete on the backend
            return response.fileId
          }
          // Re-throw other errors
          throw error
        }
      }

      // Don't reset form or navigate - wait for user to click "Go to Contracts"
      // Keep isUploading=true so modal stays open
      return response.fileId
    } catch (error) {
      this.logger.error('Failed to upload contract', { error })
      // Clear fileId since upload failed
      this.setUploadedFileId(null)
      this.setUploadError(
        error instanceof Error ? error : new Error('Unknown error')
      )
      // Close modal on error
      this.setIsUploading(false)
      throw error
    } finally {
      // Clean up SSE tracker but keep modal open on success
      if (this.sseTracker) {
        this.sseTracker.close()
        this.sseTracker = null
      }
    }
  }

  /**
   * Cancel ongoing upload
   */
  @action
  cancelUpload(): void {
    this.setIsUploading(false)
    this.setUploadProgress(0)
    this.setUploadedFileId(null)
    this.setUploadError(null)
    if (this.sseTracker) {
      this.sseTracker.close()
      this.sseTracker = null
    }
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
