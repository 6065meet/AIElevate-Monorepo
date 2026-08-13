import { ROUTES } from '@/src/config/routeConstants'
import type { ValidRoutePath } from '@/src/types/router'

const ANON_PATHS: ValidRoutePath[] = [
  ROUTES.LOGIN,
  ROUTES.INTERNAL_LOGIN,
  ROUTES.LOGIN_RETURN,
  ROUTES.EMAIL_DIGEST_REPORT
]

/**
 * Matches a pathname against a route pattern that may contain TanStack Router params ($param)
 * Handles proper escaping of regex metacharacters
 */
export function matchesRoute(pathname: string, routePattern: string): boolean {
  const pathStr = String(routePattern)
  // First escape regex metacharacters so route paths are treated literally
  const escapedPath = pathStr.replace(/[.+?^${}()|[\]\\]/g, '\\$&')
  // Convert TanStack Router param syntax ($param) to regex pattern
  const pattern = escapedPath.replace(/\\\$[a-zA-Z_]\w*/g, '[^/]+')
  const regex = new RegExp(`^${pattern}$`)
  return regex.test(pathname)
}

/**
 * Determines if a pathname requires authentication
 * Handles TanStack Router parameterized routes (e.g., $reportId)
 */
export function requiresAuth(pathname: string): boolean {
  return !ANON_PATHS.some(path => matchesRoute(pathname, path))
}
