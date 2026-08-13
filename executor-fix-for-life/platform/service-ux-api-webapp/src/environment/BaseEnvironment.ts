import { ConfigEntity, type EsIndicesSuffixes } from '@/src/config/ConfigEntity'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Base class for environment-aware classes.
 */
export class BaseEnvironment {
  protected environmentContainer: EnvironmentContainer
  private cachedConfigEntity?: { cacheKey: string; config: ConfigEntity }

  constructor(environmentContainer: EnvironmentContainer) {
    this.environmentContainer = environmentContainer
  }

  /**
   * Returns the full environment including request-specific data.
   */
  get environment() {
    return this.environmentContainer.getEnvironment()
  }

  /**
   * Shortcut to access to the logger.
   */
  get logger() {
    return this.environment.logger
  }

  /**
   * Shortcut to access the app configuration.
   */
  get appConfig() {
    return this.environment.appConfig
  }

  /**
   * Shortcut to access the Config with dynamic ES index suffixes.
   */
  get appConfigEntity(): ConfigEntity {
    const truePayIndexSuffix =
      this.environment.launchDarklyClient.getFeatureFlagsCache(
        'debug-ux-ai-10514-true-pay-es-indices-suffix-2',
        ''
      )

    const esIndicesSuffixes: EsIndicesSuffixes = {
      truepay_contracts: truePayIndexSuffix,
      truepay_payers: truePayIndexSuffix,
      contract_provisions: truePayIndexSuffix,
      contract_modifiers: truePayIndexSuffix,
      contract_standard_charges: truePayIndexSuffix
    }

    // Generate cache key from all suffixes
    const cacheKey = JSON.stringify(esIndicesSuffixes)

    // Return cached config if suffixes haven't changed
    if (
      this.cachedConfigEntity &&
      this.cachedConfigEntity.cacheKey === cacheKey
    ) {
      return this.cachedConfigEntity.config
    }

    const config = new ConfigEntity(this.appConfig, esIndicesSuffixes)

    // Cache the new config with its key
    this.cachedConfigEntity = { cacheKey, config }

    return config
  }
}
