import type { FetchClientInstance } from '@/library-common-resources/http'
import type {
  CronLeaderElectionService,
  CronService
} from '@/library-common-resources/services'
import type { AppConfig } from '@/src/config'
import type { ConfigEntity } from '@/src/config/ConfigEntity'
import type { PdfController } from '@/src/controllers/PdfController'
import type { createLogger } from '@/src/lib/logger'
import type { DataService } from '@/src/services/DataService'
import type { EmailDigestExecutionService } from '@/src/services/EmailDigestExecutionService'
import type { EmailDigestImageService } from '@/src/services/EmailDigestImageService'
import type { PDFGenerator } from '@/src/services/pdfGeneratorService'

/**
 * Base environment without request-specific data.
 */
export interface IBaseEnvironment {
  appConfig: AppConfig
  appConfigEntity: ConfigEntity
  logger: ReturnType<typeof createLogger>
  fetchClient: FetchClientInstance

  // Controllers
  pdfController: PdfController

  // Services
  pdfGeneratorService: PDFGenerator
  dataService: DataService
  cronLeaderElectionService: CronLeaderElectionService
  cronService: CronService
  emailDigestExecutionService: EmailDigestExecutionService
  emailDigestImageService: EmailDigestImageService
}

/**
 * Full environment.
 */
export interface IEnvironment extends IBaseEnvironment {}

/**
 * Environment container interface.
 */
export interface EnvironmentContainer {
  appConfig: AppConfig
  appConfigEntity: ConfigEntity
  logger: ReturnType<typeof createLogger>
  fetchClient: FetchClientInstance

  // Controllers
  pdfController: PdfController

  // Services
  pdfGeneratorService: PDFGenerator
  dataService: DataService
  cronLeaderElectionService: CronLeaderElectionService
  cronService: CronService
  emailDigestExecutionService: EmailDigestExecutionService
  emailDigestImageService: EmailDigestImageService

  getBaseEnvironment(): IBaseEnvironment
  getEnvironment(): IEnvironment
  init(): Promise<EnvironmentContainer>
  shutdown(): Promise<void>
}
