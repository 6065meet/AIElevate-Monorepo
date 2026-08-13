import { BaseStore } from '@/src/stores/BaseStore'
import type { ClaimFlowClaimDetailsRouteStore } from '@/src/stores/ClaimFlowClaimDetailsRouteStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Store for the claim-details "details" tab content.
 */
export class ClaimFlowClaimDetailsDetailsTabStore extends BaseStore {
  public readonly loader = new LoaderStore(this.rootStore)

  private readonly _claimDetailsRouteStore: ClaimFlowClaimDetailsRouteStore

  constructor(
    rootStore: RootStore,
    claimDetailsRouteStore: ClaimFlowClaimDetailsRouteStore
  ) {
    super(rootStore, null)

    this._claimDetailsRouteStore = claimDetailsRouteStore
  }

  /**
   * Public Methods
   */

  /**
   * Loads the details-tab content for the given claim, tracking progress and
   * errors on the tab loader.
   */
  async loadTab(claimId: string): Promise<void> {
    if (!claimId) {
      this.loader.reset()
      return
    }

    if (
      this._claimDetailsRouteStore.claim?.id === claimId &&
      !this._claimDetailsRouteStore.hasClaimLoadError
    ) {
      this.loader.reset()
      return
    }

    this.loader.setIsLoading(true)

    try {
      await this._claimDetailsRouteStore.loadClaimDetails(claimId)

      if (this._claimDetailsRouteStore.hasClaimLoadError) {
        this.loader.setError(new Error('Failed to load claim details'))
      }
    } catch (error) {
      this.loader.setError(error)
    } finally {
      this.loader.setIsLoading(false)
    }
  }
}
