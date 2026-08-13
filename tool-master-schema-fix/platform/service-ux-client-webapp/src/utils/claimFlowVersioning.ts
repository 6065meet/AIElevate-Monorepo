import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'
import type { ValidRoutePath } from '@/src/types/router'
import {
  type ResolvedVersionedRouteState,
  resolveVersionedRouteTargets,
  type VersionedRouteTarget
} from './versionedRouteTargets'

export type { ResolvedVersionedRouteState, VersionedRouteTarget }

export const CLAIM_FLOW_VERSION_FLAG_KEY =
  'release-ux-ai-8166-enable-claimflow-version' as const

export type ClaimFlowVersionFlagValue =
  FeatureFlagDomain.FeatureFlags[typeof CLAIM_FLOW_VERSION_FLAG_KEY]

export type ClaimFlowVersion = 1 | 2

export const CLAIM_FLOW_VERSION_ROUTE_TARGETS = [
  {
    version: 1,
    to: '/claim-flow/1'
  },
  {
    version: 2,
    to: '/claim-flow/2'
  }
] as const satisfies readonly VersionedRouteTarget<
  ValidRoutePath,
  ClaimFlowVersion
>[]

/**
 * Resolves enabled and default Claim Flow route versions from the JSON feature flag payload.
 */
export function resolveClaimFlowRouteVersions<
  TPath extends string,
  TVersion extends ClaimFlowVersion = ClaimFlowVersion
>(
  flagValue: ClaimFlowVersionFlagValue,
  targets: readonly VersionedRouteTarget<TPath, TVersion>[],
  onWarning?: (message: string) => void
): ResolvedVersionedRouteState<TPath, TVersion> {
  return resolveVersionedRouteTargets({
    flagKey: CLAIM_FLOW_VERSION_FLAG_KEY,
    flagValue,
    targets,
    onWarning
  })
}
