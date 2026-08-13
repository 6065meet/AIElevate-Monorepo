import { action, computed, makeObservable, observable } from 'mobx'
import { ContractDetailsEntity } from '@/src/entities/ContractDetailsEntity'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import { ROUTES } from '@/src/routes/config/routeConstants'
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
    route: ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES
  },
  {
    labelKey:
      'routes.truePay.contractDetails.contractId.contractProvisions.title',
    route: ROUTES.TRUE_PAY_CONTRACT_PROVISIONS
  },
  {
    labelKey: 'routes.truePay.contractDetails.contractId.modifiers.title',
    route: ROUTES.TRUE_PAY_CONTRACT_MODIFIERS
  }
] as const

/**
 * Store for managing contract details state
 * Each instance is tied to a specific contract ID
 */
export class ContractDetailsStore extends BaseStore {
  private readonly $contractId: string
  @observable private $contractDetails: ContractDetailsEntity | null = null

  /**
   * LoaderStore for managing general information loading state
   */
  public readonly loader = new LoaderStore(this.rootStore)

  /**
   * Constructs a new ContractDetailsStore instance for a specific contract
   */
  constructor(rootStore: RootStore, contractId: string) {
    super(rootStore, null)
    this.$contractId = contractId
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Loads contract details for this contract
   * If the contract is in draft status and doesn't have a file, redirects to the create/upload page
   */
  async loadContractDetails(): Promise<void> {
    this.loader.setIsLoading(true)

    try {
      const response =
        await this.environment.contractsRestService.getContractDetails({
          id: this.$contractId
        })

      const contractDetailsEntity = new ContractDetailsEntity(response)
      this._setContractDetails(contractDetailsEntity)

      // If contract needs upload/reupload, redirect to create/upload page
      const needsUploadStatuses: ContractDetailsEntity['status'][] = [
        'created',
        'uploading-error',
        'processing-error'
      ]

      if (needsUploadStatuses.includes(contractDetailsEntity.status)) {
        this.logger.warn({
          message: 'Contract needs upload/reupload, redirecting to upload page',
          metadata: {
            contractId: this.$contractId,
            status: contractDetailsEntity.status
          }
        })

        this.ui.navigate({
          to: ROUTES.TRUE_PAY_CREATE_CONTRACT_WITH_ID,
          params: { contractId: this.$contractId },
          replace: true
        })
      }

      this.loader.setIsLoading(false)
    } catch (error) {
      this.loader.setError(
        error instanceof Error ? error : new Error(String(error))
      )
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
          this.$contractId
        )

      // Update the local state with the new contract status
      const updatedEntity = new ContractDetailsEntity(updatedContract)
      this._setContractDetails(updatedEntity)
    } catch (error) {
      this.logger.error({
        message: 'Failed to activate contract',
        metadata: {
          contractId: this.$contractId,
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
          this.$contractId
        )

      // Update the local state with the new contract status
      const updatedEntity = new ContractDetailsEntity(updatedContract)
      this._setContractDetails(updatedEntity)
    } catch (error) {
      this.logger.error({
        message: 'Failed to deactivate contract',
        metadata: {
          contractId: this.$contractId,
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
    return this.$contractId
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
}
