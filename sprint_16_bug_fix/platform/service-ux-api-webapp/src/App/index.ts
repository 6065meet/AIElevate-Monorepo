import type { Server } from 'node:http'
import cors from 'cors'
import express, {
  type Express,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response
} from 'express'
import { commonMetrics } from '@/library-common-metrics/index'
import {
  getExceptionMessage,
  InternalServerError,
  ServiceUnavailableError
} from '@/library-common-resources/errors/exceptions'
import { swaggerSpec } from '@/src/config/swagger'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import { setEnvironmentMiddleware } from '@/src/environment/setEnvironmentMiddleware'
import type { IEnvironment } from '@/src/environment/types'
import { httpLogger } from '@/src/lib/logger'
import { formatUptime } from '@/src/lib/routes-helper-functions'
import {
  generateOpenAPISpec,
  isOpenApiSwaggerEnabled,
  isSwaggerEnabled
} from '@/src/lib/validatorMiddlewareFactory'
import { enforceAccessControl } from '@/src/middlewares/enforceAccessControl'
import { authRouter } from '@/src/routes/auth'
import { claimsRouter } from '@/src/routes/claims'
import { configurationSubMenuRouter } from '@/src/routes/configuration-sub-menu'
import { connectionsRouter } from '@/src/routes/connections'
import { entraRouter } from '@/src/routes/entra'
import { kpiRouter } from '@/src/routes/kpi'
import { loginMethodsRouter } from '@/src/routes/login-methods'
import { onboardingRouter } from '@/src/routes/onboarding'
import { organizationRouter } from '@/src/routes/organizations'
import { pdfRouter } from '@/src/routes/pdf'
import { preferencesRouter } from '@/src/routes/preferences'
import { productSetupRouter } from '@/src/routes/product-setup'
import { reportRouter } from '@/src/routes/reports'
import { securityRouter } from '@/src/routes/security'
import { technicalIntegrationRouter } from '@/src/routes/technical-integration'
import { userManagementRouter } from '@/src/routes/user-management'
import { userRouter } from '@/src/routes/users'

export type ExpressCreationOptions = {
  // Extra middlewares register just after the authentication - Used for unit-tests.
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
          NODE_ENV: appConfig.nodeEnv,
          API_GATEWAY_URL: appConfig.apiGatewayUrl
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

    this._expressApp.set('trust proxy', true)
    this._expressApp.use(express.json())

    this._configureCors()

    // Save environment instance into each request for easy access in routes
    this._expressApp.use(setEnvironmentMiddleware(this.environmentContainer))

    // Disabled for now as doesn't work with 'trust proxy' => true
    // this._expressApp.use(
    //   rateLimit({
    //     windowMs: appConfig.limiter.windowMs,
    //     max: appConfig.limiter.max
    //   })
    // )

    this._expressApp.get('/', (_req, res) => {
      res.send('Express + TypeScript Server')
    })

    this._registerMetricsMiddleware()
    this._registerHeathCheckMiddleware()

    // Register passport strategies and authentication middlewares
    this.environment.authenticationService
      .registerDefaultStrategies()
      .initialize(this.expressApp)

    // Register pre-middlewares (used in unit-tests)
    options?.preMiddlewares?.forEach(middleware => {
      this._expressApp?.use(middleware)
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

    // Check/set on-prem flag before starting the server
    const onPrem = this.environment.productSetupService.isOnPrem()

    this._server = this.expressApp.listen(appConfig.port, () => {
      logger.info({
        message: `Server is running at ${appConfig.appBaseUrl}:${appConfig.port}`,
        requestId: 'startup',
        metadata: {
          authEndpoints: `${appConfig.appBaseUrl}:${appConfig.port}/auth`,
          onPrem
        }
      })
    })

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

    this.expressApp.use(
      cors({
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
    )

    this.expressApp.options('*', cors())
  }

  /**
   * Register the /metrics endpoint.
   */
  private _registerMetricsMiddleware(): void {
    commonMetrics.createMetricsRoute(this.expressApp)

    this.environment.logger.info({
      message: '/metrics enabled',
      requestId: 'startup'
    })
  }

  /**
   * Register a simple health check endpoint at /health
   */
  private _registerHeathCheckMiddleware() {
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
    this.expressApp.use('/login_methods', loginMethodsRouter)
    this.expressApp.use('/technical_integration', technicalIntegrationRouter)
    this.expressApp.use('/user_management', userManagementRouter)
    this.expressApp.use('/configuration_sub_menu', configurationSubMenuRouter)
    this.expressApp.use('/organizations', organizationRouter)
    this.expressApp.use('/auth', authRouter)
    this.expressApp.use('/preferences', preferencesRouter)
    this.expressApp.use('/users', userRouter)
    this.expressApp.use('/entra', entraRouter)
    this.expressApp.use('/security', securityRouter)
    this.expressApp.use('/export', pdfRouter)
    this.expressApp.use('/reports', reportRouter)
    this.expressApp.use('/connections', connectionsRouter)
    this.expressApp.use('/claims', claimsRouter)
    this.expressApp.use('/onboarding', onboardingRouter)
    this.expressApp.use('/kpi', kpiRouter)
    this.expressApp.use('/product-setup', productSetupRouter)
  }

  /**
   * Register Swagger routes if enabled in configuration.
   */
  private _registerSwagger(): void {
    if (!isSwaggerEnabled()) {
      return
    }

    if (!this._expressApp) {
      return
    }

    const swaggerUi = require('swagger-ui-express')

    // Generated swagger from OpenAPI registry
    if (isOpenApiSwaggerEnabled()) {
      this._expressApp.use(
        '/swagger',
        swaggerUi.serve,
        swaggerUi.setup(generateOpenAPISpec())
      )

      // Serve raw OpenAPI specs
      this._expressApp.get('/swagger.json', (req, res) => {
        try {
          res.setHeader('Content-Type', 'application/json')
          res.json(generateOpenAPISpec())
        } catch (error) {
          this.environment.logger.error({
            message: 'Failed to generate OpenAPI spec',
            error: error instanceof Error ? error.message : String(error)
          })
          res
            .status(500)
            .json({ error: 'Failed to generate API specification' })
        }
      })
    }

    // Otherwise, use swagger from JSDoc comments (Both can't coexist as swaggerUi.serve is a singleton)
    else {
      // Generate Swagger from JSDoc comments
      this._expressApp.use(
        '/swagger',
        swaggerUi.serve,
        swaggerUi.setup(swaggerSpec)
      )

      // Serve raw Swagger JSON
      this._expressApp.get('/swagger.json', (req, res) => {
        res.setHeader('Content-Type', 'application/json')
        res.send(swaggerSpec)
      })
    }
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

          // For onprem installation, send an email to the administrator for product reconfiguration
          // (Email rate limiting is implemented in the service)
          this.environment.magicLinkService.sendReconnectionEmail({
            useStaticEmailConfiguration: true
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
