import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'
import type { ValidRoutePath } from '@/src/types/router'
import { ROUTES } from './routeConstants'

/**
 * Maps FF-controlled routes to their ordered feature flag keys, one per version.
 * Used by RbacStore to grant route access if ANY version flag is enabled.
 */
export const ROUTE_VERSION_FLAGS = {
  [ROUTES.CLAIM_FLOW_BASE]: [
    'release-ux-ai-8166-show-claimflowv-2', // v2
    'release-ux-ai-5377-claim-flow' // v1
  ]
} satisfies Partial<Record<ValidRoutePath, FeatureFlagDomain.FeatureFlagKey[]>>
