import type { NextFunction, Request, Response } from 'express'
import get from 'lodash.get'
import { z } from 'zod'
import {
  AuthenticationError,
  BadGatewayError,
  CustomError,
  ForbiddenError,
  getExceptionMessage,
  InternalServerError,
  NotFoundError,
  NotImplementedError,
  ServiceUnavailableError,
  ValidationError
} from '../../../errors/exceptions'
import type { Optional } from '../../../types/helpers'
import { CommonDomain } from '../../../validators/domains/Common'
import { filterInvalids } from '../../../validators/utils/filterInvalids'
import { isDefined } from '../../predicates'
import type {
  ValidatorMiddlewareFactoryTypes as T,
  ValidatorMiddlewareFactoryTypes
} from './types'

/**
 * Factory to create middlewares that validate request query, params, body and responses against provided Zod schemas.
 * Automatically generates OpenAPI documentation from the schemas.
 *
 * @example Basic Usage
 * ```typescript
 * const factory = new ValidatorMiddlewareFactory({
 *   context: {
 *     openApiRegistry: new OpenAPIRegistry()
 *   }
 * })
 * const withValidators = factory.create()
 *
 * app.post('/users/:id', withValidators({
 *   method: 'post',
 *   path: '/users/:id',
 *   params: {
 *     schema: z.object({ id: z.string().uuid() }),
 *     description: 'User ID parameter'
 *   },
 *   body: {
 *     schema: createUserSchema,
 *     description: 'User creation data'
 *   },
 *   response: {
 *     schema: userResponseSchema,
 *     description: 'Successfully created user'
 *   },
 *   loggerMessages: {
 *     onSuccess: 'User created successfully',
 *     onError: 'User creation failed'
 *   }
 * })(({ params, body, query, send, sendValidationError }) => {
 *   // All parameters are fully typed and validated
 *   const userId = params.id // string (UUID validated)
 *   const userData = body     // Typed according to createUserSchema
 *
 *   if (!userData.email) {
 *     return sendValidationError({ error: 'Email is required' })
 *   }
 *
 *   const user = createUser(userData)
 *   return send(user) // Type-safe response with validation
 * }))
 * ```
 *
 * Features:
 * - Full TypeScript type safety with auto-completion
 * - Automatic request validation (query, params, body)
 * - Automatic response validation for success responses
 * - Predefined error response handlers
 * - OpenAPI/Swagger documentation generation
 * - Customizable validation hooks for logging/metrics
 * - Comprehensive error handling with proper HTTP status codes
 */
export class ValidatorMiddlewareFactory {
  private readonly _options: T.ValidatorMiddlewareFactoryOptions

  private readonly _handlers: T.ValidationHooks = {
    onValidateHeaders: [],
    onValidateQuery: [],
    onValidateParams: [],
    onValidateBody: [],
    onValidateResponse: []
  }

  constructor(options: T.ValidatorMiddlewareFactoryOptions) {
    this._options = options

    this._handlers = {
      onValidateHeaders: [],
      onValidateQuery: [],
      onValidateParams: [],
      onValidateBody: [],
      onValidateResponse: [],
      ...options?.handlers
    }
  }

  public create() {
    return this._withValidators.bind(this)
  }

  /**
   * PRIVATE METHODS
   */

  private _getLogger(res: Response): Optional<T.Logger> {
    if (!this._options.context.getLogger) {
      return
    }
    return this._options.context.getLogger(res)
  }

