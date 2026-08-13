import type { RequestHandler } from 'express'
import type { Registry } from 'prom-client'
import { normalizePathname } from '../helpers/path'

/**
 * Creates an Express middleware that serves the Prometheus metrics payload.
 */
export function createMetricsEndpointMiddleware(
  registry: Registry,
  metricsPath: string
): RequestHandler {
  return async (request, response, next) => {
    const requestPath = normalizePathname(
      request.path || request.originalUrl || request.url || '/'
    )

    if (request.method !== 'GET' || requestPath !== metricsPath) {
      return next()
    }

    try {
      response.set('Content-Type', registry.contentType)
      response.end(await registry.metrics())
      return
    } catch (error) {
      next(error)
      return
    }
  }
}
