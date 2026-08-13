import { notFound, redirect } from '@tanstack/react-router'
import type { RouterContext, ValidRoutePath } from '@/src/types/router'
import {
  CLAIM_FLOW_VERSION_FLAG_KEY,
  CLAIM_FLOW_VERSION_ROUTE_TARGETS,
  type ClaimFlowVersion,
  resolveClaimFlowRouteVersions,
  type VersionedRouteTarget
} from '@/src/utils/claimFlowVersioning'
import { pickGlobalSearchParams } from '@/src/utils/organizationIdsSearchParam'
import {
  type ClaimFlowRedirectTarget,
  mapClaimFlowV1ToFallback,
  mapClaimFlowV2ToFallback
} from './-urlMapper'

interface ResolvedClaimFlowVersionState {
  enabledVersions: VersionedRouteTarget<ValidRoutePath, ClaimFlowVersion>[]
  defaultVersion: VersionedRouteTarget<ValidRoutePath, ClaimFlowVersion>
}

/**
 * Resolves the enabled Claim Flow versions and their default route target.
 */
export function resolveDefaultClaimFlowVersion(
  context: RouterContext
): ResolvedClaimFlowVersionState {
  const { rbacStore } = context.rootStore.stores
  const versionFlag = rbacStore.getFeatureFlagValue(CLAIM_FLOW_VERSION_FLAG_KEY)
  const resolved = resolveClaimFlowRouteVersions(
    versionFlag,
    CLAIM_FLOW_VERSION_ROUTE_TARGETS,
    message => rbacStore.logger.warn(message)
  )

  if (resolved.enabledVersions.length === 0 || !resolved.defaultVersion) {
    throw notFound()
  }

  return {
    enabledVersions: resolved.enabledVersions,
    defaultVersion: resolved.defaultVersion
  }
}

/**
 * Creates the index-route guard that redirects /claim-flow to the default enabled version.
 */
export function createClaimFlowIndexGuard() {
  return function beforeLoad({
    context,
    search
  }: {
    context: RouterContext
    search: Record<string, unknown>
  }) {
    const resolved = resolveDefaultClaimFlowVersion(context)

    throw redirect({
      to: resolved.defaultVersion.to,
      // Only the global organization filter crosses Claim Flow version/index
      // redirects; a view's filters/sort must not carry over (AI-14339).
      search: (prev: Record<string, unknown>) =>
        pickGlobalSearchParams({ ...prev, ...search }),
      replace: true
    })
  }
}

/**
 * Ensures the version switch remains exhaustive when new Claim Flow versions are added.
 */
function assertNever(value: never): never {
  throw new Error(`Unhandled Claim Flow version: ${String(value)}`)
}

/**
 * Maps a version-specific Claim Flow pathname to the matching fallback target.
 */
function mapVersionPathToFallback(
  pathname: string,
  fallbackVersion: VersionedRouteTarget<ValidRoutePath, ClaimFlowVersion>,
  thisVersion: ClaimFlowVersion
): ClaimFlowRedirectTarget {
  switch (thisVersion) {
    case 1:
      return mapClaimFlowV1ToFallback(pathname, fallbackVersion)
    case 2:
      return mapClaimFlowV2ToFallback(pathname, fallbackVersion)
    default:
      return assertNever(thisVersion)
  }
}

/**
 * Creates a guard that redirects users away from disabled Claim Flow versions.
 */
export function createClaimFlowVersionAccessGuard(
  thisVersion: ClaimFlowVersion
) {
  return function beforeLoad({
    context,
    location,
    search
  }: {
    context: RouterContext
    location: { pathname: string }
    search: Record<string, unknown>
  }) {
    const resolved = resolveDefaultClaimFlowVersion(context)

    const isVersionEnabled = resolved.enabledVersions.some(
      target => target.version === thisVersion
    )

    if (isVersionEnabled) return

    const target = mapVersionPathToFallback(
      location.pathname,
      resolved.defaultVersion,
      thisVersion
    )

    throw redirect({
      to: target.to,
      params: target.params,
      // Only the global organization filter crosses Claim Flow version/index
      // redirects; a view's filters/sort must not carry over (AI-14339).
      search: (prev: Record<string, unknown>) =>
        pickGlobalSearchParams({ ...prev, ...search }),
      replace: true
    })
  }
}