  /**
   * Returns a middleware that validates request params and body against provided Zod schemas.
   */
  private _withValidators<
    TRequestSchema extends z.ZodTypeAny,
    THeadersSchema extends z.ZodTypeAny,
    TQuerySchema extends z.ZodTypeAny,
    TParamsSchema extends z.ZodTypeAny,
    TBodySchema extends z.ZodTypeAny,
    TResponseSchema extends z.ZodTypeAny
  >(
    routeValidatorConfig: T.RouteValidatorConfig<
      TRequestSchema,
      THeadersSchema,
      TQuerySchema,
      TParamsSchema,
      TBodySchema,
      TResponseSchema
    >
  ) {
    return (
      securedHandler: T.SecuredHandler<
        THeadersSchema,
        TQuerySchema,
        TParamsSchema,
        TBodySchema,
        TResponseSchema
      >
    ) => {
      // Register route in Swagger registry
      // this._registerRouteInOpenApiRegistry({
      //   method: this._ensureMethodIsValid(routeValidatorConfig.method),
      //   path: routeValidatorConfig.path,
      //   summary: routeValidatorConfig.summary,
      //   validatorsParams: routeValidatorConfig
      // })

      // Return the handler that will be executed by Express
      return async (req: Request, res: Response, next: NextFunction) => {
        const durationStart = performance.now()

        try {
          // Save a reference to the user error handler if any to be used in _callHandler
          const errorHandlerRef: { handler?: (err: unknown) => void } = {}

          const securedHandlerContext = this._getSecuredHandlerContext<
            THeadersSchema,
            TQuerySchema,
            TParamsSchema,
            TBodySchema,
            TResponseSchema
          >(
            req,
            next,
            res,
            durationStart,
            routeValidatorConfig,
            errorHandlerRef
          )

          await this._callSecuredHandler({
            req,
            res,
            durationStart,
            loggerMessages: routeValidatorConfig.loggerMessages,
            handlerFn: () => securedHandler(securedHandlerContext),
            errorHandlerRef
          })
        } catch (err) {
          const duration = `${(performance.now() - durationStart).toFixed(2)}ms`
          const userContext = this._getUserContext(req)

          // if CustomError, improve logger messages and responses
          if (err instanceof CustomError) {
            const zodErrors =
              err instanceof ValidationError ? err.getZodErrors() : null

            this._getLogger(res)?.error({
              message: getExceptionMessage(err),
              metadata: {
                route: req.path,
                method: req.method,
                duration,
                exceptionMessage: getExceptionMessage(err),
                zodErrors: zodErrors ? JSON.stringify(zodErrors) : undefined
              },
              ...userContext
            })

            // If 500, return response with stackTrace in non-production environment
            if (err instanceof InternalServerError) {
              res.status(err.status).json(
                err.getRouteError({
                  showStackTrace: this._showStackTrace
                })
              )
              return
            }

            // Other errors
            res.status(err.status).json(err.getRouteError())
            return
          }

          /**
           * At this stage, the error is not a one thrown by WithValidators
           * so we log it as an InternalServerError and return a generic message.
           */

          this._getLogger(res)?.error({
            message: 'Internal server error',
            metadata: {
              route: req.path,
              method: req.method,
              duration,
              exceptionMessage: getExceptionMessage(err)
            },
            ...userContext
          })

          const fatalErr = new InternalServerError(
            'An unexpected error occurred'
          )

          res.status(fatalErr.status).json(
            fatalErr.getRouteError({
              showStackTrace: this._showStackTrace
            })
          )
        }
      }
    }
  }

