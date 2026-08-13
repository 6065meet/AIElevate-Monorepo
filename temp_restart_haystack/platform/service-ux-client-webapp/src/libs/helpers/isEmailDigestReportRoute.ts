import { ROUTES } from '@/src/config/routeConstants'
import { matchesRoute } from './requiresAuth'

/**
 * Utility to check if the current path is the email digest report route.
 * These routes manage their own full-page layout and background.
 */
export function isEmailDigestReportRoute(pathname: string): boolean {
  return matchesRoute(pathname, ROUTES.EMAIL_DIGEST_REPORT)
}
