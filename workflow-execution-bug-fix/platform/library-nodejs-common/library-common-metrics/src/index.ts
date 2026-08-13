import type { AxiosInstance, AxiosResponse } from 'axios'
import type { Express, NextFunction, Request, Response, Send } from 'express'
import client, {
  type Counter,
  type Histogram,
  type Registry
} from 'prom-client'
import type { z } from 'zod'
import type { AxiosStaticValidator } from '@/library-common-resources/clients/axios'
import {
  safeParsePayload
} from '@/library-common-resources/utils/guards/parsePayload'
import { getSchemaName } from '@/library-common-resources/utils/logging/getSchemaName'

export type Metrics = {
  http: {
    server: {
      request: {
        counter: Counter
        duration: Histogram
      }
      validation: {
        request: Counter
        response: Counter
      }
    }
    client: {
      request: {
        counter: Counter
        duration: Histogram
      }
      validation: {
        request: Counter
        response: Counter
      }
    }
  }
}

export type HttpRequestMetricLabels = {
  method: string
  endpoint: string
  status_code?: string
  error?: string
}

export type HttpType = 'server' | 'client'
export type HttpPayloadType = 'request' | 'response'

/**
 * HTTP request counter metric
 */
export function httpRequestCounter(type: HttpType, ...registries: Registry[]) {
  return new client.Counter({
    name: `${type}_http_requests_total`,
    help: `Total number of ${type} requests`,
    labelNames: [
      'method',
      'endpoint',
      'status_code',
      'error'
    ] satisfies (keyof HttpRequestMetricLabels)[],
    registers: registries
  })
}

/**
 * HTTP request duration histogram metric
 */
export function httpRequestDuration(type: HttpType, ...registries: Registry[]) {
  return new client.Histogram({
    name: `${type}_http_request_duration_seconds`,
    help: `Request processing time for ${type} requests`,
    labelNames: [
      'method',
      'endpoint',
      'status_code',
      'error'
    ] satisfies (keyof HttpRequestMetricLabels)[],
    registers: registries
  })
}

export function httpValidationErrorCounter(
  type: HttpType,
  payloadType: HttpPayloadType,
  ...registries: Registry[]
) {
  return new client.Counter({
    name: `${type}_http_${payloadType}_validation_errors_total`,
    help: `Total number of ${type} ${payloadType} validation errors`,
    labelNames: ['schema', 'issue_path', 'issue_code'],
    registers: registries
  })
}

export class CommonMetrics {
  private readonly registry: Registry
  private readonly metrics: Metrics

  constructor(metricsRegistry: Registry = new client.Registry()) {
    this.registry = metricsRegistry
    client.collectDefaultMetrics({ register: this.registry })
    this.metrics = {
      http: {
        server: {
          request: {
            counter: httpRequestCounter('server', this.registry),
            duration: httpRequestDuration('server', this.registry)
          },
          validation: {
            request: httpValidationErrorCounter(
              'server',
              'request',
              this.registry
            ),
            response: httpValidationErrorCounter(
              'server',
              'response',
              this.registry
            )
          }
        },
        client: {
          request: {
            counter: httpRequestCounter('client', this.registry),
            duration: httpRequestDuration('client', this.registry)
          },
          validation: {
            request: httpValidationErrorCounter(
              'client',
              'request',
              this.registry
            ),
            response: httpValidationErrorCounter(
              'client',
              'response',
              this.registry
            )
          }
        }
      }
    }
  }

  public createMetricsRoute = (app: Express) => {
    app.get('/metrics', async (_req: Request, res: Response) => {
      res.setHeader('Content-Type', this.registry.contentType)
      res.end(await this.registry.metrics())
    })
  }

  // WARNING: Adding these metrics can add significant cost to our
  // Grafana/Prometheus setup - @tomeara (2025-09-22)
  public addMetricsMiddleware = (app: Express) => {
    app.use(this.trackHttpRequest)
  }

