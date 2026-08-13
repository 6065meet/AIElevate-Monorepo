import { appConfig } from '@/src/config'
import { createLogger } from '@/src/lib/logger'
import { PDFGenerator } from '@/src/services/pdfGeneratorService'
import type { IBaseEnvironment, IEnvironment } from './types'

/**
 * Container for environment-aware instances.
 */
export class EnvironmentContainer {
  public appConfig: typeof appConfig
  public logger: ReturnType<typeof createLogger>

  // Services
  public pdfGeneratorService: PDFGenerator

  constructor(baseEnvironment?: Partial<IBaseEnvironment>) {
    // Initialize tooling
    this.appConfig = baseEnvironment?.appConfig || appConfig
    this.logger = baseEnvironment?.logger || createLogger()

    // Initialize Services
    this.pdfGeneratorService =
      baseEnvironment?.pdfGeneratorService || new PDFGenerator(this)
  }

  /**
   * Returns the base environment without request-specific data.
   */
  getBaseEnvironment(): IBaseEnvironment {
    return {
      appConfig: this.appConfig,
      logger: this.logger,
      pdfGeneratorService: this.pdfGeneratorService
    }
  }

  /**
   * Actions post instantiations.
   * Can be different based on the environment (e.g., test vs production).
   */
  async init(): Promise<this> {
    // No async initialization needed for this service yet
    return this
  }

  /**
   * Returns the full environment including request-specific data.
   */
  getEnvironment(): IEnvironment {
    return this.getBaseEnvironment()
  }
}
