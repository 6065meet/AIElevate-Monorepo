import { type AppConfig, appConfig } from '@/src/config'
import {
  createProxyWithSpies,
  type ProxyWithSpies
} from '@/src/lib/createProxyWithSpies'
import { createLogger } from '@/src/lib/logger'
import { PDFGenerator } from '@/src/services/pdfGeneratorService'
import type { IBaseEnvironment, IEnvironment } from './types'

/**
 * Test container for environment-aware instances.
 */
export class TestEnvironmentContainer {
  public appConfig: AppConfig
  public logger: ReturnType<typeof createLogger>

  // Services
  public pdfGeneratorService: PDFGenerator

  public spies: {
    logger: ProxyWithSpies<ReturnType<typeof createLogger>>

    // Services
    pdfGeneratorService: ProxyWithSpies<PDFGenerator>
  }

  constructor(baseEnvironment?: Partial<IBaseEnvironment>) {
    // Initialize appConfig before creating proxies so services can access it
    this.appConfig = baseEnvironment?.appConfig || appConfig

    const proxies = this.createProxies(baseEnvironment)

    this.logger = proxies.logger.proxy

    // Services
    this.pdfGeneratorService = proxies.pdfGeneratorService.proxy

    // Store spies for test access
    this.spies = {
      logger: proxies.logger.spies,
      pdfGeneratorService: proxies.pdfGeneratorService.spies
    }
  }

  private createProxies(baseEnvironment?: Partial<IBaseEnvironment>) {
    const logger = createProxyWithSpies(
      baseEnvironment?.logger || createLogger()
    )

    const pdfGeneratorService = createProxyWithSpies(
      baseEnvironment?.pdfGeneratorService || new PDFGenerator(this as any)
    )

    return {
      logger,
      pdfGeneratorService
    }
  }

  getBaseEnvironment(): IBaseEnvironment {
    return {
      appConfig: this.appConfig,
      logger: this.logger,
      pdfGeneratorService: this.pdfGeneratorService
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
  }
}
