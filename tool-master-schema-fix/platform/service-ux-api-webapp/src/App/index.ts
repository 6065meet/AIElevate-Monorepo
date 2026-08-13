import type { Server } from 'node:http'
import cors from 'cors'
import express, {
  type Express,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response
} from 'express'
import qs from 'qs'
import {
  createBffMetricsOptions,
  createCommonMetrics
} from '@/library-common-metrics/index'
import {
  InternalServerError,
  ServiceUnavailableError
} from '@/library-common-resources/errors/exceptions'
import { QUERY_STRING_ARRAY_LIMIT } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import { swaggerSpec } from '@/src/config/swagger'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import { setEnvironmentMiddleware } from '@/src/environment/setEnvironmentMiddleware'
import type { IEnvironment } from '@/src/environment/types'
import { httpLogger } from '@/src/lib/logger'
import { formatUptime } from '@/src/lib/routes-helper-functions'
import { isSwaggerEnabled } from '@/src/lib/validatorMiddlewareFactory'
import { enforceAccessControl } from '@/src/middlewares/enforceAccessControl'
import { createRateLimiter } from '@/src/middlewares/rateLimiter'
import { authRouter } from '@/src/routes/auth'
import { claimsRouter } from '@/src/routes/claims'
import { claimsV2Router } from '@/src/routes/claimsV2'
import { connectionsRouter } from '@/src/routes/connections'
import { cronJobsRouter } from '@/src/routes/cron-jobs'
import { emailDigestRouter } from '@/src/routes/email-digest'
import { encountersRouter } from '@/src/routes/encounters'
import { featureFlagsRouter } from '@/src/routes/feature-flags'
import { feedbackRouter } from '@/src/routes/feedback'
import { internalAuthRouter } from '@/src/routes/internal/auth'
import { internalUserRouter } from '@/src/routes/internal/users'
import { kpiRouter } from '@/src/routes/kpi'
import { loginMethodsRouter } from '@/src/routes/login-methods'
import { organizationRouter } from '@/src/routes/organizations'
import { pdfRouter } from '@/src/routes/pdf'
import { productSetupRouter } from '@/src/routes/product-setup'
import { samlRouter } from '@/src/routes/saml'
import { securityRouter } from '@/src/routes/security'
import { servicesRouter } from '@/src/routes/services'
import { truePayRouter } from '@/src/routes/true-pay'
import { userManagementRouter } from '@/src/routes/user-management'
import { userPreferencesRouter } from '@/src/routes/user-preferences'
import { userRouter } from '@/src/routes/users'

