import type {
  FetchClient,
  FetchClientInstance
} from '@/library-common-resources/http'
import { MockedFetchClient } from '@/library-common-resources/http'
import type {
  CronLeaderElectionService,
  CronService
} from '@/library-common-resources/services'
import {
  createProxyWithSpies,
  type ProxyWithSpies
} from '@/library-common-resources/testing/utils/createProxyWithSpies'
import { type AppConfig, appConfig } from '@/src/config'
import { ConfigEntity } from '@/src/config/ConfigEntity'
import { PdfController } from '@/src/controllers/PdfController'
import { createLogger } from '@/src/lib/logger'
import { DataService } from '@/src/services/DataService'
import { EmailDigestExecutionService } from '@/src/services/EmailDigestExecutionService'
import { EmailDigestImageService } from '@/src/services/EmailDigestImageService'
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

  // Controllers
  public pdfController: PdfController

  // Services
  public pdfGeneratorService: PDFGenerator
  public dataService: DataService
  public cronLeaderElectionService: CronLeaderElectionService
  public cronService: CronService
  public emailDigestExecutionService: EmailDigestExecutionService
  public emailDigestImageService: EmailDigestImageService

  public spies: {
    logger: ProxyWithSpies<ReturnType<typeof createLogger>>
    fetchClient: ProxyWithSpies<FetchClient>

    // Controllers
    pdfController: ProxyWithSpies<PdfController>

    // Services
    cronService: ProxyWithSpies<CronService>
    pdfGeneratorService: ProxyWithSpies<PDFGenerator>
    dataService: ProxyWithSpies<DataService>
    emailDigestExecutionService: ProxyWithSpies<EmailDigestExecutionService>
    emailDigestImageService: ProxyWithSpies<EmailDigestImageService>
  }

  constructor(baseEnvironment?: Partial<IBaseEnvironment>) {
    // Initialize appConfig before creating proxies so services can access it
    this.appConfig = baseEnvironment?.appConfig || appConfig

    const proxies = this.createProxies(baseEnvironment)

    this.appConfigEntity =
      baseEnvironment?.appConfigEntity || new ConfigEntity(this.appConfig, {})
    this.fetchClient = proxies.fetchClient.proxy

    this.logger = proxies.logger.proxy
    this.pdfController = proxies.pdfController.proxy

    // Services
    this.pdfGeneratorService = proxies.pdfGeneratorService.proxy
    this.dataService = proxies.dataService.proxy
    this.emailDigestExecutionService = proxies.emailDigestExecutionService.proxy
    this.emailDigestImageService = proxies.emailDigestImageService.proxy

    // Initialize cron services (not proxied for tests)
    this.cronLeaderElectionService =
      baseEnvironment?.cronLeaderElectionService ||
      ({} as CronLeaderElectionService)
    this.cronService = proxies.cronService.proxy

    // Store spies for test access
    this.spies = {
      logger: proxies.logger.spies,
      fetchClient: proxies.fetchClient.spies,
      pdfController: proxies.pdfController.spies,
      cronService: proxies.cronService.spies,
      pdfGeneratorService: proxies.pdfGeneratorService.spies,
      dataService: proxies.dataService.spies,
      emailDigestExecutionService: proxies.emailDigestExecutionService.spies,
      emailDigestImageService: proxies.emailDigestImageService.spies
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

    const pdfController = createProxyWithSpies(
      baseEnvironment?.pdfController || new PdfController(this)
    )

    const dataService = createProxyWithSpies(
      baseEnvironment?.dataService || new DataService(this)
    )

    const cronService = createProxyWithSpies(
      baseEnvironment?.cronService ||
        ({
          getJobsStatus: () => [],
          runJobNow: async () => undefined
        } as unknown as CronService)
    )

    const emailDigestExecutionService = createProxyWithSpies(
      baseEnvironment?.emailDigestExecutionService ||
        new EmailDigestExecutionService(this)
    )

    const emailDigestImageService = createProxyWithSpies(
      baseEnvironment?.emailDigestImageService ||
        new EmailDigestImageService(this)
    )

    return {
      logger,
      fetchClient,
      pdfController,
      cronService,
      pdfGeneratorService,
      dataService,
      emailDigestExecutionService,
      emailDigestImageService
    }
  }

  getBaseEnvironment(): IBaseEnvironment {
    return {
      appConfig: this.appConfig,
      appConfigEntity: this.appConfigEntity,
      logger: this.logger,
      fetchClient: this.fetchClient,
      pdfController: this.pdfController,
      pdfGeneratorService: this.pdfGeneratorService,
      dataService: this.dataService,
      cronLeaderElectionService: this.cronLeaderElectionService,
      cronService: this.cronService,
      emailDigestExecutionService: this.emailDigestExecutionService,
      emailDigestImageService: this.emailDigestImageService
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
    this.spies.pdfController.mockClear()
    this.spies.cronService.mockClear()
    this.spies.pdfGeneratorService.mockClear()
    this.spies.dataService.mockClear()
    this.spies.emailDigestExecutionService.mockClear()
    this.spies.emailDigestImageService.mockClear()
  }
}
