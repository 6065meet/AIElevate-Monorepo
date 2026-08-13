import type { NextFunction, Request, Response } from 'express'
import type { ZodObject, ZodPipe, z } from 'zod'
import type { CommonDomain } from '../../../validators/domains/Common'

/**
 * TypeScript definitions for ValidatorMiddlewareFactory
 *
 * This module provides comprehensive type definitions for creating type-safe Express middlewares
 * with automatic request/response validation using Zod schemas and OpenAPI documentation generation.
 */
export namespace ValidatorMiddlewareFactoryTypes {
  // Same type as in openapi-registry.d.ts for params and query
  /** Zod schema types that can be used for request parameters and query validation */
  export type ZodObjectWithEffect = ZodObject | ZodPipe

  /**
   * Factory configuration types
   */

  /**
   * Hook function called during validation phases for custom processing
   * @param schema - The Zod schema being validated against
   * @param validatedResult - The result of the validation (success or failure with errors)
   */
  export type ValidationHook = <TSchema extends z.ZodType>(
    schema: TSchema,
    validatedResult: z.ZodSafeParseResult<z.core.output<TSchema>>
  ) => void

  /**
   * Collection of validation hooks for different request parts
   * Each array can contain multiple hooks that will be called in sequence
   */
  export type ValidationHooks = {
    /** Hooks called after headers parameter validation */
    onValidateHeaders: ValidationHook[]
    /** Hooks called after query parameter validation */
    onValidateQuery: ValidationHook[]
    /** Hooks called after path parameter validation */
    onValidateParams: ValidationHook[]
    /** Hooks called after request body validation */
    onValidateBody: ValidationHook[]
    /** Hooks called after response payload validation */
    onValidateResponse: ValidationHook[]
  }

  /**
   * Logger interface for the middleware factory
   * Used for logging validation success/failure and performance metrics
   */
  export type Logger = {
    /** Log informational messages (e.g., successful operations) */
    info: (params: {
      message: string
      metadata?: Record<string, unknown>
    }) => void
    /** Log warning messages (e.g., potential issues, deprecated usage) */
    warn: (params: {
      message: string
      metadata?: Record<string, unknown>
    }) => void
    /** Log error messages (e.g., validation failures, exceptions) */
    error: (params: {
      message: string
      metadata?: Record<string, unknown>
    }) => void
  }

  /**
   * Context dependencies required by the ValidatorMiddlewareFactory
   */
  export type ValidatorMiddlewareFactoryContext = {
    /** Optional OpenAPI registry to automatically register routes and generate API documentation */
    // openAPIRegistry?: OpenAPIRegistry
    /** Logger instance for recording middleware operations and errors */
    getLogger?: (res: Response) => Logger
    /** Hide exception details in production - True by default */
    isProduction?: boolean
  }

  /**
   * Configuration options for creating a ValidatorMiddlewareFactory instance
   */
  export type ValidatorMiddlewareFactoryOptions = {
    /** Required context dependencies */
    context: ValidatorMiddlewareFactoryContext
    /** Optional validation hooks for custom processing during validation phases */
    handlers?: Partial<ValidationHooks>
  }

  /**
   * Route validation configuration types
   */

  export type UserContext = {
    requestId?: string
    userId?: string
  }

  /**
   * Parsing strategies for handling invalid data in arrays
   */
  export type ParsingStrategy = 'strict' | 'filter'

  /**
   * Configuration for a single API schema (query, params, body, or response)
   */
  export type ApiSchemaConfig<TSchema extends z.ZodTypeAny> = {
    /** Zod schema used for validation */
    schema: TSchema
    /** Human-readable description for API documentation */
    description?: string
    /** Parsing strategies allowing to filter invalid objects from an array */
    parsingStrategy?: ParsingStrategy
  }

  /**
   * Complete configuration for route validation including all request/response parts
   */
  export type RouteValidatorConfig<
    TRequestSchema extends z.ZodTypeAny,
    THeadersSchema extends z.ZodTypeAny,
    TQuerySchema extends z.ZodTypeAny,
    TParamsSchema extends z.ZodTypeAny,
    TBodySchema extends z.ZodTypeAny,
    TResponseSchema extends z.ZodTypeAny
  > = {
    /** HTTP method (get, post, put, delete, etc.) */
    method: Method
    /** Route path pattern (e.g., '/users/:id') */
    path: string
    /** Optional summary for API documentation */
    summary?: string
    /** Optional schema for request validation */
    request?: ApiSchemaConfig<TRequestSchema>
    /** Optional schema for headers validation */
    headers?: ApiSchemaConfig<THeadersSchema>
    /** Optional schema for query validation */
    query?: ApiSchemaConfig<TQuerySchema>
    /** Optional schema for path validation */
    params?: ApiSchemaConfig<TParamsSchema>
    /** Optional schema for body validation */
    body?: ApiSchemaConfig<TBodySchema>
    /** Required schema for response validation */
    response: ApiSchemaConfig<TResponseSchema>
    /** Custom log messages for success and error scenarios */
    loggerMessages: {
      /** Message logged when the handler completes successfully */
      onSuccess: string
      /** Message logged when the handler throws an exception */
      onError: string
    }
  }

