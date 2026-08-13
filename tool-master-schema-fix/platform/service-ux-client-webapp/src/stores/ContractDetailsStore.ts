import { action, computed, makeObservable, observable } from 'mobx'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ContractDetailsEntity } from '@/src/entities/ContractDetailsEntity'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import { BaseStore } from '@/src/stores/BaseStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { ValidRoutePath } from '@/src/types/router'

export interface ContractDetailsTab {
  labelKey: TranslationKeysWithoutInterpolations
  route: ValidRoutePath
  isDisabled?: boolean
}

/** All possible tabs with their configuration */
const ALL_TABS: ContractDetailsTab[] = [
  {
    labelKey: 'routes.truePay.contractDetails.contractId.standardCharges.title',
    route: '/true-pay/contract-details/$contractId/standard-charges'
  },
  {
    labelKey: 'routes.truePay.contractDetails.contractId.provisions.title',
    route: '/true-pay/contract-details/$contractId/provisions'
  },
  {
    labelKey: 'routes.truePay.contractDetails.contractId.modifiers.title',
    route: '/true-pay/contract-details/$contractId/modifiers'
  }
] as const

/**
 * Store for managing contract details state
 * Each instance is tied to a specific contract ID
 */
export class ContractDetailsStore extends BaseStore {
  private readonly _contractId: string
  @observable private $contractDetails: ContractDetailsEntity | null = null
  @observable private $isPollingStatus: boolean = false
  private _statusPollingIntervalId: NodeJS.Timeout | null = null
  private readonly _statusPollingIntervalMs: number = 3000 // Poll every 3 seconds
  private _statusPollingSubscribers: Set<string> = new Set()

  /**
   * LoaderStore for managing general information loading state
   */
  public readonly loader = new LoaderStore(this.rootStore)

