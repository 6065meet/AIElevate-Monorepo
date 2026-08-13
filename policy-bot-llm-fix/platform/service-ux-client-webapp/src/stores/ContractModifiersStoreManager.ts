import { action, makeObservable, observable } from 'mobx'
import { ContractModifiersStore } from '@/src/stores/ContractModifiersStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Manager for ContractModifiersStore instances
 * Maintains a cache of store instances per contract ID to prevent state spillover
 */
export class ContractModifiersStoreManager {
  @observable private stores: Map<string, ContractModifiersStore> = new Map()
  private rootStore: RootStore

  constructor(rootStore: RootStore) {
    this.rootStore = rootStore
    makeObservable(this)
  }

  /**
   * Gets or creates a ContractModifiersStore for the specified contract ID
   * Returns the same instance if called multiple times with the same ID
   */
  @action
  getStore(contractId: string): ContractModifiersStore {
    let store = this.stores.get(contractId)

    if (!store) {
      store = new ContractModifiersStore(this.rootStore, contractId)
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
