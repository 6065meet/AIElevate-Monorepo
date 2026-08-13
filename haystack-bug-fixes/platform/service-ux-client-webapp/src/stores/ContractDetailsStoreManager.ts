import { action, makeObservable, observable } from 'mobx'
import { ContractDetailsStore } from '@/src/stores/ContractDetailsStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Manager for ContractDetailsStore instances
 * Maintains a cache of store instances per contract ID to prevent state spillover
 */
export class ContractDetailsStoreManager {
  @observable private stores: Map<string, ContractDetailsStore> = new Map()
  private rootStore: RootStore

  constructor(rootStore: RootStore) {
    this.rootStore = rootStore
    makeObservable(this)
  }

  /**
   * Gets or creates a ContractDetailsStore for the specified contract ID
   * Returns the same instance if called multiple times with the same ID
   */
  @action
  getStore(contractId: string): ContractDetailsStore {
    let store = this.stores.get(contractId)

    if (!store) {
      store = new ContractDetailsStore(this.rootStore, contractId)
      this.stores.set(contractId, store)
    }

    return store
  }

  /**
   * Removes a store from the cache (useful for cleanup/memory management)
   */
  @action
  removeStore(contractId: string): void {
    const store = this.stores.get(contractId)
    if (store) {
      store.dispose()
    }
    this.stores.delete(contractId)
  }

  /**
   * Clears all cached stores
   */
  @action
  clearAll(): void {
    this.stores.forEach(store => store.dispose())
    this.stores.clear()
  }

  /**
   * Gets the number of cached stores
   */
  get size(): number {
    return this.stores.size
  }
}
