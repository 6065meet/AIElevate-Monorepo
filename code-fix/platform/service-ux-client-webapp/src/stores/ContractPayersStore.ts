import { action, computed, makeObservable, observable } from 'mobx'
import { BaseStore } from '@/src/stores/BaseStore'
import { contractsKeys } from '@/src/stores/ContractsStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { ContractDomainLocal } from '@/src/validators/domains/Contract'

/**
 * Store for managing contract payers data
 * This store is responsible for loading and exposing the list of payers
 * that can be used across multiple screens (contract creation, filtering, etc.)
 */
export class ContractPayersStore extends BaseStore {
  @observable private $isLoading = false
  @observable private $hasLoaded = false
  @observable private $error: Error | null = null

  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Get payers list from TanStack Query cache
   * The data is fetched and cached by TanStack Query on first access
   */
  @computed
  get payers(): ContractDomainLocal.Payer[] {
    const data =
      this.rootStore.environment.queryClient.getQueryData<ContractDomainLocal.PayersGetResponse>(
        contractsKeys.payers({})
      )

    return data ?? []
  }

  @computed
  get isLoading(): boolean {
    return this.$isLoading
  }

  @computed
  get hasLoaded(): boolean {
    return this.$hasLoaded
  }

  @computed
  get error(): Error | null {
    return this.$error
  }

  @action
  private _setIsLoading(value: boolean): void {
    this.$isLoading = value
  }

  @action
  private _setHasLoaded(value: boolean): void {
    this.$hasLoaded = value
  }

  @action
  private _setError(error: Error | null): void {
    this.$error = error
  }

  /**
   * Load payers from API using TanStack Query for caching
   * This method ensures that multiple calls to get payers will use the same cached response
   * @param forceReload - If true, forces a reload even if data is already loaded (default: false)
   */
  @action
  async load(forceReload = false): Promise<void> {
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
      await this.rootStore.environment.queryClient.fetchQuery({
        queryKey: contractsKeys.payers({}),
        queryFn: async (): Promise<ContractDomainLocal.PayersGetResponse> => {
          return await this.rootStore.environment.contractsRestService.getPayers(
            {}
          )
        },
        staleTime: 1000 * 60 * 5, // 5 minutes - consider data fresh for 5 minutes
        gcTime: 1000 * 60 * 30 // 30 minutes - keep in cache for 30 minutes
      })
      this._setHasLoaded(true)
    } catch (error) {
      const errorObj = error instanceof Error ? error : new Error(String(error))
      this._setError(errorObj)
      this.logger.error('Failed to load payers', { error: errorObj })
      throw errorObj
    } finally {
      this._setIsLoading(false)
    }
  }
}
