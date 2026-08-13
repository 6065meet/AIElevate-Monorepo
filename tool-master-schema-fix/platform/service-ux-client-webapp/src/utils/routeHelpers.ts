import { ensureValue } from '@/library-common-resources/utils/guards'
import type { ValidRoutePath } from '@/src/types/router'

/**
 * Check if the current route is the claim flow route
 */
export function isOnClaimFlowRoute(): boolean {
  return window.location.pathname.startsWith(
    ensureValue<ValidRoutePath>('/claim-flow')
  )
}

/**
 * Check if the current pathname matches a specific route pattern with dynamic params.
 * Can optionally validate that extracted param values match expected values.
 * This is useful for route guards to prevent URL updates when navigating away.
 *
 * @param routePattern - The route pattern with $param placeholders (e.g., '/true-pay/standard-charges')
 * @param expectedParams - Optional object with expected param values (e.g., { contractId: '123' })
 * @param pathname - The pathname to check (defaults to window.location.pathname)
 * @returns true if the pathname matches the route pattern and params (if provided)
 *
 * @example
 * matchesRoutePattern('/true-pay/standard-charges')
 * // Returns true for /true-pay/contract-details/123/standard-charges
 * // Returns false for /true-pay/contract-details/123/other-tab
 *
 * @example
 * matchesRoutePattern(
 *   '/true-pay/standard-charges',
 *   window.location.pathname,
 *   { contractId: '123' }
 * )
 * // Returns true only for /true-pay/contract-details/123/standard-charges
 * // Returns false for /true-pay/contract-details/456/standard-charges (different contractId)
 */
export function matchesRoutePattern(
  routePattern: ValidRoutePath,
  expectedParams?: Record<string, string>,
  pathname: string = window.location.pathname
): boolean {
  const normalizedRoutePattern =
    routePattern.length > 1 ? routePattern.replace(/\/+$/, '') : routePattern
  const normalizedPathname =
    pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname

  // Convert route pattern to regex:
  // 1. Replace $params with named capture groups
  // 2. Escape regex special chars
  // 3. Replace placeholders with the actual regex pattern
  const PLACEHOLDER = '___PARAM___'

  // Extract param names from the route pattern
  const paramNames: string[] = []
  const patternWithPlaceholders = normalizedRoutePattern.replace(
    /\$([^/]+)/g,
    (_, paramName) => {
      paramNames.push(paramName)
      return PLACEHOLDER
    }
  )

  const regexPattern = patternWithPlaceholders
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&') // Escape regex special chars
    .replace(new RegExp(PLACEHOLDER, 'g'), '([^/]+)') // Replace placeholder with capture group

  const regex = new RegExp(`^${regexPattern}$`)
  const match = regex.exec(normalizedPathname)

  if (!match) {
    return false
  }

  // If expectedParams provided, validate extracted params match
  if (expectedParams) {
    for (let i = 0; i < paramNames.length; i++) {
      const paramName = paramNames[i]
      const extractedValue = match[i + 1] // +1 because match[0] is the full match
      const expectedValue = expectedParams[paramName]

      if (expectedValue !== undefined && extractedValue !== expectedValue) {
        return false
      }
    }
  }

  return true
}
