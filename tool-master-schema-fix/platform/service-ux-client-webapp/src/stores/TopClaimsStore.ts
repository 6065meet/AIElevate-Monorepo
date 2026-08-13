import { action, computed, makeObservable, observable } from 'mobx'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { TopClaimEntity } from '@/src/entities/TopClaimEntity'
import { BaseStore } from '@/src/stores/BaseStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'

export interface TopClaimsRequest {
  organizationIds: string[]
  topN: number
  codeType: string
  code: string
  payerId?: string
  payerName?: string
}

/**
 * Store for managing top claims data related to standard charges.
 * Fetches and caches top N claims for a given code/payer combination.
 */
export class TopClaimsStore extends BaseStore {
  @observable private $claims: TopClaimEntity[] = []
  @observable private $currentRequest: TopClaimsRequest | null = null

  /**
   * LoaderStore for managing loading state
   */
  public readonly loader = new LoaderStore(this.rootStore)

  /**
   * Constructor
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Fetch top claims from the API
   */
  async fetchTopClaims(request: TopClaimsRequest): Promise<void> {
    this.loader.setIsLoading(true)
    this._setCurrentRequest(request)

    try {
      const response =
        await this.environment.contractsRestService.getTopClaims(request)

      const entities = response.docs.map(
        (claim: ClaimDomain.ClaimSummary) => new TopClaimEntity(claim)
      )

      this._setClaims(entities)
      this.loader.setIsLoading(false)
    } catch (error) {
      this.logger.error('Failed to fetch top claims', error)
      this.loader.setError(error)
    }
  }

  /**
   * Computed Properties
   */

  /**
   * Get the list of top claim entities
   */
  @computed
  get claims(): TopClaimEntity[] {
    return this.$claims
  }

  /**
   * Get the current request parameters
   */
  @computed
  get currentRequest(): TopClaimsRequest | null {
    return this.$currentRequest
  }

  /**
   * Check if we have data loaded
   */
  @computed
  get hasData(): boolean {
    return this.$claims.length > 0
  }

  /**
   * Actions
   */

  /**
   * Clear the claims data
   */
  @action
  clear(): void {
    this.$claims = []
    this.$currentRequest = null
    this.loader.setIsLoading(false)
    this.loader.setError(null)
  }

  /**
   * Private Methods
   */

  @action
  private _setClaims(claims: TopClaimEntity[]): void {
    this.$claims = claims
  }

  @action
  private _setCurrentRequest(request: TopClaimsRequest): void {
    this.$currentRequest = request
  }
}
