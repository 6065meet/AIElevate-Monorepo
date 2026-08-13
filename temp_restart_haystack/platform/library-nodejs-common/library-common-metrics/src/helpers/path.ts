import type { Request } from 'express'

/**
 * Normalizes the metrics endpoint path and guarantees a usable absolute path.
 */
export function normalizeMetricsPath(metricsPath: string): string {
  const cleaned = metricsPath.trim()
  if (cleaned.length === 0 || cleaned === '/') {
    return '/metrics'
  }

  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`
}

/**
 * Removes query string and trailing slash to stabilize route matching.
 */
export function normalizePathname(pathname: string): string {
  const withoutQuery = pathname.split('?')[0] || '/'
  const withoutTrailingSlash =
    withoutQuery.length > 1 && withoutQuery.endsWith('/')
      ? withoutQuery.slice(0, -1)
      : withoutQuery

  return withoutTrailingSlash || '/'
}

/**
 * Builds a low-cardinality route label from the first URL path segment.
 */
export function defaultRouteLabeler(request: Request): string {
  const normalizedPathname = normalizePathname(
    request.originalUrl || request.url || '/'
  )
  const pathSegments = normalizedPathname.split('/').filter(Boolean)

  if (pathSegments.length === 0) {
    return '/'
  }

  return `/${pathSegments[0]}`
}