  /** Type alias for RouteValidatorConfig with any schema types (used internally) */
  export type AnyRouteValidatorConfig = RouteValidatorConfig<
    any,
    any,
    any,
    any,
    any,
    any
  >

  /**
   * Error response helper functions.
   * These provide standardized error responses with proper HTTP status codes
   */
  export type ErrorResponse = {
    /** Send a 400 Bad Request validation error response */
    sendValidationError: (params: { error: string }) => Response
    /** Send a 401 Unauthenticated error response */
    sendAuthenticationError: (params: { error: string }) => Response
    /** Send a 403 Forbidden error response */
    sendForbiddenError: (params: { error: string }) => Response
    /** Send a 404 Not Found error response */
    sendNotFoundError: (params: { error: string }) => Response
    /** Send a 501 Not Implemented error response */
    sendNotImplementedError: (params: { error: string }) => Response
    /** Send a 500 Internal Server Error response */
    sendInternalServerError: (params: { error: string }) => Response
    /** Send a 502 Bad Gateway error response */
    sendBadGatewayError: (params: { error: string }) => Response
    /** Send a 503 Service Unavailable error response */
    sendServiceNotAvailableError: (params: {
      error: string
      status: CommonDomain.RouteErrorStatus
    }) => Response
  }

  /**
   * Context object passed to the secure handler.
   * Contains validated and typed request data plus helper functions
   */
  export type SecureHandlerContext<
    THeadersSchema extends z.ZodTypeAny,
    TQuerySchema extends z.ZodTypeAny,
    TParamsSchema extends z.ZodTypeAny,
    TBodySchema extends z.ZodTypeAny,
    TResponseSchema extends z.ZodTypeAny
  > = {
    /** Validated and typed headers parameters */
    headers: z.infer<THeadersSchema>
    /** Validated and typed query parameters */
    query: z.infer<TQuerySchema>
    /** Validated and typed path parameters */
    params: z.infer<TParamsSchema>
    /** Validated and typed request body */
    body: z.infer<TBodySchema>
    /** Original Express Request object with validated data */
    req: Request
    /** Response locals objects */
    locals: Response['locals']
    /** Express NextFunction for middleware chaining */
    next: NextFunction
    /** Set a response header */
    setResHeader: (key: string, value: number | string | string[]) => void
    /** Type-safe response sender that validates response payload against schema */
    send: (data: z.infer<TResponseSchema>) => Response
    /** Send raw binary data (for files, PDFs, images, etc.) */
    sendBinary: (data: Buffer | Uint8Array | string) => Response
    /** Respond with a specific HTTP status code */
    sendStatus: (status: number) => Response
    /** Return a redirect response */
    redirect: (url: string) => void
    /** Call another middleware */
    callHandler: (
      middleware: (req: Request, res: Response, next: NextFunction) => void
    ) => void
    /** Register a custom error handler that will be called if the handler throws an error */
    onError: (errorHandler: (err: unknown) => void) => void
    /** Expose user context from request */
    userContext: UserContext
  } & ErrorResponse

  /**
   * Handler function after validation is complete.
   * Receives a fully typed context with validated request data and helper functions.
   * Can return a value or a Promise for async operations.
   */
  export type SecuredHandler<
    THeadersSchema extends z.ZodTypeAny,
    TQuerySchema extends z.ZodTypeAny,
    TParamsSchema extends z.ZodTypeAny,
    TBodySchema extends z.ZodTypeAny,
    TResponseSchema extends z.ZodTypeAny
  > = (
    context: SecureHandlerContext<
      THeadersSchema,
      TQuerySchema,
      TParamsSchema,
      TBodySchema,
      TResponseSchema
    >
  ) => unknown | Promise<unknown>

  export type Method =
    | 'get'
    | 'post'
    | 'put'
    | 'delete'
    | 'patch'
    | 'head'
    | 'options'
    | 'trace'
}
