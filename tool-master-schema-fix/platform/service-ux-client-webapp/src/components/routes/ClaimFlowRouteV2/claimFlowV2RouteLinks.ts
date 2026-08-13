import { linkOptions } from '@tanstack/react-router'

/**
 * Typed builders for the Claim Flow v2 routes whose path id is a *business* id
 * (service line / encounter) rather than a globally-unique elastic id. Those
 * ids can collide across organizations, so an internal link that carries only
 * the business id lands the user on the "multiple records match this id"
 * disambiguation screen — which they should never have to see when we already
 * know the owning org.
 *
 * Every builder therefore takes `organizationId` as a *required* argument
 * (emitted as the bookmarkable `?orgId=` search param) so TypeScript rejects any
 * internal navigation that forgets to scope the id. The value is allowed to be
 * `undefined` for the genuine case where the source record has no org (org is
 * optional in the domain) — callers must still pass the key, but a missing org
 * gracefully falls back to an unscoped link.
 *
 * Note: the routes themselves keep `orgId` *optional* on purpose, so externally
 * shared / bookmarked bare-id URLs still resolve (via the disambiguation
 * screen). The required-arg guard lives here, on our own links, not on the route
 * schema.
 */

interface OrgScope {
  /**
   * Owning organization of the target record, emitted as `?orgId=` so the
   * business id resolves straight to one org instead of disambiguating. Required
   * so callers can't silently omit it; `undefined` is permitted for records
   * that genuinely have no org (falls back to an unscoped link).
   */
  organizationId: string | undefined
}

/** Builds the `orgId` search param, omitting it entirely when org is unknown. */
function orgScopedSearch({ organizationId }: OrgScope): { orgId?: string } {
  return organizationId !== undefined ? { orgId: organizationId } : {}
}

/**
 * Typed link to a service details page, scoped to the owning org.
 *
 * Optionally also carries `claimId`: when linking from a known claim, the server
 * can fall back to resolving the service within that claim's scope even if the
 * org alone doesn't fully disambiguate.
 */
export function serviceDetailsLinkOptions({
  serviceId,
  organizationId,
  claimId
}: OrgScope & { serviceId: string; claimId?: string }) {
  return linkOptions({
    to: '/claim-flow/2/services/$serviceId/details',
    params: { serviceId },
    search: {
      ...orgScopedSearch({ organizationId }),
      ...(claimId !== undefined ? { claimId } : {})
    }
  })
}

/** Typed link to an encounter details page, scoped to the owning org. */
export function encounterDetailsLinkOptions({
  encounterId,
  organizationId
}: OrgScope & { encounterId: string }) {
  return linkOptions({
    to: '/claim-flow/2/encounters/$encounterId/details',
    params: { encounterId },
    search: orgScopedSearch({ organizationId })
  })
}
