import type { NextFunction, Request, Response } from 'express'
import type { z } from 'zod'

/**
 * Logger interface consumed by validator middleware.
 */
type Logger = {
  info: (params: {
    message: string
    metadata?: Record<string, unknown>
  }) => void
  error: (params: {
    message: string
    metadata?: Record<string, unknown>
  }) => void
}

/**
 * Schema wrapper used in route validator configs.
 */
type SchemaConfig<TSchema extends z.ZodTypeAny> = {
  schema: TSchema
}

/**
 * Validation config for a single route.
 */
type RouteValidatorConfig<
  TQuery extends z.ZodTypeAny,
  TParams extends z.ZodTypeAny,
  TBody extends z.ZodTypeAny,
  TResponse extends z.ZodTypeAny
> = {
  method: string
  path: string
  summary?: string
  query?: SchemaConfig<TQuery>
  params?: SchemaConfig<TParams>
  body?: SchemaConfig<TBody>
  response: SchemaConfig<TResponse>
  loggerMessages: {
    onSuccess: string
    onError: string
  }
}

/**
 * Handler context exposed to secured route handlers.
 */
type Context<TQuery, TParams, TBody, TResponse> = {
  req: Request
  res: Response
  next: NextFunction
  locals: Response['locals']
  query: TQuery
  params: TParams
  body: TBody
  send: (data: TResponse) => Response
  sendStatus: (status: number) => Response
}

/**
 * Factory options for validator middleware creation.
 */
type FactoryOptions = {
  context: {
    getLogger?: (res: Response) => Logger | undefined
  }
}

/**
 * Produces typed validators around route handlers.
 */
export class ValidatorMiddlewareFactory {
  private readonly options: FactoryOptions

  constructor(options: FactoryOptions) {
    this.options = options
  }

  /**
   * Creates a route validation wrapper function.
   */
  create() {
    return this.withValidators.bind(this)
  }

  /**
   * Wraps handlers with request/response validation.
   */
  private withValidators<
    TQuery extends z.ZodTypeAny,
    TParams extends z.ZodTypeAny,
    TBody extends z.ZodTypeAny,
    TResponse extends z.ZodTypeAny
  >(config: RouteValidatorConfig<TQuery, TParams, TBody, TResponse>) {
    return (
      handler: (
        context: Context<
          z.infer<TQuery>,
          z.infer<TParams>,
          z.infer<TBody>,
          z.infer<TResponse>
        >
      ) => Promise<void> | void
    ) => {
      return async (req: Request, res: Response, next: NextFunction) => {
        const logger = this.options.context.getLogger?.(res)

        try {
          const queryResult = config.query
            ? config.query.schema.safeParse(req.query)
            : ({ success: true, data: {} } as const)

          if (!queryResult.success) {
            res.status(400).json({
              data: null,
              error: {
                code: 'BAD_QUERY',
                message: 'Invalid query parameters',
                details: queryResult.error.flatten()
              },
              meta: { requestId: res.locals.requestId }
            })
            return
          }

          const paramsResult = config.params
            ? config.params.schema.safeParse(req.params)
            : ({ success: true, data: {} } as const)

          if (!paramsResult.success) {
            res.status(400).json({
              data: null,
              error: {
                code: 'BAD_PARAMS',
                message: 'Invalid path parameters',
                details: paramsResult.error.flatten()
              },
              meta: { requestId: res.locals.requestId }
            })
            return
          }

          const bodyResult = config.body
            ? config.body.schema.safeParse(req.body)
            : ({ success: true, data: {} } as const)

          if (!bodyResult.success) {
            res.status(400).json({
              data: null,
              error: {
                code: 'BAD_BODY',
                message: 'Invalid request body',
                details: bodyResult.error.flatten()
              },
              meta: { requestId: res.locals.requestId }
            })
            return
          }

          await handler({
            req,
            res,
            next,
            locals: res.locals,
            query: queryResult.data as z.infer<TQuery>,
            params: paramsResult.data as z.infer<TParams>,
            body: bodyResult.data as z.infer<TBody>,
            send: data => {
              const responseResult = config.response.schema.safeParse(data)

              if (!responseResult.success) {
                res.status(500).json({
                  data: null,
                  error: {
                    code: 'RESPONSE_VALIDATION_FAILED',
                    message: 'Response does not match schema',
                    details: responseResult.error.flatten()
                  },
                  meta: { requestId: res.locals.requestId }
                })
                return res
              }

              logger?.info({
                message: config.loggerMessages.onSuccess,
                metadata: {
                  method: config.method,
                  path: config.path,
                  summary: config.summary
                }
              })

              return res.json({
                data: responseResult.data,
                meta: { requestId: res.locals.requestId },
                error: null
              })
            },
            sendStatus: status => res.sendStatus(status)
          })
        } catch (error) {
          logger?.error({
            message: config.loggerMessages.onError,
            metadata: {
              method: config.method,
              path: config.path,
              error: error instanceof Error ? error.message : String(error)
            }
          })
          next(error)
        }
      }
    }
  }
}
