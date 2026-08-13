import { action, makeObservable, observable } from 'mobx'
import { EmailDigestReportsStore } from '@/src/stores/EmailDigestReportsStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Manager for EmailDigestReportsStore instances.
 * Caches one store per scheduler ID so state is not lost on re-renders.
 */
export class EmailDigestReportsStoreManager {
  @observable private stores: Map<string, EmailDigestReportsStore> = new Map()
  private rootStore: RootStore

  constructor(rootStore: RootStore) {
    this.rootStore = rootStore
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Returns the cached store for the given scheduler ID, creating one if absent
   */
  @action
  getStore(schedulerId: string): EmailDigestReportsStore {
    let store = this.stores.get(schedulerId)

    if (!store) {
      store = new EmailDigestReportsStore(this.rootStore, schedulerId)
      this.stores.set(schedulerId, store)
    }

    return store
  }

  /**
   * Removes the cached store for the given scheduler ID
   */
  @action
  removeStore(schedulerId: string): void {
    this.stores.delete(schedulerId)
  }

  /**
   * Clears all cached stores
   */
  @action
  clearAll(): void {
    this.stores.clear()
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the number of cached store instances
   */
  get size(): number {
    return this.stores.size
  }

  /**
   * Actions
   */

  /**
   * Private Methods
   */
}
