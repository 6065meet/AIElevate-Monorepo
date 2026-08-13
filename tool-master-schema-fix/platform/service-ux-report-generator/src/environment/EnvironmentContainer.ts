import type { FetchClientInstance } from '@/library-common-resources/http'
import { FetchClient } from '@/library-common-resources/http'
import {
  CronLeaderElectionService,
  CronService
} from '@/library-common-resources/services'
import { appConfig, type EsIndex } from '@/src/config'
import { ConfigEntity } from '@/src/config/ConfigEntity'
import { registerAllCronJobs } from '@/src/config/cronJobs'
import { PdfController } from '@/src/controllers/PdfController'
import {
  createAuthenticationErrorInterceptor,
  createBadGatewayErrorInterceptor,
  createNotFoundErrorInterceptor,
  createValidationErrorInterceptor
} from '@/src/lib/interceptors'
import { createLogger } from '@/src/lib/logger'
import { DataService } from '@/src/services/DataService'
import { EmailDigestExecutionService } from '@/src/services/EmailDigestExecutionService'
import { EmailDigestImageService } from '@/src/services/EmailDigestImageService'
import { PDFGenerator } from '@/src/services/pdfGeneratorService'
import type { IBaseEnvironment, IEnvironment } from './types'

/**
 * Container for environment-aware instances.
 */
export class EnvironmentContainer {
  public appConfig: typeof appConfig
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

  constructor(baseEnvironment?: Partial<IBaseEnvironment>) {
    // Initialize tooling
    this.appConfig = baseEnvironment?.appConfig || appConfig
    this.appConfigEntity =
      baseEnvironment?.appConfigEntity || new ConfigEntity(this.appConfig, {})
    this.logger = baseEnvironment?.logger || createLogger()
    this.fetchClient =
      baseEnvironment?.fetchClient ||
      new FetchClient()
        .registerInterceptor(createValidationErrorInterceptor(this))
        .registerInterceptor(createNotFoundErrorInterceptor(this))
        .registerInterceptor(createAuthenticationErrorInterceptor(this))
        .registerInterceptor(createBadGatewayErrorInterceptor(this))

    // Initialize Services
    this.pdfGeneratorService =
      baseEnvironment?.pdfGeneratorService || new PDFGenerator(this)
    this.pdfController =
      baseEnvironment?.pdfController || new PdfController(this)
    this.dataService = baseEnvironment?.dataService || new DataService(this)

    this.emailDigestExecutionService =
      baseEnvironment?.emailDigestExecutionService ||
      new EmailDigestExecutionService(this)
    this.emailDigestImageService =
      baseEnvironment?.emailDigestImageService ||
      new EmailDigestImageService(this)

    // Adapter function to bridge type mismatch between ConfigEntity.getEsIndex and common library
    const getEsIndex = (index: string): string =>
      this.appConfigEntity.getEsIndex(index as EsIndex)

    this.cronLeaderElectionService =
      baseEnvironment?.cronLeaderElectionService ||
      new CronLeaderElectionService({
        serviceName: 'service-ux-report-generator',
        dataService: this.dataService,
        logger: this.logger,
        getEsIndex
      })

    this.cronService =
      baseEnvironment?.cronService ||
      new CronService({
        serviceName: 'service-ux-report-generator',
        dataService: this.dataService,
        logger: this.logger,
        getEsIndex,
        cronEnabled: this.appConfig.cron.enabled,
        leaderElectionEnabled: this.appConfig.cron.leaderElectionEnabled,
        leaderElectionService: this.cronLeaderElectionService
      })
  }

  /**
   * Returns the base environment without request-specific data.
   */
  getBaseEnvironment(): IBaseEnvironment {
    return {
      appConfig: this.appConfig,
      logger: this.logger,
      pdfController: this.pdfController,
      pdfGeneratorService: this.pdfGeneratorService,
      fetchClient: this.fetchClient,
      appConfigEntity: this.appConfigEntity,
      dataService: this.dataService,
      cronService: this.cronService,
      cronLeaderElectionService: this.cronLeaderElectionService,
      emailDigestExecutionService: this.emailDigestExecutionService,
      emailDigestImageService: this.emailDigestImageService
    }
  }

  /**
   * Actions post instantiations.
   * Can be different based on the environment (e.g., test vs production).
   */
  async init(): Promise<this> {
    // Initialize cron jobs
    if (this.appConfig.cron.enabled) {
      registerAllCronJobs(this)
      await this.cronService.initialize()
    }

    return this
  }

  /**
   * Returns the full environment including request-specific data.
   */
  getEnvironment(): IEnvironment {
    return this.getBaseEnvironment()
  }

  /**
   * Gracefully shutdown services
   */
  async shutdown(): Promise<void> {
    this.logger.info({ message: 'Shutting down EnvironmentContainer' })

    // Shutdown cron service
    if (this.cronService) {
      await this.cronService.shutdown()
    }

    this.logger.info({ message: 'EnvironmentContainer shutdown complete' })
  }
}
