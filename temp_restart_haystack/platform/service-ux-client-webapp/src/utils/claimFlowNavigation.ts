import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'
import { ROUTES } from '@/src/config/routeConstants'

export interface FeatureFlagReader {
  isFeatureFlagEnabled: (key: FeatureFlagDomain.FeatureFlagKey) => boolean
}

export const CLAIM_FLOW_V1_FLAG_KEY = 'release-ux-ai-5377-claim-flow' as const

export const CLAIM_FLOW_V2_FLAG_KEY =
  'release-ux-ai-8166-show-claimflowv-2' as const

export function isClaimFlowV1Enabled(featureFlagReader: FeatureFlagReader) {
  return featureFlagReader.isFeatureFlagEnabled(CLAIM_FLOW_V1_FLAG_KEY)
}

export function isClaimFlowV2Enabled(featureFlagReader: FeatureFlagReader) {
  return featureFlagReader.isFeatureFlagEnabled(CLAIM_FLOW_V2_FLAG_KEY)
}

/**
 * Returns a location pointing to the claim-flow entry.
 * The version is selected by the router's beforeLoad guard at /claim-flow/.
 * Callers do not need to know which version is active.
 */
export function getClaimFlowEntryLocation() {
  return { to: ROUTES.CLAIM_FLOW_BASE } as const
}

export function getClaimDetailLocation(claimId: string, isV2Enabled: boolean) {
  if (isV2Enabled) {
    return {
      to: ROUTES.CLAIM_FLOW_V2_CLAIM_DETAILS,
      params: { claimId }
    } as const
  }

  return {
    to: ROUTES.CLAIM_FLOW_V1_DETAIL,
    params: { id: claimId }
  } as const
}

export function getClaimDetailLocationByFlags(
  claimId: string,
  featureFlagReader: FeatureFlagReader
) {
  return getClaimDetailLocation(
    claimId,
    isClaimFlowV2Enabled(featureFlagReader)
  )
}
