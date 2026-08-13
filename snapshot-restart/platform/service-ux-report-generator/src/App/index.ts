import type { Server } from 'node:http'
import cors from 'cors'
import express, {
  type Express,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response
} from 'express'
import client from 'prom-client'
import swaggerUi from 'swagger-ui-express'
import { InternalServerError } from '@/library-common-resources/errors/exceptions'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import { setEnvironmentMiddleware } from '@/src/environment/setEnvironmentMiddleware'
import type { IEnvironment } from '@/src/environment/types'
import { httpLogger } from '@/src/lib/logger'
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
      this._expressApp.use(httpLogger)
    }

    // Enable trust proxy to get real client IPs (needed for rate limiting behind proxies)
    this._expressApp.set('trust proxy', true)

    // Configure CORS
    this._expressApp.use(cors())

    // Parse incoming requests with JSON payloads
    this._expressApp.use(express.json())

    // Save environment instance into each request for easy access in routes
    this._expressApp.use(setEnvironmentMiddleware(this.environmentContainer))

    this._expressApp.get('/', (_req, res) => {
      res.redirect('/api-docs')
    })

    // Register pre-middlewares (used in unit-tests)
    options?.preMiddlewares?.forEach(middleware => {
      this.expressApp.use(middleware)
    })

    this._registerMetricsMiddleware()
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
   *
   * @swagger
   * /metrics:
   *   get:
   *     summary: Get service metrics
   *     description: Returns Prometheus-formatted metrics for the service
   *     tags:
   *       - Monitoring
   *     responses:
   *       200:
   *         description: Metrics successfully retrieved
   *         content:
   *           text/plain:
   *             schema:
   *               type: string
   *               example: |
   *                 # HELP http_requests_total Total number of requests
   *                 # TYPE http_requests_total counter
   *                 http_requests_total{method="GET",endpoint="/health",status_code="200"} 5
   *                 # HELP http_request_duration_seconds Request processing time
   *                 # TYPE http_request_duration_seconds histogram
   *                 http_request_duration_seconds_bucket{method="GET",endpoint="/health",le="0.1"} 5
   */
  private _registerMetricsMiddleware(): void {
    const register = new client.Registry()
    client.collectDefaultMetrics({ register })

    const httpRequestCounter = new client.Counter({
      name: 'http_requests_total',
      help: 'Total number of requests',
      labelNames: ['method', 'endpoint', 'status_code'],
      registers: [register]
    })

    const httpRequestDuration = new client.Histogram({
      name: 'http_request_duration_seconds',
      help: 'Request processing time',
      labelNames: ['method', 'endpoint'],
      registers: [register]
    })

    this.expressApp.use((req, res, next) => {
      const end = httpRequestDuration.labels(req.method, req.path).startTimer()

      res.on('finish', () => {
        end()
        httpRequestCounter
          .labels(req.method, req.path, res.statusCode.toString())
          .inc()
      })

      next()
    })

    this.expressApp.get('/metrics', async (_req, res) => {
      res.setHeader('Content-Type', register.contentType)
      res.end(await register.metrics())
    })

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
      '/api-docs',
      swaggerUi.serve,
      swaggerUi.setup(swaggerSpec)
    )
    this.expressApp.get('/swagger.json', (_req, res) => {
      res.setHeader('Content-Type', 'application/json')
      res.send(swaggerSpec)
    })

    this.environment.logger.info({
      message: 'Swagger documentation enabled at /api-docs',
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