export type ExpressCreationOptions = {
  // Extra middlewares register just after the authentication - Used for unit-tests.
  preMiddlewares?: RequestHandler[]
  trustProxy?: boolean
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
  }

  /**
   * Create and configure the Express application.
   */
  public create(options?: ExpressCreationOptions): this {
    this._expressApp = express()

    // Raise qs's arrayLimit above its default of 20 so long indexed query
    // arrays (notably `filter[0]..filter[N]` on grid list endpoints, where
    // range filters emit two entries each) keep parsing as arrays instead of
    // silently collapsing into an index-keyed object that fails validation.
    this._expressApp.set('query parser', (str: string) =>
      qs.parse(str, { arrayLimit: QUERY_STRING_ARRAY_LIMIT })
    )

    // Keep health probes on a bare path so tracing and other global middleware
    // do not fan out finish listeners on every kube-probe request.
    this._registerHealthCheckMiddleware()

    if (this.environment.appConfig.nodeEnv !== 'test') {
      this.expressApp.use(httpLogger)
    }

    // Enable trust proxy to get real client IPs behind proxies. Tests can override
    // this to avoid express-rate-limit permissive trust-proxy validation noise.
    this.expressApp.set('trust proxy', options?.trustProxy ?? true)

    // Register metrics early to observe parser/middleware failures too
    this._registerMetricsMiddleware()

    // Parse incoming requests with JSON payloads and SAML form posts
    this.expressApp.use(express.json())
    this.expressApp.use(express.urlencoded({ extended: false }))

    // Configure CORS
    this._configureCors()

    // Save environment instance into each request for easy access in routes
    this.expressApp.use(setEnvironmentMiddleware(this.environmentContainer))

    // Global rate limiter (respects trust proxy for accurate client IPs)
    this._configureRateLimiter()

    this.expressApp.get('/', (_req, res) => {
      res.send('Express + TypeScript Server')
    })

    // Initialize authentication service and related middlewares
    this.environment.authenticationService.initialize(this.expressApp)

    // Register pre-middlewares (used in unit-tests)
    options?.preMiddlewares?.forEach(middleware => {
      this.expressApp.use(middleware)
    })

    this._registerRouters()
    this._registerSwagger()
    this._registerErrorHandler()

    return this
  }

  /**
   * Bind and start the Express application.
   */
  public start(): { expressApp: Express; server: Server } {
    const { appConfig, logger } = this.environment
    const serverBaseUrl = this._buildServerBaseUrl(
      appConfig.appBaseUrl,
      appConfig.port
    )

    this._server = this.expressApp.listen(appConfig.port, () => {
      logger.info({
        message: `Server is running at ${serverBaseUrl}`,
        requestId: 'startup',
        metadata: {
          authEndpoints: `${serverBaseUrl}/auth`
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
      throw new Error('EnvironmentContainer not set.')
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
   * Configure secure CORS for .ailevate.com domains
   */
  private _configureCors(): void {
    const { appConfig, logger } = this.environment

    const isOriginAllowed = (origin: string): boolean => {
      const allowedPatterns = [
        /^https?:\/\/localhost(:\d+)?$/, // localhost with any port for development
        /^https:\/\/.*\.ailevate\.com$/ // any subdomain of ailevate.com
      ]

      return allowedPatterns.some(pattern => pattern.test(origin))
    }

    const corsMiddleware = cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, Postman, etc.)
        if (!origin) return callback(null, true)

        // In development environments, be more permissive for localhost
        if (
          (appConfig.nodeEnv === 'local' || appConfig.nodeEnv === 'dev') &&
          origin?.includes('localhost')
        ) {
          return callback(null, true)
        }

        if (isOriginAllowed(origin)) {
          return callback(null, true)
        }

        logger.warn({
          message: 'CORS origin rejected',
          metadata: { origin, nodeEnv: appConfig.nodeEnv }
        })

        return callback(new Error(`Origin ${origin} not allowed by CORS`))
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-request-id'],
      exposedHeaders: ['x-request-id']
    })

    this.expressApp.use((req, res, next) => {
      // IdPs submit SAML assertions as browser form posts, not XHR requests.
      // Those navigations can carry `Origin: null`, which must not be evaluated
      // by the API CORS policy before the ACS handler receives the assertion.
      if (req.path === '/saml/acs' || req.path === '/saml/test/acs') {
        return next()
      }

      return corsMiddleware(req, res, next)
    })
  }

  /**
   * Build a stable server base URL for startup logs.
   */
  private _buildServerBaseUrl(baseUrl: string, port: number): string {
    try {
      const url = new URL(baseUrl)
      url.port = String(port)
      return url.toString().replace(/\/$/, '')
    } catch {
      return `http://localhost:${port}`
    }
  }

  /**
   * Configure rate limiting for all routes.
   * Skips rate limiting in test environment.
   */
  private _configureRateLimiter(): void {
    const { nodeEnv } = this.environment.appConfig

    // Skip rate limiting in test/local/dev environment
    if (['test', 'local', 'dev'].includes(nodeEnv)) {
      return
    }

    const rateLimiter = createRateLimiter(this.environment)
    this.expressApp.use(rateLimiter)

    this.environment.logger.info({
      message: 'Global rate limiter enabled',
      requestId: 'startup',
      metadata: {
        windowMs: this.environment.appConfig.limiter.windowMs,
        maxRequests: this.environment.appConfig.limiter.max
      }
    })
  }

  /**
   * Register the /metrics endpoint.
   */
  private _registerMetricsMiddleware(): void {
    const metrics = createCommonMetrics(
      createBffMetricsOptions({
        appName: 'service-ux-api-webapp',
        prefix: 'service_ux_api_webapp_'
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
   */
  private _registerHealthCheckMiddleware() {
    /**
     * @swagger
     * /health:
     *   get:
     *     summary: Health check endpoint
     *     description: Returns the status of the service.
     *     tags:
     *       - System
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
     *                   example: service-ux-api-webapp
     */
    this.expressApp.get('/health', (_req, res) => {
      res.send({
        status: 'healthy',
        service: 'service-ux-api-webapp',
        uptime: formatUptime()
      })
    })
  }

  /**
   * Register all application routers.
   */
  private _registerRouters() {
    this.expressApp.use(enforceAccessControl)

    // Authentication & Authorization
    this.expressApp.use('/auth', authRouter)
    this.expressApp.use('/saml', samlRouter)
    this.expressApp.use('/login_methods', loginMethodsRouter)

    // Claims
    this.expressApp.use('/claims', claimsRouter)
    this.expressApp.use('/beta/claims', claimsV2Router)
    this.expressApp.use('/beta/encounters', encountersRouter)
    this.expressApp.use('/beta/services', servicesRouter)
    this.expressApp.use('/feedback', feedbackRouter)

    // Daily Digest
    this.expressApp.use('/email-digest', emailDigestRouter)

    // True Pay
    this.expressApp.use('/true-pay', truePayRouter)

    // Reporting & Analytics
    this.expressApp.use('/export', pdfRouter)
    this.expressApp.use('/kpi', kpiRouter)

    // Settings
    this.expressApp.use('/organizations', organizationRouter)
    this.expressApp.use('/connections', connectionsRouter)
    this.expressApp.use('/security', securityRouter)

    // Users related
    this.expressApp.use('/users', userRouter)
    this.expressApp.use('/user_management', userManagementRouter)
    this.expressApp.use('/user_preferences', userPreferencesRouter)

    // Configuration & Setup
    this.expressApp.use('/product-setup', productSetupRouter)
    this.expressApp.use('/feature-flags', featureFlagsRouter)

    // Operations
    this.expressApp.use('/cron-jobs', cronJobsRouter)

    // Internal
    this.expressApp.use('/internal/users', internalUserRouter)
    this.expressApp.use('/internal/auth', internalAuthRouter)
  }

  /**
   * Register Swagger routes if enabled in configuration.
   */
  private _registerSwagger(): void {
    if (!isSwaggerEnabled(this.environment.appConfig)) {
      return
    }

    if (!this._expressApp) {
      return
    }

    const swaggerUi = require('swagger-ui-express')

    // Generated swagger from OpenAPI registry
    // if (isOpenApiSwaggerEnabled()) {
    //   this.expressApp.use(
    //     '/swagger',
    //     swaggerUi.serve,
    //     swaggerUi.setup(generateOpenAPISpec())
    //   )

    //   // Serve raw OpenAPI specs
    //   this.expressApp.get('/swagger.json', (req, res) => {
    //     try {
    //       res.setHeader('Content-Type', 'application/json')
    //       res.json(generateOpenAPISpec())
    //     } catch (error) {
    //       this.environment.logger.error({
    //         message: 'Failed to generate OpenAPI spec',
    //         error: error instanceof Error ? error.message : String(error)
    //       })
    //       res
    //         .status(500)
    //         .json({ error: 'Failed to generate API specification' })
    //     }
    //   })
    // }

    // Otherwise, use swagger from JSDoc comments (Both can't coexist as swaggerUi.serve is a singleton)
    // else {
    // Generate Swagger from JSDoc comments
    this.expressApp.use(
      '/swagger',
      swaggerUi.serve,
      swaggerUi.setup(swaggerSpec)
    )

    // Serve raw Swagger JSON
    this.expressApp.get('/swagger.json', (req, res) => {
      res.setHeader('Content-Type', 'application/json')
      res.send(swaggerSpec)
    })
    // }
  }

  /**
   * Register a global error handler to catch specific errors like 503s,
   * or generic unhandled errors.
   */
  private _registerErrorHandler(): void {
    this.expressApp.use(
      (err: unknown, req: Request, res: Response, next: NextFunction) => {
        // If service (like ES) has been lost
        if (err instanceof ServiceUnavailableError) {
          this.environment.logger.error({
            message: 'Service Unavailable Error',
            requestId: req.headers['x-request-id'] || 'unknown',
            metadata: {
              error: err.message,
              stack: err.stack
            }
          })

          res.status(err.status).send(err.getRouteError())

          return
        }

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
