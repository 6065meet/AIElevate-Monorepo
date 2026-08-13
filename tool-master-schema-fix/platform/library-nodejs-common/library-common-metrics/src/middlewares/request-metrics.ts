import type { Request, RequestHandler } from 'express'
import type { Counter, Gauge, Histogram } from 'prom-client'
import { normalizePathname } from '../helpers/path'
import type { HttpMetricLabels } from '../metrics/types'

/**
 * Dependencies required to construct request metrics middleware.
 */
interface RequestMetricsMiddlewareOptions {
  ignoredRoutes: Array<string | RegExp>
  routeLabeler: (request: Request) => string
  httpRequestsTotal: Counter<HttpMetricLabels>
  httpRequestDurationSeconds: Histogram<HttpMetricLabels>
  httpRequestsInFlight: Gauge
}

/**
 * Creates an Express middleware that records request count and duration metrics.
 */
export function createRequestMetricsMiddleware(
  options: RequestMetricsMiddlewareOptions
): RequestHandler {
  const {
    ignoredRoutes,
    routeLabeler,
    httpRequestsTotal,
    httpRequestDurationSeconds,
    httpRequestsInFlight
  } = options

  return (request, response, next) => {
    const requestPath = normalizePathname(
      request.path || request.originalUrl || request.url || '/'
    )

    const shouldIgnoreRoute = ignoredRoutes.some(route => {
      if (typeof route === 'string') {
        return normalizePathname(route) === requestPath
      }

      // Global/sticky regexes keep internal state via lastIndex; reset to keep matching deterministic.
      route.lastIndex = 0
      return route.test(requestPath)
    })

    if (shouldIgnoreRoute) {
      return next()
    }

    const startedAt = process.hrtime.bigint()
    httpRequestsInFlight.inc()
    let metricsRecorded = false
    let inFlightDecremented = false

    const decrementInFlight = () => {
      if (inFlightDecremented) {
        return
      }

      inFlightDecremented = true
      httpRequestsInFlight.dec()
    }

    const observeOnFinish = () => {
      if (metricsRecorded) {
        return
      }
      metricsRecorded = true

      const durationSeconds =
        Number(process.hrtime.bigint() - startedAt) / 1_000_000_000
      const status = String(response.statusCode)
      const method = request.method
      const route = routeLabeler(request)

      httpRequestsTotal.inc({ method, status, route })
      httpRequestDurationSeconds.observe(
        { method, status, route },
        durationSeconds
      )

      decrementInFlight()
    }

    const handleClose = () => {
      decrementInFlight()
    }

    response.once('finish', observeOnFinish)
    response.once('close', handleClose)

    next()
  }
}
