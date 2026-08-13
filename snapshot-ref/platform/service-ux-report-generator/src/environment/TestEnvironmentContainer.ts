import type {
  FetchClient,
  FetchClientInstance
} from '@/library-common-resources/http'
import { MockedFetchClient } from '@/library-common-resources/http'
import type {
  CronLeaderElectionService,
  CronService
} from '@/library-common-resources/services'
import { type AppConfig, appConfig } from '@/src/config'
import { ConfigEntity } from '@/src/config/ConfigEntity'
import {
  createProxyWithSpies,
  type ProxyWithSpies
} from '@/src/lib/createProxyWithSpies'
import { createLogger } from '@/src/lib/logger'
import { DataService } from '@/src/services/DataService'
import { PDFGenerator } from '@/src/services/pdfGeneratorService'
import type {
  EnvironmentContainer,
  IBaseEnvironment,
  IEnvironment
} from './types'

/**
 * Test container for environment-aware instances.
 */
export class TestEnvironmentContainer implements EnvironmentContainer {
  public appConfig: AppConfig
  public appConfigEntity: ConfigEntity
  public logger: ReturnType<typeof createLogger>
  public fetchClient: FetchClientInstance

  // Services
  public pdfGeneratorService: PDFGenerator
  public dataService: DataService
  public cronLeaderElectionService: CronLeaderElectionService
  public cronService: CronService

  public spies: {
    logger: ProxyWithSpies<ReturnType<typeof createLogger>>
    fetchClient: ProxyWithSpies<FetchClient>

    // Services
    pdfGeneratorService: ProxyWithSpies<PDFGenerator>
    dataService: ProxyWithSpies<DataService>
  }

  constructor(baseEnvironment?: Partial<IBaseEnvironment>) {
    // Initialize appConfig before creating proxies so services can access it
    this.appConfig = baseEnvironment?.appConfig || appConfig

    const proxies = this.createProxies(baseEnvironment)

    this.appConfigEntity =
      baseEnvironment?.appConfigEntity || new ConfigEntity(this.appConfig, {})
    this.fetchClient = proxies.fetchClient.proxy

    this.logger = proxies.logger.proxy

    // Services
    this.pdfGeneratorService = proxies.pdfGeneratorService.proxy
    this.dataService = proxies.dataService.proxy

    // Initialize cron services (not proxied for tests)
    this.cronLeaderElectionService =
      baseEnvironment?.cronLeaderElectionService ||
      ({} as CronLeaderElectionService)
    this.cronService = baseEnvironment?.cronService || ({} as CronService)

    // Store spies for test access
    this.spies = {
      logger: proxies.logger.spies,
      fetchClient: proxies.fetchClient.spies,
      pdfGeneratorService: proxies.pdfGeneratorService.spies,
      dataService: proxies.dataService.spies
    }
  }

  private createProxies(baseEnvironment?: Partial<IBaseEnvironment>) {
    const logger = createProxyWithSpies(
      baseEnvironment?.logger || createLogger()
    )
    const fetchClient = createProxyWithSpies(
      baseEnvironment?.fetchClient || new MockedFetchClient()
    )

    const pdfGeneratorService = createProxyWithSpies(
      baseEnvironment?.pdfGeneratorService || new PDFGenerator(this)
    )

    const dataService = createProxyWithSpies(
      baseEnvironment?.dataService || new DataService(this)
    )

    return {
      logger,
      fetchClient,
      pdfGeneratorService,
      dataService
    }
  }

  getBaseEnvironment(): IBaseEnvironment {
    return {
      appConfig: this.appConfig,
      appConfigEntity: this.appConfigEntity,
      logger: this.logger,
      fetchClient: this.fetchClient,
      pdfGeneratorService: this.pdfGeneratorService,
      dataService: this.dataService,
      cronLeaderElectionService: this.cronLeaderElectionService,
      cronService: this.cronService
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
   * Shutdown cron services.
   * Nothing for the test environment.
   */
  async shutdown(): Promise<void> {
    // No-op for tests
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
    this.spies.logger.mockClear()
    this.spies.pdfGeneratorService.mockClear()
    this.spies.dataService.mockClear()
  }
}
