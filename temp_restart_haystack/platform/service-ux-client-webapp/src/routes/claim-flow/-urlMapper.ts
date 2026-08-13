import { ROUTES } from '@/src/config/routeConstants'
import type { ValidRoutePath } from '@/src/types/router'
import type { VersionedRouteEntry } from '@/src/utils/routeVersionGuard'

export interface ClaimFlowRedirectTarget {
  to: ValidRoutePath
  params: Record<string, string>
}

/**
 * Maps a V1 pathname (`/claim-flow/1/...`) to the equivalent target in the
 * given fallback version.
 *
 * Segments: /claim-flow/1 / $id? / $tab?
 *   index 0  index 1   index 2  index 3
 */
export function mapClaimFlowV1ToFallback(
  pathname: string,
  fallback: VersionedRouteEntry
): ClaimFlowRedirectTarget {
  if (fallback.version !== 2) {
    // Unknown future version — just go to its base.
    return { to: fallback.to, params: {} }
  }

  // Strip trailing slash and split: ['', 'claim-flow', '1', '$id', '$tab']
  const segments = pathname.replace(/\/$/, '').split('/')
  const id = segments[3]
  const tab = segments[4]

  if (!id) {
    return { to: ROUTES.CLAIM_FLOW_V2_BASE, params: {} }
  }

  if (tab === 'services') {
    return {
      to: ROUTES.CLAIM_FLOW_V2_CLAIM_SERVICES,
      params: { claimId: id }
    }
  }

  if (tab === 'files') {
    return {
      to: ROUTES.CLAIM_FLOW_V2_CLAIM_FILES,
      params: { claimId: id }
    }
  }

  // recommendation and log have no direct V2 equivalent.
  // V1 "log" is a claim-level audit log (keyed by claimId).
  // V2's nearest log concept is the service-agent logs route
  // (/claim-flow/2/services/$serviceId/agents/$agentId/logs), which operates
  // on a different entity hierarchy and requires a serviceId + agentId that
  // are not available here. Fall back to claim details to preserve context.
  return {
    to: ROUTES.CLAIM_FLOW_V2_CLAIM_DETAILS,
    params: { claimId: id }
  }
}

/**
 * Maps a V2 pathname (`/claim-flow/2/...`) to the equivalent target in the
 * given fallback version.
 *
 * V2 sections: claims/$claimId[/details|services|files]
 *              encounters/$encounterId[/...]
 *              services/$serviceId[/...]
 */
export function mapClaimFlowV2ToFallback(
  pathname: string,
  fallback: VersionedRouteEntry
): ClaimFlowRedirectTarget {
  if (fallback.version !== 1) {
    // Unknown future version — just go to its base.
    return { to: fallback.to, params: {} }
  }

  // Strip trailing slash and split: ['', 'claim-flow', '2', section?, id?, sub?]
  const segments = pathname.replace(/\/$/, '').split('/')
  const section = segments[3] // 'claims' | 'encounters' | 'services' | undefined
  const entityId = segments[4]
  const sub = segments[5]

  if (section !== 'claims' || !entityId) {
    // encounters/*, services/*, or bare /claim-flow/2 — no V1 equivalent.
    return { to: ROUTES.CLAIM_FLOW_V1_BASE, params: {} }
  }

  if (sub === 'services') {
    return {
      to: ROUTES.CLAIM_FLOW_V1_TAB,
      params: { id: entityId, tab: 'services' }
    }
  }

  if (sub === 'files') {
    return {
      to: ROUTES.CLAIM_FLOW_V1_TAB,
      params: { id: entityId, tab: 'files' }
    }
  }

  // /details, or bare /claims/$claimId — V1 uses the detail route.
  return {
    to: ROUTES.CLAIM_FLOW_V1_DETAIL,
    params: { id: entityId }
  }
}
