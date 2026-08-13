import type { Server } from 'node:http'
import cors from 'cors'
import express, {
  type Express,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response
} from 'express'
import swaggerUi from 'swagger-ui-express'
import {
  createBffMetricsOptions,
  createCommonMetrics
} from '@/library-common-metrics/index'
import { InternalServerError } from '@/library-common-resources/errors/exceptions'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import { setEnvironmentMiddleware } from '@/src/environment/setEnvironmentMiddleware'
import type { IEnvironment } from '@/src/environment/types'
import { httpLogger } from '@/src/lib/logger'
import { cronJobsRouter } from '@/src/routes/cron-jobs'
import { emailDigestReportsRouter } from '@/src/routes/emailDigestReports'
import { pdfGeneratorRouter } from '@/src/routes/pdfGenerator'
import { swaggerSpec } from '@/src/swagger'

export type ExpressCreationOptions = {
  // Extra middlewares register just after setup - Used for unit-tests.
  preMiddlewares?: RequestHandler[]
}

/**
 * Create and configure the Express application.
 */
export class App {
  private _expressApp: Express | null = null
  private _server: Server | null = null
  private _environmentContainer: EnvironmentContainer | null = null

  constructor(_environmentContainer: EnvironmentContainer) {
    this._environmentContainer = _environmentContainer

    const { appConfig, logger } = this._environmentContainer.getEnvironment()

    // Only log in non-test environments
    if (appConfig.nodeEnv !== 'test') {
      logger.info({
        message: '[CONFIG LOADED]',
        requestId: 'startup',
        metadata: {
          PORT: appConfig.port,
          ENVIRONMENT: appConfig.nodeEnv,
          ALLOWED_DOMAINS: appConfig.allowedDomains.join(', '),
          NODE_ENV: appConfig.nodeEnv
        }
      })
    }
  }

  /**
   * Create and configure the Express application.
   */
  public create(options?: ExpressCreationOptions): this {
    this._expressApp = express()

    if (this.environment.appConfig.nodeEnv !== 'test') {
      this.expressApp.use(httpLogger)
    }

    // Enable trust proxy to get real client IPs (needed for rate limiting behind proxies)
    this.expressApp.set('trust proxy', true)

    // Register metrics early to observe parser/middleware failures too
    this._registerMetricsMiddleware()

    // Configure CORS
    this.expressApp.use(cors())

    // Parse incoming requests with JSON payloads
    this.expressApp.use(express.json())

    // Save environment instance into each request for easy access in routes
    this.expressApp.use(setEnvironmentMiddleware(this.environmentContainer))

    this.expressApp.get('/', (_req, res) => {
      res.redirect('/swagger')
    })

    // Register pre-middlewares (used in unit-tests)
    options?.preMiddlewares?.forEach(middleware => {
      this.expressApp.use(middleware)
    })

    this._registerHealthCheckMiddleware()
    this._registerSwagger()
    this._registerRouters()
    this._registerErrorHandler()

    return this
  }

  /**
   * Bind and start the Express application.
   */
  public start(): { expressApp: Express; server: Server } {
    const { appConfig, logger } = this.environment

    this._server = this.expressApp.listen(appConfig.port, () => {
      logger.info({
        message: `PDF Generator service is running on port ${appConfig.port}`,
        requestId: 'startup',
        metadata: {
          port: appConfig.port,
          environment: appConfig.nodeEnv
        }
      })
    })

    // Set server timeouts for uploads and long-running requests
    const SERVER_TIMEOUT = 15 * 60 * 1000

    this._server.requestTimeout = SERVER_TIMEOUT
    this._server.headersTimeout = SERVER_TIMEOUT + 5_000
    this._server.keepAliveTimeout = 75_000

    return {
      expressApp: this.expressApp,
      server: this._server
    }
  }

  /**
   * Return the Express application instance.
   */
  get expressApp(): Express {
    if (!this._expressApp) {
      throw new Error('Express app not created. Call create() first.')
    }

    return this._expressApp
  }

  /**
   * Private
   */

  /**
   * Return the environment container instance.
   */
  get environmentContainer(): EnvironmentContainer {
    if (!this._environmentContainer) {
      throw new Error('Environment container not initialized.')
    }
    return this._environmentContainer
  }

  /**
   * Return the environment.
   */
  get environment(): IEnvironment {
    return this.environmentContainer.getEnvironment()
  }

  /**
   * Register the /metrics endpoint.
   */
  private _registerMetricsMiddleware(): void {
    const metrics = createCommonMetrics(
      createBffMetricsOptions({
        appName: 'service-ux-report-generator',
        prefix: 'service_ux_report_generator_'
      })
    )

    // Shared library source is type-checked in this project; adapt its
    // middleware types to this app's local Express type instance.
    const requestMetricsMiddleware =
      metrics.requestMetricsMiddleware as unknown as RequestHandler
    const metricsEndpointMiddleware =
      metrics.metricsEndpointMiddleware as unknown as RequestHandler

    this.expressApp.use(requestMetricsMiddleware)
    this.expressApp.use(metricsEndpointMiddleware)

    this.environment.logger.info({
      message: '/metrics enabled',
      requestId: 'startup'
    })
  }

  /**
   * Register a simple health check endpoint at /health
   *
   * @swagger
   * /health:
   *   get:
   *     summary: Get service health status
   *     description: Returns the health status of the service
   *     tags:
   *       - Monitoring
   *     responses:
   *       200:
   *         description: Service is healthy
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 status:
   *                   type: string
   *                   example: healthy
   *                 service:
   *                   type: string
   *                   example: service-ux-report-generator
   */
  private _registerHealthCheckMiddleware() {
    this.expressApp.get('/health', (_req, res) => {
      res.send({ status: 'healthy', service: 'service-ux-report-generator' })
    })

    this.environment.logger.info({
      message: '/health enabled',
      requestId: 'startup'
    })
  }

  /**
   * Register all application routers.
   */
  private _registerRouters() {
    this.expressApp.use('/generate-pdf', pdfGeneratorRouter)
    this.expressApp.use('/cron-jobs', cronJobsRouter)
    this.expressApp.use('/email-digest-reports', emailDigestReportsRouter)

    this.environment.logger.info({
      message: 'Routes registered',
      requestId: 'startup'
    })
  }

  /**
   * Register Swagger routes.
   */
  private _registerSwagger(): void {
    this.expressApp.use(
      '/swagger',
      swaggerUi.serve,
      swaggerUi.setup(swaggerSpec)
    )
    this.expressApp.get('/swagger.json', (_req, res) => {
      res.setHeader('Content-Type', 'application/json')
      res.send(swaggerSpec)
    })

    this.environment.logger.info({
      message: 'Swagger documentation enabled at /swagger',
      requestId: 'startup'
    })
  }

  /**
   * Register a global error handler to catch specific errors like 503s,
   * or generic unhandled errors.
   */
  private _registerErrorHandler(): void {
    this.expressApp.use(
      (err: unknown, req: Request, res: Response, next: NextFunction) => {
        if (err instanceof Error) {
          this.environment.logger.error({
            message: 'Unhandled error in request',
            requestId: req.headers['x-request-id'] || 'unknown',
            metadata: {
              error: err.message,
              stack: err.stack
            }
          })
        }

        const internalServerError = new InternalServerError()
        res
          .status(internalServerError.status)
          .send(internalServerError.getRouteError())
      }
    )
  }
}