  /**
   * Gets the context object passed to the secure handler.
   */
  private _getSecuredHandlerContext<
    THeadersSchema extends z.ZodTypeAny,
    TQuerySchema extends z.ZodTypeAny,
    TParamsSchema extends z.ZodTypeAny,
    TBodySchema extends z.ZodTypeAny,
    TResponseSchema extends z.ZodTypeAny
  >(
    req: Request,
    next: NextFunction,
    res: Response,
    durationStart: number,
    routeValidatorConfig: T.AnyRouteValidatorConfig,
    errorHandlerRef: { handler?: (err: unknown) => void }
  ): T.SecureHandlerContext<
    THeadersSchema,
    TQuerySchema,
    TParamsSchema,
    TBodySchema,
    TResponseSchema
  > {
    const originalJson = res.json.bind(res)

    /**
     * Validate the entire request object if a schema is provided.
     */
    this._validateData({
      res,
      req,
      data: req,
      schema: routeValidatorConfig.request?.schema || z.any(),
      parsingStrategy:
        routeValidatorConfig.request?.parsingStrategy ?? 'strict',
      hooks: [],
      errorMessage: 'Request object validation failed'
    })

    /**
     * Validate the headers of the request.
     */
    const validatedHeadersParams = this._validateData({
      res,
      req,
      data: req.headers,
      schema: routeValidatorConfig.headers?.schema || z.any(),
      parsingStrategy:
        routeValidatorConfig.headers?.parsingStrategy ?? 'strict',
      hooks: this._handlers.onValidateHeaders,
      errorMessage: 'Request headers params validation failed'
    })

    /**
     * Validate the query parameters of the url.
     */
    const validatedQueryParams = this._validateData({
      res,
      req,
      data: req.query,
      schema: routeValidatorConfig.query?.schema || z.any(),
      parsingStrategy: routeValidatorConfig.query?.parsingStrategy ?? 'strict',
      hooks: this._handlers.onValidateQuery,
      errorMessage: 'Request query params validation failed'
    })

    /**
     * Validate the path parameters of the url.
     */
    const validatedParams = this._validateData({
      res,
      req,
      data: req.params,
      schema: routeValidatorConfig.params?.schema || z.any(),
      parsingStrategy: routeValidatorConfig.params?.parsingStrategy ?? 'strict',
      hooks: this._handlers.onValidateParams,
      errorMessage: 'Request params validation failed'
    })

    /**
     * Validate the body of the request.
     */
    const validatedBody = this._validateData({
      res,
      req,
      data: req.body,
      schema: routeValidatorConfig.body?.schema || z.any(),
      parsingStrategy: routeValidatorConfig.body?.parsingStrategy ?? 'strict',
      hooks: this._handlers.onValidateBody,
      errorMessage: 'Request body validation failed'
    })

    /**
     * Register a user error handler to be called if an exception is thrown in the handler.
     * Passed by reference so it can be set inside the handler function.
     */
    const onError = (errorHandler: (err: unknown) => void) => {
      errorHandlerRef.handler = errorHandler
    }

    /**
     * Set a response header.
     */
    const setResHeader = (key: string, value: number | string | string[]) => {
      res.setHeader(key, value)
    }

    /**
     * Sends raw binary data via res.end().
     * Useful for sending files, PDFs, images, etc.
     */
    const sendBinary = (data: Buffer | Uint8Array | string) => {
      try {
        // Validate against response schema
        this._validateData({
          res,
          req,
          data,
          schema: routeValidatorConfig.response.schema,
          parsingStrategy:
            routeValidatorConfig.response?.parsingStrategy ?? 'strict',
          hooks: this._handlers.onValidateResponse,
          errorMessage: 'Response payload validation failed'
        })

        res.status(200)
        return res.end(data)
      } catch (error) {
        // Log response validation error with consistent structure
        const duration = `${(performance.now() - durationStart).toFixed(2)}ms`
        const userContext = this._getUserContext(req)

        if (error instanceof ValidationError) {
          const zodErrors = error.getZodErrors()

          this._getLogger(res)?.error({
            message: 'Response payload validation failed',
            metadata: {
              route: req.path,
              method: req.method,
              duration,
              exceptionMessage: getExceptionMessage(error),
              zodErrors: zodErrors ? JSON.stringify(zodErrors) : undefined
            },
            ...userContext
          })

          res.status(500)
          return originalJson(error.getRouteError())
        }

        const exception = new InternalServerError(
          'An error occurred while validating the response payload'
        )
        res.status(exception.status)
        return originalJson(exception.getRouteError())
      }
    }

    /**
     * Sends a validation error response.
     */
    const sendValidationError = (params: { error: string }) => {
      const exception = new ValidationError(params.error)
      res.status(exception.status)
      return originalJson(exception.getRouteError())
    }

    /**
     * Sends an authentication error response.
     */
    const sendAuthenticationError = (params: { error: string }) => {
      const exception = new AuthenticationError(params.error)
      res.status(exception.status)
      return originalJson(exception.getRouteError())
    }

    /**
     * Sends a not implemented error response.
     */
    const sendNotImplementedError = (params: { error: string }) => {
      const exception = new NotImplementedError(params.error)
      res.status(exception.status)
      return originalJson(exception.getRouteError())
    }

    /**
     * Sends a forbidden error response.
     */
    const sendForbiddenError = (params: { error: string }) => {
      const exception = new ForbiddenError(params.error)
      res.status(exception.status)
      return originalJson(exception.getRouteError())
    }

    /**
     * Sends a not found error response.
     */
    const sendNotFoundError = (params: { error: string }) => {
      const exception = new NotFoundError(params.error)
      res.status(exception.status)
      return originalJson(exception.getRouteError())
    }

    /**
     * Sends an internal server error response.
     */
    const sendInternalServerError = (params: { error: string }) => {
      const exception = new InternalServerError(params.error)
      res.status(exception.status)
      return originalJson(exception.getRouteError())
    }

    /**
     * Sends a bad gateway error response.
     */
    const sendBadGatewayError = (params: { error: string }) => {
      const exception = new BadGatewayError(params.error)
      res.status(exception.status)
      return originalJson(exception.getRouteError())
    }

    /**
     * Sends a service not available error response.
     */
    const sendServiceNotAvailableError = (params: {
      error: string
      status: CommonDomain.RouteErrorStatus
    }) => {
      const exception = new ServiceUnavailableError(params.error, {
        status: params.status
      })
      res.status(exception.status)
      return originalJson(exception.getRouteError())
    }

    /**
     * Sends a response with a specific HTTP status code.
     */
    const sendStatus = (status: number): Response => {
      return res.sendStatus(status)
    }

    /**
     * Redirects to a specific URL.
     */
    const redirect = (url: string) => {
      res.redirect(url)
    }

    /**
     * Calls another middleware function.
     */
    const callHandler = (
      middleware: (req: Request, res: Response, next: NextFunction) => void
    ) => {
      middleware(req, res, next)
    }

    /**
     * Extract user context from headers (requestId, userId) if available.
     */
    const userContext = this._getUserContext(req)

    /**
     * Sends a successful response with validation against the response schema.
     */
    const send = (data: z.infer<TResponseSchema>) => {
      try {
        const validatedResponseBody = this._validateData({
          res,
          req,
          data,
          schema: routeValidatorConfig.response.schema,
          // Filter invalid items by default to improve resilience
          parsingStrategy:
            routeValidatorConfig.response?.parsingStrategy ?? 'filter',
          hooks: this._handlers.onValidateResponse,
          errorMessage: 'Response payload validation failed'
        })

        res.status(200)
        return originalJson(validatedResponseBody)
      } catch (error) {
        // Log response validation error with consistent structure
        const duration = `${(performance.now() - durationStart).toFixed(2)}ms`
        const userContext = this._getUserContext(req)

        if (error instanceof ValidationError) {
          const zodErrors = error.getZodErrors()

          this._getLogger(res)?.error({
            message: 'Response payload validation failed',
            metadata: {
              route: req.path,
              method: req.method,
              duration,
              exceptionMessage: getExceptionMessage(error),
              zodErrors: zodErrors ? JSON.stringify(zodErrors) : undefined
            },
            ...userContext
          })

          res.status(500)
          return originalJson(error.getRouteError())
        }

        const exception = new InternalServerError(
          'An error occurred while validating the response payload'
        )
        res.status(exception.status)
        return originalJson(exception.getRouteError())
      }
    }

    return {
      headers: validatedHeadersParams,
      query: validatedQueryParams,
      params: validatedParams,
      body: validatedBody,
      req,
      locals: res.locals,
      next,
      setResHeader,
      send,
      sendBinary,
      sendStatus,
      redirect,
      callHandler,
      onError,
      userContext,

      // error response senders
      sendNotImplementedError,
      sendValidationError,
      sendForbiddenError,
      sendNotFoundError,
      sendInternalServerError,
      sendServiceNotAvailableError,
      sendAuthenticationError,
      sendBadGatewayError
    }
  }