  /**
   * Express middleware to track HTTP requests
   */
  public trackHttpRequest = (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    const routePattern = req.route?.path || req.path

    const end = this.metrics.http.server.request.duration
      .labels({
        method: req.method,
        endpoint: routePattern,
        status_code: res.statusCode.toString()
      })
      .startTimer()

    res.on('finish', () => {
      const labels: HttpRequestMetricLabels = {
        method: req.method,
        endpoint: routePattern,
        status_code: res.statusCode.toString()
      }

      end()
      this.metrics.http.server.request.counter.labels(labels).inc()
    })

    next()
  }

  public trackApiParamValidation<T extends z.ZodTypeAny>(
    schema: T,
    validatedResult: z.ZodSafeParseResult<z.core.output<T>>
  ) {
    this._trackApiValidation<T>(
      schema,
      validatedResult,
      this.metrics.http.server.validation.request
    )
  }

  public trackApiBodyValidation<T extends z.ZodTypeAny>(
    schema: T,
    validatedResult: z.ZodSafeParseResult<z.core.output<T>>
  ) {
    this._trackApiValidation<T>(
      schema,
      validatedResult,
      this.metrics.http.server.validation.request
    )
  }

  public trackApiResponseValidation<T extends z.ZodTypeAny>(
    schema: T,
    validatedResult: z.ZodSafeParseResult<z.core.output<T>>
  ) {
    this._trackApiValidation<T>(
      schema,
      validatedResult,
      this.metrics.http.server.validation.response
    )
  }

  private _trackApiValidation<T extends z.ZodTypeAny>(
    schema: T,
    validatedResult: z.ZodSafeParseResult<z.core.output<T>>,
    counter: Counter
  ) {
    if (!validatedResult.success) {
      validatedResult.error.issues.forEach(issue => {
        counter
          .labels(getSchemaName(schema), issue.path.join('.'), issue.code)
          .inc()
      })
    }
  }

  public trackApiParsePayloadSafe<
    I extends z.ZodTypeAny,
    O extends z.ZodTypeAny
  >(reqSchema: I, resSchema: O) {
    return (req: Request, res: Response, next: NextFunction) => {
      const reqErrorCounter = this.metrics.http.server.validation.request
      const resErrorCounter = this.metrics.http.server.validation.response

      safeParsePayload(reqSchema, req.body, reqErrorCounter)

      const originalJson = res.json

      res.json = function (data: Send) {
        safeParsePayload(resSchema, data, resErrorCounter)
        return originalJson.call(this, data)
      }

      next()
    }
  }

  /**
   * Axios interceptor to track HTTP requests
   */
  public trackAxiosRequest = (axiosInstance: AxiosInstance) => {
    axiosInstance.interceptors.response.use(
      (res: AxiosResponse) => {
        const fulfilledLabels: HttpRequestMetricLabels = {
          method: res.request.method,
          endpoint: res.request.path,
          status_code: res.status.toString()
        }
        this.metrics.http.client.request.counter.labels(fulfilledLabels).inc()
        return res
      },
      (error: any) => {
        const rejectedLabels: HttpRequestMetricLabels =
          createHttpMetricLabels(error)
        this.metrics.http.client.request.counter.labels(rejectedLabels).inc()
        return Promise.reject(error)
      }
    )
  }

  public trackAxiosValidation(axiosValidator: AxiosStaticValidator) {
    axiosValidator.reqErrorCounter = this.metrics.http.client.validation.request
    axiosValidator.resErrorCounter =
      this.metrics.http.client.validation.response
  }
}

export const createHttpMetricLabels = (error: any): HttpRequestMetricLabels => {
  return {
    method: error?.request?.method ?? error?.config?.method ?? 'unknown',
    endpoint: error?.request?.path ?? error?.config?.url ?? 'unknown',
    status_code:
      error?.response?.status?.toString() ??
      error?.status?.toString() ??
      'unknown',
    error: error?.name ?? error?.message ?? 'unknown'
  }
}

// Singleton instance
export const commonMetrics = new CommonMetrics()
