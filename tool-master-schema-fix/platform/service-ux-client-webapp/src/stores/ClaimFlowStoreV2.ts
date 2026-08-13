import { makeObservable } from 'mobx'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Store for Claim Flow v2 page state.
 * Placeholder — observable state and actions will be added during feature implementation.
 */
export class ClaimFlowStoreV2 extends BaseStore {
  /**
   * Constructs a new ClaimFlowStoreV2 instance
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Computed Properties
   */

  /**
   * Actions
   */

  /**
   * Private Methods
   */

  /**
   * Static Methods
   */
}
