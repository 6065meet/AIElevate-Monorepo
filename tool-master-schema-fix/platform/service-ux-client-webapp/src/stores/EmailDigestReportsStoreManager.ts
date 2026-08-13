import { action, makeObservable, observable } from 'mobx'
import { EmailDigestReportsStore } from '@/src/stores/EmailDigestReportsStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Manager for EmailDigestReportsStore instances.
 * Caches one store per scheduler ID so state is not lost on re-renders.
 */
export class EmailDigestReportsStoreManager {
  @observable private _stores: Map<string, EmailDigestReportsStore> = new Map()
  private _rootStore: RootStore

  constructor(rootStore: RootStore) {
    this._rootStore = rootStore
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
    let store = this._stores.get(schedulerId)

    if (!store) {
      store = new EmailDigestReportsStore(this._rootStore, schedulerId)
      this._stores.set(schedulerId, store)
    }

    return store
  }

  /**
   * Removes the cached store for the given scheduler ID
   */
  @action
  removeStore(schedulerId: string): void {
    this._stores.delete(schedulerId)
  }

  /**
   * Clears all cached stores
   */
  @action
  clearAll(): void {
    this._stores.clear()
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the number of cached store instances
   */
  get size(): number {
    return this._stores.size
  }

  /**
   * Actions
   */

  /**
   * Private Methods
   */
}
