import { action, makeObservable, observable } from 'mobx'
import { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Manager for ContractChargesStore instances
 * Maintains a cache of store instances per contract ID to prevent state spillover
 */
export class ContractChargesStoreManager {
  @observable private _stores: Map<string, ContractChargesStore> = new Map()
  private _rootStore: RootStore

  constructor(rootStore: RootStore) {
    this._rootStore = rootStore
    makeObservable(this)
  }

  /**
   * Public API Methods
   */

  /**
   * Gets or creates a ContractChargesStore for the specified contract ID
   */
  @action
  getStore(contractId: string): ContractChargesStore {
    let store = this._stores.get(contractId)

    if (!store) {
      store = new ContractChargesStore(this._rootStore, contractId)
      this._stores.set(contractId, store)
    }

    return store
  }

  /**
   * Removes a store from the cache (useful for cleanup/memory management)
   */
  @action
  removeStore(contractId: string): void {
    this._stores.delete(contractId)
  }

  /**
   * Clears all cached stores
   */
  @action
  clearAll(): void {
    this._stores.clear()
  }

  /**
   * Gets the number of cached stores
   */
  get size(): number {
    return this._stores.size
  }
}
