import type { AppConfig, EsIndex } from '@/src/config'

type EsIndicesSuffixes = Partial<Record<EsIndex, string>>

/**
 * ConfigEntity manages ES index name resolution with environment variable overrides.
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
   * Get base ES index name with environment variable override
   */
  private _getEsIndexValue(esIndex: EsIndex): string {
    return process.env[`${esIndex.toUpperCase()}_INDEX`] || esIndex
  }
}
