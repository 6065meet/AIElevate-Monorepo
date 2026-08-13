import { action, computed, makeObservable, observable } from 'mobx'
import { ensureArray } from '@/library-common-resources/utils/guards'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { PayerEntity } from '@/src/entities/PayerEntity'
import { BaseStore } from '@/src/stores/BaseStore'
import { contractsKeys } from '@/src/stores/ContractsStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Store for managing contract payers data
 * This store is responsible for loading and exposing the list of payers
 * that can be used across multiple screens (contract creation, filtering, etc.)
 */
export class ContractPayersStore extends BaseStore {
  @observable private $hasLoaded = false
  @observable private $isLoading = false

  public loader = new LoaderStore(this.rootStore)

  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Get payers list from TanStack Query cache as PayerEntity instances
   * The data is fetched and cached by TanStack Query on first access
   * Automatically triggers loading if data hasn't been loaded yet
   */
  @computed
  get payers(): PayerEntity[] {
    // Trigger load if not already loaded or loading
    // Use internal flag to avoid reactive dependency cycle with loader
    if (!this.$hasLoaded && !this.$isLoading) {
      // Use void to explicitly ignore the promise - loading happens in background
      void this._load(false)
    }

    const results =
      this.environment.queryClient.getQueryData<ContractDomain.PayersGetResponse>(
        contractsKeys.payers()
      )

    // Map raw payer data to PayerEntity instances (extract docs from paginated response)
    return ensureArray(results?.data).map(payer => new PayerEntity(payer))
  }

  @computed
  get hasLoaded(): boolean {
    return this.$hasLoaded
  }

  /**
   * Get a distinct list of parent payers from all loaded payers
   */
  @computed
  get distinctParentPayers() {
    return PayerEntity.getDistinctParentPayers(this.payers)
  }

  @action
  private _setIsLoading(value: boolean): void {
    this.$isLoading = value
    this.loader.setIsLoading(value)
  }

  @action
  private _setHasLoaded(value: boolean): void {
    this.$hasLoaded = value
  }

  @action
  private _setError(error: Error | null): void {
    this.loader.setError(error)
  }

  /**
   * Load payers from API using TanStack Query for caching
   * This method ensures that multiple calls to get payers will use the same cached response
   * @param forceReload - If true, forces a reload even if data is already loaded (default: false)
   */
  @action
  private async _load(forceReload = false): Promise<void> {
    // Don't reload if already loading
    if (this.$isLoading) {
      return
    }

    // Don't reload if data has already been loaded unless forceReload is true
    if (!forceReload && this.$hasLoaded) {
      return
    }

    this._setIsLoading(true)
    this._setError(null)

    try {
      await this.environment.queryClient.fetchQuery({
        queryKey: contractsKeys.payers(),
        queryFn: async (): Promise<ContractDomain.PayersGetResponse> => {
          return await this.environment.contractsRestService.getPayers()
        },
        staleTime: 1000 * 60 * 5, // 5 minutes - consider data fresh for 5 minutes
        gcTime: 1000 * 60 * 30 // 30 minutes - keep in cache for 30 minutes
      })
      this._setHasLoaded(true)
    } catch (error) {
      const errorObj = error instanceof Error ? error : new Error(String(error))
      this._setError(errorObj)
      this.logger.error('Failed to load payers', { error: errorObj })
      // Don't throw - just set error state
    } finally {
      this._setIsLoading(false)
    }
  }
}