  /**
   * Retrieves user context (requestId, userId) from request headers if available.
   */
  private _getUserContext(
    request: Request
  ): ValidatorMiddlewareFactoryTypes.UserContext {
    const defaultHeadersResults =
      CommonDomain.validators.DefaultReqHeadersSchema.safeParse(request.headers)

    if (!defaultHeadersResults.success) {
      return {}
    }

    const requestId = defaultHeadersResults.data['x-request-id']
    const userId =
      defaultHeadersResults.data['x-user-id'] ?? get(request, 'user.user.email')

    return {
      requestId,
      userId
    }
  }

  /**
   * Calls the handler function.
   */
  private async _callSecuredHandler(params: {
    req: Request
    res: Response
    durationStart: number
    loggerMessages: T.AnyRouteValidatorConfig['loggerMessages']
    handlerFn: () => unknown | Promise<unknown>
    errorHandlerRef: { handler?: (err: unknown) => void | Promise<void> }
  }): Promise<void> {
    const defaultHeadersResults =
      CommonDomain.validators.DefaultReqHeadersSchema.safeParse(
        params.req.headers
      )

    const userContext = defaultHeadersResults.success
      ? {
          requestId: defaultHeadersResults.data['x-request-id'],
          userId: defaultHeadersResults.data['x-user-id']
        }
      : undefined

    const duration = `${(performance.now() - params.durationStart).toFixed(2)}ms`

    try {
      // Await the handler to catch both sync and async errors
      await params.handlerFn()

      this._getLogger(params.res)?.info({
        message: params.loggerMessages.onSuccess,
        metadata: {
          route: params.req.path,
          method: params.req.method,
          duration
        },
        ...userContext
      })
    } catch (err: unknown) {
      // If there's a user error handler registered, call it first
      if (params.errorHandlerRef.handler) {
        try {
          await params.errorHandlerRef.handler(err)
          return // Success - error was handled by user
        } catch (userHandlerError) {
          // User error handler failed, log it but continue with default error handling
          this._getLogger(params.res)?.error({
            message: 'User error handler failed',
            metadata: {
              route: params.req.path,
              method: params.req.method,
              duration,
              exceptionMessage: getExceptionMessage(userHandlerError),
              stack: this._getErrorStack(userHandlerError)
            },
            ...userContext
          })
        }
      }

      this._getLogger(params.res)?.error({
        message: params.loggerMessages.onError,
        metadata: {
          route: params.req.path,
          method: params.req.method,
          duration,
          exceptionMessage: getExceptionMessage(err),
          stack: this._getErrorStack(err)
        },
        ...userContext
      })

      // If it's a CustomError, rethrow to be handled by outer middleware
      if (err instanceof CustomError) {
        throw err
      }

      throw new InternalServerError(
        getExceptionMessage(err) ?? params.loggerMessages.onError,
        {
          cause: err
        }
      )
    }
  }

