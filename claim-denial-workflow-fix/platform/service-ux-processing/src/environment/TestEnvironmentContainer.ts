import type { PartialDeep } from '@/library-common-resources/types/helpers'
import { deepMerge } from '@/library-common-resources/utils/mergers/deepMerge'
import { type AppConfig, appConfig } from '@/src/config'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import type { IBaseEnvironment, IEnvironment } from '@/src/environment/types'
import {
  createProxyWithSpies,
  type ProxyWithSpies
} from '@/src/lib/createProxyWithSpies'
import type { FetchClient } from '@/src/lib/FetchClient'
import { MockedFetchClient } from '@/src/lib/FetchClient/MockedFetchClient'
import type { FetchClientInstance } from '@/src/lib/FetchClient/types'
import { createLogger } from '@/src/lib/logger'
import { DataService } from '@/src/services/DataService'

/**
 * Test container for environment-aware instances.
 */
export class TestEnvironmentContainer implements EnvironmentContainer {
  public appConfig: AppConfig
  public logger: ReturnType<typeof createLogger>
  public fetchClient: FetchClientInstance

  // Services
  public dataService: DataService

  public spies: {
    logger: ProxyWithSpies<ReturnType<typeof createLogger>>
    fetchClient: ProxyWithSpies<FetchClient>

    // Services
    dataService: ProxyWithSpies<DataService>
  }

  constructor(baseEnvironment?: Partial<IBaseEnvironment>) {
    const proxies = this.createProxies(baseEnvironment)

    this.appConfig = baseEnvironment?.appConfig || appConfig
    this.logger = proxies.logger.proxy
    this.fetchClient = proxies.fetchClient.proxy

    // Initialize Services
    this.dataService = proxies.dataService.proxy

    this.spies = {
      logger: proxies.logger.spies,
      fetchClient: proxies.fetchClient.spies,

      // Services
      dataService: proxies.dataService.spies
    }
  }

  private createProxies(baseEnvironment?: Partial<IBaseEnvironment>) {
    return {
      appConfig: createProxyWithSpies(baseEnvironment?.appConfig || appConfig),
      logger: createProxyWithSpies(baseEnvironment?.logger || createLogger()),
      fetchClient: createProxyWithSpies(
        baseEnvironment?.fetchClient || new MockedFetchClient()
      ),

      // Services
      dataService: createProxyWithSpies(
        baseEnvironment?.dataService || new DataService(this)
      )
    }
  }

  getBaseEnvironment(): IBaseEnvironment {
    return {
      logger: this.logger,
      appConfig: this.appConfig,
      fetchClient: this.fetchClient,

      // Services
      dataService: this.dataService
    }
  }

  /**
   * Post-initialization.
   * Nothing for the test environment.
   */
  async init() {
    return this
  }

  /**
   * Set optional app config overrides.
   */
  setAppConfig(appConfig: PartialDeep<AppConfig>): this {
    this.appConfig = deepMerge([this.appConfig, appConfig])
    return this
  }

  /**
   * Return the full environment.
   */
  getEnvironment(): IEnvironment {
    return this.getBaseEnvironment()
  }

  /**
   * Mock clear all spies.
   */
  mockClear() {
    Object.values(this.spies).forEach(spy => {
      if ('mockClear' in spy && typeof spy.mockClear === 'function') {
        spy.mockClear()
        return
      }
    })
  }
}
