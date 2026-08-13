import type { AppConfig, EsIndex } from '@/src/config'

export type EsIndicesSuffixes = Partial<Record<EsIndex, string>>

/**
 * Configuration class wrapping application configuration for dynamic ES index names
 * and other environment-specific settings.
 */
export class ConfigEntity {
  private _appConfig: AppConfig
  private _esIndicesSuffixes: EsIndicesSuffixes

  constructor(appConfig: AppConfig, esIndicesSuffixes: EsIndicesSuffixes) {
    this._appConfig = appConfig
    this._esIndicesSuffixes = esIndicesSuffixes
  }

  /**
   * Retrieves the ES index name, applying suffixes for defined indices if applicable.
   */
  getEsIndex(esIndex: EsIndex): string {
    const baseIndexName = this._getEsIndexValue(esIndex)

    const suffix = this._esIndicesSuffixes[esIndex] ?? ''

    if (!suffix) {
      return baseIndexName
    }

    const normalizedSuffix = suffix.startsWith('_') ? suffix : `_${suffix}`

    return `${baseIndexName}${normalizedSuffix}`
  }

  /**
   * Returns the raw application configuration.
   */
  get rawConfig(): AppConfig {
    return this._appConfig
  }

  /**
   * PRIVATE
   */

  /**
   * Retrieves the ES index value from environment variables if defined, or defaults.
   * Environment variable format: {ES_INDEX_NAME}_INDEX
   */
  private _getEsIndexValue(esIndex: EsIndex): string {
    return process.env[`${esIndex.toUpperCase()}_INDEX`] || esIndex
  }
}