  /**
   * Registers the route and its schemas in the global OpenAPI registry.
   */
  // private _registerRouteInOpenApiRegistry<
  //   TRouteValidatorConfig extends T.AnyRouteValidatorConfig
  // >(params: {
  //   method: T.Method
  //   path: RouteConfig['path']
  //   summary?: string
  //   validatorsParams: TRouteValidatorConfig
  // }) {
  //   if (!this._options.context.openAPIRegistry) {
  //     return
  //   }

  //   // Build responses - always include standard error responses
  //   const responses: RouteConfig['responses'] = {
  //     400: {
  //       description: 'Validation error',
  //       content: {
  //         'application/json': {
  //           schema: RouteErrorSchema.extend({
  //             type: z.literal('ValidationError')
  //           })
  //         }
  //       }
  //     },
  //     401: {
  //       description: 'Unauthenticated',
  //       content: {
  //         'application/json': {
  //           schema: RouteErrorSchema.extend({
  //             type: z.literal('Unauthenticated')
  //           })
  //         }
  //       }
  //     },
  //     403: {
  //       description: 'Forbidden',
  //       content: {
  //         'application/json': {
  //           schema: RouteErrorSchema.extend({
  //             type: z.literal('Forbidden')
  //           })
  //         }
  //       }
  //     },
  //     404: {
  //       description: 'Resource not found',
  //       content: {
  //         'application/json': {
  //           schema: RouteErrorSchema.extend({
  //             type: z.literal('NotFound')
  //           })
  //         }
  //       }
  //     },
  //     500: {
  //       description: 'Internal server error',
  //       content: {
  //         'application/json': {
  //           schema: RouteErrorSchema.extend({
  //             type: z.literal('InternalServerError')
  //           })
  //         }
  //       }
  //     },
  //     501: {
  //       description: 'Not implemented',
  //       content: {
  //         'application/json': {
  //           schema: RouteErrorSchema.extend({
  //             type: z.literal('NotImplemented')
  //           })
  //         }
  //       }
  //     },
  //     502: {
  //       description: 'Bad gateway',
  //       content: {
  //         'application/json': {
  //           schema: RouteErrorSchema.extend({
  //             type: z.literal('BadGateway')
  //           })
  //         }
  //       }
  //     },
  //     503: {
  //       description: 'Service unavailable',
  //       content: {
  //         'application/json': {
  //           schema: RouteErrorSchema.extend({
  //             type: z.literal('ServiceUnavailable')
  //           })
  //         }
  //       }
  //     }
  //   }

