import { ROUTES } from '@/src/routes/config/routeConstants'

/**
 * Utility function to check if the current path is a print route.
 * Print routes are identified by:
 * 1. Starting with /print/
 * 2. Being the legacy /dashboard-print route
 * 3. Having ?print=true in the query string
 *
 * @param pathname - The pathname to check (defaults to window.location.pathname)
 * @param search - The search string to check (defaults to window.location.search)
 * @returns true if any of the print route conditions are met
 */
export function isPrintRoute(
  pathname: string = window.location.pathname,
  search: string = window.location.search
): boolean {
  return (
    pathname.startsWith('/print/') ||
    pathname === ROUTES.DASHBOARD_PRINT ||
    search.includes('print=true')
  )
}
