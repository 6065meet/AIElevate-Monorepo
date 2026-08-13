import type { AppConfig } from '@/src/config'
import type { createLogger } from '@/src/lib/logger'
import type { PDFGenerator } from '@/src/services/pdfGeneratorService'

/**
 * Base environment without request-specific data.
 */
export interface IBaseEnvironment {
  appConfig: AppConfig
  logger: ReturnType<typeof createLogger>

  // Services
  pdfGeneratorService: PDFGenerator
}

/**
 * Full environment.
 */
export interface IEnvironment extends IBaseEnvironment {}
