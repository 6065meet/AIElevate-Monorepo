import { type AppConfig, appConfig } from '@/src/config'
import type { IBaseEnvironment, IEnvironment } from '@/src/environment/types'
import { FetchClient } from '@/src/lib/FetchClient'
import {
  createAuthenticationErrorInterceptor,
  createBadGatewayErrorInterceptor,
  createNotFoundErrorInterceptor,
  createValidationErrorInterceptor
} from '@/src/lib/FetchClient/interceptors'
import type { FetchClientInstance } from '@/src/lib/FetchClient/types'
import { createLogger } from '@/src/lib/logger'
import { DataService } from '@/src/services/DataService'

/**
 * Container for environment-aware instances.
 */
export class EnvironmentContainer {
  public appConfig: AppConfig
  public logger: ReturnType<typeof createLogger>
  public fetchClient: FetchClientInstance

  // Services
  public dataService: DataService

  constructor(baseEnvironment?: Partial<IBaseEnvironment>) {
    // Initialize tooling
    this.appConfig = baseEnvironment?.appConfig || appConfig
    this.logger = baseEnvironment?.logger || createLogger()
    this.fetchClient =
      baseEnvironment?.fetchClient ||
      new FetchClient()
        .registerInterceptor(createValidationErrorInterceptor(this))
        .registerInterceptor(createNotFoundErrorInterceptor(this))
        .registerInterceptor(createAuthenticationErrorInterceptor(this))
        .registerInterceptor(createBadGatewayErrorInterceptor(this))

    // Initialize Services
    this.dataService = baseEnvironment?.dataService || new DataService(this)
  }

  /**
   * Returns the base environment without request-specific data.
   */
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
   * Actions post instantiations.
   * Can be different based on the environment (e.g., test vs production).
   */
  async init(): Promise<this> {
    return this
  }

  /**
   * Returns the full environment including request-specific data.
   */
  getEnvironment(): IEnvironment {
    return this.getBaseEnvironment()
  }
}