  /**
   * Constructs a new ContractDetailsStore instance for a specific contract
   */
  constructor(rootStore: RootStore, contractId: string) {
    super(rootStore, null)
    this._contractId = contractId
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Subscribes to status polling
   * Returns a cleanup function to unsubscribe
   * Polling starts automatically when first subscriber is added
   * Polling stops automatically when last subscriber is removed
   */
  subscribeToStatusPolling(): () => void {
    const subscriberId = crypto.randomUUID()
    this._statusPollingSubscribers.add(subscriberId)

    // Start polling (will be no-op if already started)
    this._startStatusPolling()

    // Return cleanup function
    return () => {
      this._statusPollingSubscribers.delete(subscriberId)

      // Stop polling if this was the last subscriber
      if (this._statusPollingSubscribers.size === 0) {
        this._stopStatusPolling()
      }
    }
  }

  /**
   * Cleanup method to dispose of resources
   * Clears all subscribers and stops any active polling
   */
  dispose(): void {
    // Clear all polling subscribers
    this._statusPollingSubscribers.clear()

    // Stop any active polling
    this._stopStatusPolling()
  }

  /**
   * Loads contract details for this contract
   */
  async loadContractDetails(): Promise<void> {
    this.loader.setIsLoading(true)

    try {
      const response =
        await this.environment.contractsRestService.getContractDetails({
          id: this._contractId
        })

      const contractDetailsEntity = new ContractDetailsEntity(response)
      this._setContractDetails(contractDetailsEntity)
    } catch (error) {
      this.loader.setError(error)
    } finally {
      this.loader.setIsLoading(false)
    }
  }

  /**
   * Gets the active tab based on the current path
   */
  getActiveTab(currentPath: string, contractId: string): ValidRoutePath {
    const matchingTab = this.tabs.find(tab => {
      const tabPath = tab.route.replace('$contractId', contractId)

      return currentPath === tabPath || currentPath.startsWith(`${tabPath}/`)
    })

    return matchingTab?.route ?? this.tabs[0]?.route ?? ALL_TABS[0].route
  }

  /**
   * Updates contract details directly from a contract mutation response (e.g.
   * activate/deactivate/edit), avoiding a redundant details refetch.
   */
  @action
  applyUpdatedContract(contract: ContractDomain.Contract): void {
    this._setContractDetails(new ContractDetailsEntity(contract))
  }

  /**
   * Activates the contract
   * Changes the contract status to 'active'
   */
  @action
  async activateContract(): Promise<void> {
    if (!this.$contractDetails) {
      throw new Error('Cannot activate contract: contract details not loaded')
    }

    try {
      const updatedContract =
        await this.environment.contractsRestService.activateContract(
          this._contractId
        )

      this.applyUpdatedContract(updatedContract)
    } catch (error) {
      this.logger.error({
        message: 'Failed to activate contract',
        metadata: {
          contractId: this._contractId,
          error: error instanceof Error ? error.message : String(error)
        }
      })
      throw error
    }
  }

  /**
   * Deactivates the contract
   * Changes the contract status to 'inactive'
   */
  @action
  async deactivateContract(): Promise<void> {
    if (!this.$contractDetails) {
      throw new Error('Cannot deactivate contract: contract details not loaded')
    }

    try {
      const updatedContract =
        await this.environment.contractsRestService.deactivateContract(
          this._contractId
        )

      this.applyUpdatedContract(updatedContract)
    } catch (error) {
      this.logger.error({
        message: 'Failed to deactivate contract',
        metadata: {
          contractId: this._contractId,
          error: error instanceof Error ? error.message : String(error)
        }
      })
      throw error
    }
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the current contract ID
   */
  @computed
  get contractId(): string {
    return this._contractId
  }

  /**
   * Gets the contract details entity
   */
  @computed
  get contractDetails(): ContractDetailsEntity | null {
    return this.$contractDetails
  }

  /**
   * Determines if the contract is currently being processed
   */
  @computed
  get isContractProcessing(): boolean {
    return this.$contractDetails?.isProcessing ?? false
  }

  /**
   * Determines if the contract is currently uploading
   */
  @computed
  get isContractUploading(): boolean {
    return this.$contractDetails?.isUploading ?? false
  }

  /**
   * Determines if the contract is currently being processed or uploaded
   */
  @computed
  get isContractProcessingOrUploading(): boolean {
    return this.isContractProcessing || this.isContractUploading
  }

  /**
   * Determines if the store is currently polling for status changes
   */
  @computed
  get isPollingStatus(): boolean {
    return this.$isPollingStatus
  }

  /**
   * Gets the available tabs with access control and disabled state
   */
  @computed
  get tabs(): ContractDetailsTab[] {
    return ALL_TABS.filter(tab =>
      this.stores.rbacStore.userCanAccessRoute(tab.route)
    ).map(tab => ({
      ...tab,
      isDisabled: this.isContractProcessingOrUploading
    }))
  }

  /**
   * Determines if the activate contract button should be shown
   * Button is only visible when contract is in draft or inactive status
   */
  @computed
  get shouldShowActivateButton(): boolean {
    if (!this.$contractDetails) return false
    return this.$contractDetails.allow('activate')
  }

  /**
   * Determines if navigation to the upload page is required
   * Returns true when contract details are loaded and need upload/reupload
   */
  @computed
  get shouldNavigateToUpload(): boolean {
    return this.$contractDetails?.needsUpload ?? false
  }

  /**
   * Private Methods
   */

  /**
   * Sets the contract details entity
   */
  @action
  private _setContractDetails(
    contractDetails: ContractDetailsEntity | null
  ): void {
    this.$contractDetails = contractDetails
  }

  /**
   * Sets the polling state
   */
  @action
  private _setIsPollingStatus(isPolling: boolean): void {
    this.$isPollingStatus = isPolling
  }

  /**
   * Starts the polling interval
   */
  private _startStatusPolling(): void {
    // Don't start if already polling
    if (this.$isPollingStatus) {
      return
    }

    this._setIsPollingStatus(true)

    this.logger.info({
      message: 'Starting contract status polling',
      metadata: {
        contractId: this._contractId,
        intervalMs: this._statusPollingIntervalMs,
        subscriberCount: this._statusPollingSubscribers.size
      }
    })

    // Start the polling interval
    this._statusPollingIntervalId = setInterval(() => {
      this._pollContractStatus()
    }, this._statusPollingIntervalMs)
  }

  /**
   * Stops the polling interval
   */
  private _stopStatusPolling(): void {
    if (!this.$isPollingStatus) {
      return
    }

    this.logger.info({
      message: 'Stopping contract status polling',
      metadata: {
        contractId: this._contractId,
        subscriberCount: this._statusPollingSubscribers.size
      }
    })

    if (this._statusPollingIntervalId) {
      clearInterval(this._statusPollingIntervalId)
      this._statusPollingIntervalId = null
    }

    this._setIsPollingStatus(false)
  }

  /**
   * Polls the server for contract status updates
   */
  private async _pollContractStatus(): Promise<void> {
    try {
      const response =
        await this.environment.contractsRestService.getContractDetails({
          id: this._contractId
        })

      const contractDetailsEntity = new ContractDetailsEntity(response)
      const previousStatus = this.$contractDetails?.status
      const newStatus = contractDetailsEntity.status

      // Update contract details
      this._setContractDetails(contractDetailsEntity)

      // Log status changes for observability
      if (previousStatus !== newStatus) {
        this.logger.info({
          message: 'Contract status changed during polling',
          metadata: {
            contractId: this._contractId,
            previousStatus,
            newStatus,
            subscriberCount: this._statusPollingSubscribers.size
          }
        })
      }
    } catch (error) {
      this.logger.error({
        message: 'Failed to poll contract status',
        metadata: {
          contractId: this._contractId,
          error: error instanceof Error ? error.message : String(error)
        }
      })
      // Don't stop polling on error - continue trying
    }
  }
}
