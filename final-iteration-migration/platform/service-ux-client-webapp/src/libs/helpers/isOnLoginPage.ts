import { LoginRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { isDefined } from '@/library-common-resources/utils/predicates'

/**
 * Checks if the application is currently on a login page.
 * This is determined by looking for the login route container element.
 * @returns boolean indicating if user is on the login page
 */
export function isOnLoginPage(): boolean {
  if (typeof document === 'undefined') {
    return false
  }

  // Check for login-route or login-sub-route elements
  const loginRouteElement = document.querySelector(
    `[data-testid="${LoginRouteSelectors.container}"]`
  )

  return isDefined(loginRouteElement)
}
