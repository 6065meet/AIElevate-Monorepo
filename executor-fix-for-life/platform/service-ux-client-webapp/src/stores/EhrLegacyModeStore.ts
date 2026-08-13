import { action, computed, makeObservable, observable } from 'mobx'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Store for managing EHR Connection legacy mode state
 *
 * This store determines whether to use the legacy or new EHR connection routes
 * based on the feature flag and the 'legacy' search parameter.
 *
 * Logic:
 * 1. If FF is disabled/missing -> always use legacy (production default)
 * 2. If FF is enabled -> use new by default, but allow overriding with 'legacy' search param
 * 3. The legacy state is sticky in memory (MobX) but resets on page reload
 */
export class EhrLegacyModeStore extends BaseStore {
  @observable private _isLegacyMode = false
  @observable private _isInitialized = false

  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Computed getter for legacy mode state
   */
  @computed
  get isLegacyMode(): boolean {
    return this._isLegacyMode
  }

  /**
   * Check if the store has been initialized with feature flag and search params
   */
  @computed
  get isInitialized(): boolean {
    return this._isInitialized
  }

  /**
   * Initialize legacy mode based on feature flag and search params
   *
   * Logic:
   * - If FF is disabled/missing -> always use legacy (regardless of current state)
   * - If FF is enabled:
   *   - If search param is explicitly true -> use legacy
   *   - If search param is explicitly false -> use new
   *   - If search param is undefined and not yet initialized -> default to new
   *   - If search param is undefined and already initialized -> keep current value (sticky)
   *
   * @param featureFlagEnabled - Whether the release-ux-ai-11210-enable-clinical-notes FF is enabled
   * @param legacySearchParam - The 'legacy' boolean from search params (optional)
   */
  @action
  initializeLegacyMode(
    featureFlagEnabled: boolean,
    legacySearchParam?: boolean
  ): void {
    // If FF is disabled/missing, always use legacy (overrides any previous state)
    if (!featureFlagEnabled) {
      this._isLegacyMode = true
      this._isInitialized = true
      this.logger.info('EhrLegacyModeStore: FF disabled, using legacy mode')
      return
    }

    // FF is enabled - handle based on search param and initialization state
    if (legacySearchParam !== undefined) {
      // Explicit value provided - use it
      this._isLegacyMode = legacySearchParam
      this._isInitialized = true
      this.logger.info(
        `EhrLegacyModeStore: Explicit param=${legacySearchParam}, mode=${this._isLegacyMode ? 'legacy' : 'new'}`
      )
    } else if (!this._isInitialized) {
      // First initialization with no explicit param - default to new
      this._isLegacyMode = false
      this._isInitialized = true
      this.logger.info('EhrLegacyModeStore: First init, defaulting to new mode')
    } else {
      // Already initialized and no explicit param - keep current value (sticky behavior)
      this.logger.info(
        `EhrLegacyModeStore: Keeping current mode=${this._isLegacyMode ? 'legacy' : 'new'} (sticky)`
      )
    }
  }

  /**
   * Reset the legacy mode state (useful for testing or manual resets)
   */
  @action
  reset(): void {
    this._isLegacyMode = false
    this._isInitialized = false
  }
}
