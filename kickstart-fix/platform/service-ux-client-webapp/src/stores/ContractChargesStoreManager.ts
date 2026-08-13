import { action, makeObservable, observable } from 'mobx'
import { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Manager for ContractChargesStore instances
 * Maintains a cache of store instances per contract ID to prevent state spillover
 */
export class ContractChargesStoreManager {
  @observable private stores: Map<string, ContractChargesStore> = new Map()
  private rootStore: RootStore

  constructor(rootStore: RootStore) {
    this.rootStore = rootStore
    makeObservable(this)
  }

  /**
   * Gets or creates a ContractChargesStore for the specified contract ID
   * Returns the same instance if called multiple times with the same ID
   */
  @action
  getStore(contractId: string): ContractChargesStore {
    let store = this.stores.get(contractId)

    if (!store) {
      store = new ContractChargesStore(this.rootStore, contractId)
      this.stores.set(contractId, store)
    }

    return store
  }

  /**
   * Removes a store from the cache (useful for cleanup/memory management)
   */
  @action
  removeStore(contractId: string): void {
    this.stores.delete(contractId)
  }

  /**
   * Clears all cached stores
   */
  @action
  clearAll(): void {
    this.stores.clear()
  }

  /**
   * Gets the number of cached stores
   */
  get size(): number {
    return this.stores.size
  }
}
