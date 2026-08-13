import type { ValidRoutePath } from '@/src/types/router'

// Routes under this prefix are considered anonymous by convention.
// Route validity is handled by the router itself; auth gating only checks the prefix.
const PUBLIC_ANON_PATH_PREFIX = '/public/'

// Login endpoints are special-case anonymous routes and may never move under /public/*.
const LOGIN_PATHS: ValidRoutePath[] = [
  '/login',
  '/internal-login',
  '/login/return'
]

// Transitional anonymous routes kept for backward compatibility.
const LEGACY_ANON_PATHS: ValidRoutePath[] = ['/email-digest-report/$reportId']

/**
 * Matches a pathname against a route pattern that may contain TanStack Router params ($param)
 * Handles proper escaping of regex metacharacters
 */
export function matchesRoute(pathname: string, routePattern: string): boolean {
  const normalizedPathname = normalizePathname(pathname)
  const pathStr = String(routePattern)
  // First escape regex metacharacters so route paths are treated literally
  const escapedPath = pathStr.replace(/[.+?^${}()|[\]\\]/g, '\\$&')
  // Convert TanStack Router param syntax ($param) to regex pattern
  const pattern = escapedPath.replace(/\\\$[a-zA-Z_]\w*/g, '[^/]+')
  const regex = new RegExp(`^${pattern}$`)
  return regex.test(normalizedPathname)
}

// Normalizes incoming browser pathnames to avoid false negatives caused by
// optional trailing slashes (for example, /login/ should match /login).
// Root (/) is preserved as-is.
function normalizePathname(pathname: string): string {
  if (pathname.length <= 1) return pathname
  if (!pathname.endsWith('/')) return pathname

  return pathname.slice(0, -1)
}

// Checks whether a pathname matches any convention-based /public/* anonymous route.
function isPublicAnonPath(pathname: string): boolean {
  return normalizePathname(pathname).startsWith(PUBLIC_ANON_PATH_PREFIX)
}

/**
 * Determines if a pathname requires authentication.
 * Decision order:
 * 1) login paths are always anonymous
 * 2) any route under /public/* is anonymous by convention
 * 3) legacy anonymous paths are checked last for backwards compatibility
 */
export function requiresAuth(pathname: string): boolean {
  if (LOGIN_PATHS.some(path => matchesRoute(pathname, path))) return false

  if (isPublicAnonPath(pathname)) return false

  return !LEGACY_ANON_PATHS.some(path => matchesRoute(pathname, path))
}
