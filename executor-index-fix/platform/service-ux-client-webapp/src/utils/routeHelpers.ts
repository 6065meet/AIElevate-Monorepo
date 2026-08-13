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
