import type { RootStore } from '@/src-onboarding/stores/RootStore'
import type { Endpoint } from '@/src-onboarding/types/endpoints'

export class ProductSetupRequestError extends Error {
  readonly status: number

  constructor(status: number, endpoint: Endpoint) {
    super(`Request failed (${status}) for ${endpoint}`)
    this.status = status
  }
}

/**
 * Base store for onboarding-specific stores.
 */
export class BaseStore {
  public rootStore: RootStore

  /**
   * Creates a new onboarding base store.
   */
  constructor(rootStore: RootStore) {
    this.rootStore = rootStore
  }

  /**
   * Returns the onboarding environment.
   */
  get environment() {
    return this.rootStore.environment
  }

  /**
   * Returns all onboarding stores.
   */
  get stores() {
    return this.rootStore.stores
  }

  /**
   * Returns the onboarding logger.
   */
  get logger() {
    return this.rootStore.environment.logger
  }

  /**
   * Returns typed translation helper.
   */
  get t() {
    return this.rootStore.environment.i18n.i18nHelpers.t
  }
}