  //   // Add success response if defined
  //   responses['200'] = {
  //     description: params.validatorsParams.response.description || 'Success',
  //     content: {
  //       'application/json': {
  //         schema: params.validatorsParams.response.schema
  //       }
  //     }
  //   }

  //   this._options.context.openAPIRegistry.registerPath({
  //     method: params.method,
  //     path: params.path,
  //     summary: params.summary,
  //     request: {
  //       query: this._toZodObjectOrUndefined(
  //         params.validatorsParams.query?.schema
  //       ),
  //       params: this._toZodObjectOrUndefined(
  //         params.validatorsParams.params?.schema
  //       ),
  //       body: params.validatorsParams.body
  //         ? {
  //             description:
  //               params.validatorsParams.body.description || 'No description',
  //             content: {
  //               'application/json': {
  //                 schema: params.validatorsParams.body.schema
  //               }
  //             }
  //           }
  //         : undefined
  //     },
  //     responses
  //   })
  // }

  /**
   * Validates data against the provided Zod schema.
   */
  private _validateData<TSchema extends z.ZodType>(params: {
    res: Response
    req: Request
    data: unknown
    schema: TSchema
    parsingStrategy: T.ParsingStrategy
    hooks: T.ValidationHook[]
    errorMessage: string
  }): z.core.output<TSchema> {
    const userContext = this._getUserContext(params.req)

    const parseData = (): z.ZodSafeParseResult<z.core.output<TSchema>> => {
      if (
        params.parsingStrategy === 'filter' &&
        Array.isArray(params.data) &&
        params.schema instanceof z.ZodArray
      ) {
        // Use the element schema to filter individual items
        const elementSchema = params.schema.def.element as z.ZodType
        const { validItems, invalidItems } = filterInvalids(
          params.data,
          elementSchema
        )
        const invalidItemsIds = invalidItems
          .map(item => get(item, 'id') || get(item, '_id') || get(item, 'name'))
          .filter(isDefined)

        if (invalidItems.length) {
          this._getLogger(params.res)?.warn({
            message:
              'Some items were removed during array validation due to schema mismatch',
            metadata: {
              route: params.res.req?.path,
              method: params.res.req?.method,
              invalidItemsIds
            },
            ...userContext
          })
        }

        return {
          success: true,
          data: validItems as z.core.output<TSchema>
        }
      }
      return params.schema.safeParse(params.data)
    }

    const validatedData = parseData()

    // Call factory handlers if any
    params.hooks.forEach(factoryHandler => {
      factoryHandler(params.schema, validatedData)
    })

    if (!validatedData.success) {
      throw new ValidationError(params.errorMessage, validatedData.error)
    }

    return validatedData.data
  }

  /**
   * Returns true if stack traces should be logged, false otherwise.
   */
  private get _showStackTrace(): boolean {
    return this._options.context.isProduction !== true
  }

  /**
   * Keeps raw stack traces in server logs while response serialization can
   * independently hide parsed stack metadata in production.
   */
  private _getErrorStack(error: unknown): string | undefined {
    if (error instanceof InternalServerError && error.cause instanceof Error) {
      return error.cause.stack
    }

    return error instanceof Error ? error.stack : undefined
  }
}
