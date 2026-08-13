import type { Request } from 'express'
import { normalizeMetricsPath, normalizePathname } from '../helpers/path'
import { DEFAULT_REQUEST_DURATION_BUCKETS } from './default-buckets'
import type { CommonMetricsOptions } from './types'

const BASE_IGNORED_ROUTES = [
  '/favicon.ico',
  '/health',
  '/healthz',
  '/ready',
  '/readyz',
  '/live',
  '/livez'
]

/**
 * Builds a default list of low-value routes to ignore for API/BFF services.
 */
export function createDefaultIgnoredRoutes(metricsPath = '/metrics'): string[] {
  const normalizedMetricsPath = normalizeMetricsPath(metricsPath)
  return [normalizedMetricsPath, ...BASE_IGNORED_ROUTES]
}

/**
 * Produces a route label for BFF/API paths by skipping API/version prefixes.
 */
export function bffRouteLabeler(request: Request): string {
  const normalizedPathname = normalizePathname(
    request.originalUrl || request.url || '/'
  )
  const segments = normalizedPathname.split('/').filter(Boolean)

  if (segments.length === 0) {
    return '/'
  }

  const withoutApiPrefix = segments.filter(
    segment => segment !== 'api' && !/^v\d+$/.test(segment)
  )

  return `/${withoutApiPrefix[0] ?? segments[0]}`
}

/**
 * Creates a production-friendly preset for BFF services with bounded labels.
 */
export function createBffMetricsOptions(
  overrides: Partial<CommonMetricsOptions> = {}
): CommonMetricsOptions {
  const metricsPath = normalizeMetricsPath(overrides.metricsPath ?? '/metrics')
  const ignoredRoutes = [
    ...createDefaultIgnoredRoutes(metricsPath),
    ...(overrides.ignoredRoutes ?? [])
  ]

  return {
    ...overrides,
    metricsPath,
    collectDefaultMetrics: overrides.collectDefaultMetrics ?? false,
    ignoredRoutes,
    routeLabeler: overrides.routeLabeler ?? bffRouteLabeler,
    requestDurationBuckets:
      overrides.requestDurationBuckets ?? DEFAULT_REQUEST_DURATION_BUCKETS
  }
}
