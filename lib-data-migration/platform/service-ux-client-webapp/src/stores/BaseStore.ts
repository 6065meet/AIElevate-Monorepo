import type { RootStore } from '@/src/stores/RootStore'

/**
 * Base store for all stores.
 */
export class BaseStore<TStoreOptions = null> {
  public rootStore: RootStore

  // store options, internal to the store
  protected _options: TStoreOptions

  constructor(rootStore: RootStore, options: TStoreOptions) {
    this.rootStore = rootStore

    this._options = {
      ...options
    }
  }

  /**
   * Shorthand to access the environment logger.
   */
  get logger() {
    return this.rootStore.environment.logger
  }

  /**
   * Shorthand to access the typed t function
   */
  get t() {
    return this.rootStore.i18nHelpers.t
  }
  /**
   * Shorthand to access the pluralized typed t function
   */
  get tPlural() {
    return this.rootStore.i18nHelpers.tPlural
  }

  /**
   * Shorthand to access the i18n exists function
   */
  get tExists() {
    return this.rootStore.i18nHelpers.exists
  }

  /**
   * Set some options to the store.
   */
  setOptions(options: Partial<TStoreOptions>): this {
    this._options = {
      ...this._options,
      ...options
    }

    return this
  }
}
